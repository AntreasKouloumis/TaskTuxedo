const test = require('node:test');
const assert = require('node:assert');
require('../logic.js');
require('../sync.js');
const L = globalThis.Logic, S = globalThis.Sync;

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const now = new Date(2026, 11, 22, 9).getTime();
async function until(check) { for (let i = 0; i < 1500; i++) { if (check()) return; await wait(10); } assert.fail('Took too long'); }

// The relay in memory: the same rules as the real one, and it keeps what passes through.
function relay() {
  const rooms = {}, seen = [];
  const open = (url) => {
    const [, role, room] = /\/(pc|phone)\/([\w-]{22})$/.exec(url), r = rooms[room] = rooms[room] || {}, other = role === 'pc' ? 'phone' : 'pc';
    const ws = {
      readyState: 0,
      say(data) { setTimeout(() => ws.readyState === 1 && !ws.dead && ws.onmessage({ data })); },
      send(data) { if (ws.dead) return; if (data === 'ping') { ws.say('pong'); return; } seen.push(data); if (r[other]) r[other].say(data.buffer.slice(0)); },
      close(code) { if (ws.readyState === 3) return; ws.readyState = 3; if (r[role] === ws) { delete r[role]; if (r[other]) r[other].say('off'); } setTimeout(() => ws.onclose({ code })); },
    };
    setTimeout(() => {
      if (r[role]) r[role].close(4000);
      r[role] = ws; ws.readyState = 1;
      ws.say(r[other] ? 'on' : 'off');
      if (r[other]) r[other].say('on');
    });
    return ws;
  };
  return { open, seen, rooms };
}
function device(role, link, net, state) {
  const d = { state, on: false, dropped: false };
  d.sync = S.start({ link, role, open: net.open, get: () => d.state, put: (s) => { d.state = s; }, status: (on) => { d.on = on; }, dropped: () => { d.dropped = true; } });
  // The page changes its state in place, so this does too
  d.do = (what, ...x) => { const r = L[what](d.state, Date.now(), ...x); d.sync.push(); return r; };
  d.has = (text) => L.open(d.state, now).some((t) => t.text === text);
  return d;
}
const newLink = () => ({ host: 'relay.test', secret: S.secret() });
const two = async () => {
  const net = relay(), link = newLink(), pc = device('pc', link, net, L.freshState()), phone = device('phone', link, net, L.freshState());
  await until(() => pc.on && phone.on);
  return { net, link, pc, phone };
};

test('two devices meet, exchange what they have and then every change', async () => {
  const net = relay(), link = newLink(), a = L.freshState(), b = L.freshState();
  L.add(a, now, 'call the dentist'); L.add(b, now, 'buy milk');
  const pc = device('pc', link, net, a), phone = device('phone', link, net, b);
  await until(() => pc.on && phone.on && L.same(pc.state, phone.state));
  assert.equal(L.open(pc.state, now).length, 2);
  phone.do('add', 'pay rent');
  await until(() => pc.has('pay rent'));
  const count = net.seen.length;
  await wait(80);
  assert.equal(net.seen.length, count, 'equal devices stay quiet');
  assert.equal(net.seen.some((d) => Buffer.from(d).toString('latin1').includes('dentist')), false, 'the relay sees no objective');
  pc.sync.stop(); phone.sync.stop();
});

test('finishing, undoing, moving and scrubbing arrive in both directions', async () => {
  const { pc, phone } = await two();
  for (const [from, to] of [[pc, phone], [phone, pc]]) {
    const { id } = from.do('add', 'x', 'week');
    await until(() => L.find(to.state, id));
    from.do('toggle', id); await until(() => L.find(to.state, id).done);
    from.do('toggle', id); await until(() => !L.find(to.state, id).done);
    from.do('move', id, 'day'); from.do('scrub', id);
    await until(() => L.same(from.state, to.state) && !L.find(to.state, id));
  }
  pc.sync.stop(); phone.sync.stop();
});

test('a device that was away catches up', async () => {
  const { net, link, pc, phone } = await two();
  phone.sync.stop();
  await until(() => !pc.on);
  pc.do('add', 'later');
  const back = device('phone', link, net, phone.state);
  await until(() => back.has('later'));
  pc.sync.stop(); back.sync.stop();
});

test('a phone whose connection died in its sleep gets the change once it wakes', async () => {
  const { net, pc, phone } = await two();
  Object.values(net.rooms)[0].phone.dead = true;
  pc.do('add', 'x');
  await wait(100);
  assert.equal(phone.has('x'), false, 'the dead connection swallowed it');
  phone.sync.hurry();
  await until(() => phone.has('x'));
  pc.sync.stop(); phone.sync.stop();
});

test('a scanned code pairs once and gives a new secret', async () => {
  const net = relay();
  let pc, phone, failed;
  const offer = S.offer('relay.test', (l) => { pc = l; }, net.open);
  S.accept(offer.code, (l) => { phone = l; }, (e) => { failed = e; }, net.open);
  await until(() => pc && phone);
  assert.deepEqual(pc, phone);
  assert.equal(offer.code.includes(pc.secret), false);
  S.accept('https://example.com', () => {}, (e) => { failed = e; }, net.open);
  assert.equal(failed, 'That is not a SleeperState code.');
  offer.stop();
});

test('a message with the wrong key changes nothing, and unpairing reaches the other side', async () => {
  const net = relay(), link = newLink();
  const pc = device('pc', link, net, L.freshState()), phone = device('phone', link, net, L.freshState());
  await until(() => pc.on && phone.on);
  const room = Object.values(net.rooms)[0], before = JSON.stringify(pc.state);
  room.pc.say(crypto.getRandomValues(new Uint8Array(200)).buffer);
  await wait(30);
  assert.equal(JSON.stringify(pc.state), before);
  phone.sync.forget();
  await until(() => pc.dropped);
  await wait(450);
  pc.sync.stop();
});

test('each device learns the name of the other', async () => {
  const net = relay(), link = newLink(), heard = {};
  const side = (role, name) => S.start({ link, role, name, open: net.open, get: () => L.freshState(), put() {}, status() {}, dropped() {}, named: (n) => { heard[role] = n; } });
  const pc = side('pc', 'MSI'), phone = side('phone', 'x'.repeat(60));
  await until(() => heard.pc && heard.phone);
  assert.deepEqual(heard, { phone: 'MSI', pc: 'x'.repeat(40) });
  pc.stop(); phone.stop();
});
