const test = require('node:test');
const assert = require('node:assert');
require('../logic.js');
const L = globalThis.Logic;
// 23 December 2026 is a Wednesday
// Three objectives a day pay one action each for being filed, which most tests leave out
const paid = (s) => L.points(s) - s.tasks.reduce((n, t) => n + (t.filed || 0), 0);
const at = (d, h = 9, m = 0) => new Date(2026, 11, d, h, m).getTime();

test('an objective lands in the pile it was given, on every day of the month', () => {
  for (let d = 1; d <= 31; d++) for (const pile of L.PILES) {
    const s = L.freshState();
    assert.equal(L.pileOf(L.add(s, at(d), 'x', pile), at(d)), pile, `${pile} on day ${d}`);
  }
});
test('it moves up as the time runs out, then is late', () => {
  const t = L.add(L.freshState(), at(1), 'x', 'month');
  assert.equal(L.pileOf(t, at(25)), 'week');
  assert.equal(L.pileOf(t, at(31)), 'day');
  assert.equal(L.pileOf(t, at(31, 23, 30)), 'hour');
  assert.equal(L.late(t, at(31, 23, 30)), false);
  assert.equal(L.late(t, at(32)), true);
  assert.equal(L.pileOf(t, at(32)), 'hour');
});
test('finishing can be undone, and is forgotten the next day', () => {
  const s = L.freshState();
  L.wake(s, at(23));
  const t = L.add(s, at(23), 'x', 'week');
  L.toggle(s, at(23), t.id);
  assert.equal(L.open(s, at(23)).length, 0);
  assert.equal(L.redacted(s, at(23)).length, 1);
  L.toggle(s, at(23), t.id);
  assert.equal(L.open(s, at(23)).length, 1);
  L.toggle(s, at(23), t.id);
  L.wake(s, at(24));
  assert.equal(L.redacted(s, at(24)).length + L.open(s, at(24)).length, 0);
  // The log keeps it for a year
  L.wake(s, at(56));
  assert.deepEqual(L.log(s).map((x) => [x.day, x.tasks.length]), [[L.dayKey(at(23)), 1]]);
  L.wake(s, at(23 + 366));
  assert.equal(L.log(s).length, 0);
  assert.equal(L.points(s) > 0, true, 'the points stay');
});
test('the log lists days and times, with the Secret Objective', () => {
  const s = L.freshState();
  L.wake(s, at(23));
  const a = L.add(s, at(23), 'a', 'week'), b = L.add(s, at(23), 'b', 'week');
  L.toggle(s, at(23), a.id); L.wake(s, at(24)); L.toggle(s, at(24), b.id); L.endSecret(s, at(24) + 1000, true);
  assert.deepEqual(L.log(s).map((x) => x.tasks.map((t) => t.secret ? 'secret' : t.text)), [['secret', 'b'], ['a']]);
  assert.match(L.clock(s.secret.done), /^\d\d:\d\d$/);
  assert.equal(L.redacted(s, at(24)).length, 1);
  // Taken back, it can be opened again and leaves the log
  L.endSecret(s, at(24) + 2000, false);
  assert.equal(s.secret.read, false); assert.equal(s.secret.done, 0);
  assert.deepEqual(L.log(s).map((x) => x.tasks.length), [1, 1]);
  assert.equal(L.open(s, at(24)).length, 0);
  L.endSecret(s, at(24) + 3000, true);
  assert.equal(L.log(s)[0].tasks.length, 2);
});
test('moving within the same pile keeps the deadline', () => {
  const s = L.freshState(), t = L.add(s, at(23), 'x', L.endOfDay(at(23), 2)), due = t.due;
  L.move(s, at(23), t.id, 'week');
  assert.equal(t.due, due);
  L.move(s, at(23), t.id, 'day');
  assert.equal(L.pileOf(t, at(23)), 'day');
});
test('no Secret Objective returns before the pool is used up', () => {
  const s = L.freshState(), seen = [];
  for (let d = 0; d < L.POOL.length; d++) { assert.ok(L.wake(s, at(1 + d))); assert.ok(!L.wake(s, at(1 + d))); seen.push(s.secret.text); }
  assert.equal(new Set(seen).size, L.POOL.length);
  L.wake(s, at(1 + L.POOL.length));
  assert.notEqual(s.secret.text, seen.at(-1));
});
test('one swap a day, sealed again', () => {
  const s = L.freshState();
  L.wake(s, at(23));
  const first = s.secret.text;
  L.setSecret(s, at(23), { read: true });
  assert.ok(L.swap(s, at(23)));
  // The new one comes in a sealed envelope
  assert.equal(s.secret.read, false);
  assert.notEqual(s.secret.text, first);
  assert.ok(!L.swap(s, at(23)));
});
test('an empty pool gives no order until one is added', () => {
  const s = { ...L.freshState(), pool: [] };
  L.wake(s, at(23));
  assert.equal(s.secret.text, '');
  assert.ok(!L.wake(s, at(23)));
  s.pool.push('Go');
  assert.ok(L.wake(s, at(23)));
  assert.equal(s.secret.text, 'Go');
});
test('damaged storage starts fresh', () => { for (const x of [null, '', '{', '{}', '[]']) assert.deepEqual(L.revive(x).tasks, []); });
test('the first version of the storage is carried over', () => {
  const s = L.revive(JSON.stringify({ v: 1, next: 2, tasks: [{ id: 1, text: 'x', made: at(1), due: at(2), done: 0 }], pool: ['Go'], secret: null, used: [], sound: false }));
  assert.equal(typeof s.tasks[0].id, 'string');
  assert.equal(s.tasks[0].at, at(1));
  assert.deepEqual(s.pool, ['Go']);
  assert.ok(!('sound' in s));
});

const plain = () => .5, five = () => .05;
test('early pays more than late, and each one within the hour pays more', () => {
  const s = L.freshState(), ids = ['month', 'week', 'day', 'hour'].map((p) => L.add(s, at(1), p, p).id), left = L.add(s, at(1), 'open', 'month');
  const got = ids.map((id, i) => L.toggle(s, at(1, 9, i), id, plain).points);
  assert.deepEqual(got, [500, 300 * 2, 200 * 3, 100 * 4]);
  assert.deepEqual(L.combo(s, at(1, 9, 3)), { n: 5, left: L.HOUR });
  assert.equal(L.combo(s, at(1, 10, 3)).n, 1);
  assert.equal(L.worth(left, at(33)), 1);
  assert.equal(paid(s), 42);
});
test('an undo takes the points and the multiplier back, and keeps the critical', () => {
  const s = L.freshState(), a = L.add(s, at(1), 'a'), b = L.add(s, at(1), 'b');
  assert.equal(L.toggle(s, at(1), a.id, five).points, 1000);
  L.toggle(s, at(1), a.id);
  assert.equal(paid(s), 0); assert.equal(L.combo(s, at(1)).n, 1);
  assert.equal(L.toggle(s, at(1), a.id, plain).points, 1000);
  L.scrub(s, at(1, 10), a.id);
  assert.equal(paid(s), 0, 'burned actions are gone'); assert.equal(L.points(s), 1, 'only the other one was filed');
  assert.ok(b);
});
test('clearing everything pays once a day', () => {
  const s = L.freshState();
  const one = (d, h) => { const t = L.add(s, at(d, h), 'x'); return L.toggle(s, at(d, h), t.id, plain).bonus; };
  assert.deepEqual([one(1, 9), one(1, 14), one(2, 9)], [500, 0, 500]);
});
test('the Secret Objective pays, and not twice', () => {
  const s = L.freshState(); L.wake(s, at(1));
  L.endSecret(s, at(1), true, five); assert.equal(L.points(s), 100);
  L.endSecret(s, at(1) + 1, false); assert.equal(L.points(s), 0);
  L.endSecret(s, at(1) + 2, true, plain); assert.equal(L.points(s), 100);
});
test('a finished Secret Objective brings a harder one of the same kind', () => {
  for (const kind of Object.values(L.ORDERS)) for (const text of kind.pool) {
    const s = L.freshState(); L.wake(s, at(1)); L.setSecret(s, at(1), { text });
    assert.equal(L.goldOf(s), null);
    L.endSecret(s, at(1), true, plain); assert.ok(kind.gold.includes(L.goldOf(s).text)); assert.equal(L.goldOf(s).read, false);
  }
  const s = L.freshState(); L.wake(s, at(1)); L.setSecret(s, at(1), { text: 'Mine' }); L.endSecret(s, at(1), true, plain);
  assert.match(L.goldOf(s).text, /Mine$/);
});
test('the golden one pays, can be taken back, and stays the same', () => {
  const s = L.freshState(); L.wake(s, at(1)); L.endSecret(s, at(1), true, plain);
  const { text } = L.goldOf(s), before = structuredClone(s);
  L.endGold(s, at(1) + 1, true, plain); assert.equal(L.points(s), 20 + 50 * 2); assert.equal(L.log(s)[0].tasks.length, 2);
  assert.deepEqual(L.merge(before, s), L.merge(s, before)); assert.ok(L.goldOf(L.merge(before, s)).done);
  L.endGold(s, at(1) + 2, false); assert.equal(L.points(s), 20); assert.equal(L.goldOf(s).read, false);
  L.endGold(s, at(1) + 3, true, plain); L.endSecret(s, at(1) + 4, false); assert.equal(L.points(s), 0); assert.equal(L.goldOf(s), null);
  L.endSecret(s, at(1) + 5, true, () => .99); assert.equal(L.goldOf(s).text, text); assert.equal(L.goldOf(s).done, 0);
});
test('a reset brings a new sealed envelope, also after the golden one', () => {
  const s = L.freshState(); L.wake(s, at(1)); L.swap(s, at(1)); L.endSecret(s, at(1), true, plain); L.endGold(s, at(1), true, plain);
  const { text } = s.secret; L.reroll(s, at(1) + 9);
  assert.notEqual(s.secret.text, text); assert.equal(s.secret.read, false); assert.equal(s.secret.done, 0); assert.equal(s.secret.swapped, false);
  assert.equal(L.goldOf(s), null); assert.ok(!('gold' in s.secret)); assert.equal(L.points(s), 0);
});
test('a stored pool gets the physical dares once, and what you removed stays away', () => {
  const store = (pool) => L.revive(JSON.stringify({ v: 2, tasks: [], pool, poolAt: 7, secret: null, used: [] }));
  const s = store(['Mine', 'Do push-ups until you cannot do one more.']);
  assert.equal(s.pool[0], 'Mine'); assert.ok(s.pool.includes('Run 5 km in under 30 minutes.')); assert.ok(!s.pool.includes('Read thirty pages without a break.'));
  assert.equal(s.poolAt, 8); assert.deepEqual(L.revive(JSON.stringify(s)), s); assert.deepEqual(store(['Mine']).pool, ['Mine']);
});
test('orders about other people leave a stored pool, your own stay', () => {
  const old = 'Start a conversation with a stranger.', secret = { day: '2026-12-23', text: old, read: true, swapped: false, done: 0, at: 5 };
  const store = (pool, poolAt) => L.revive(JSON.stringify({ v: 2, tasks: [], pool, poolAt, secret, used: [old] }));
  assert.deepEqual(store([old, L.POOL[0]], 0).pool, L.POOL);
  const s = store([old, 'Mine'], 7);
  assert.equal(s.pool[0], 'Mine'); assert.equal(s.pool.length, L.POOL.length + 1); assert.equal(s.poolAt, 8);
  assert.ok(s.pool.includes(s.secret.text)); assert.equal(s.secret.read, false);
  assert.deepEqual(L.revive(JSON.stringify(s)), s);
});

test('an objective goes where you put it, also between two with the same time', () => {
  const s = L.freshState(), now = at(23), names = (pile = 'day', t = now) => L.open(s, t, pile).map((x) => x.text).join('');
  const [a, b, c, w] = [['A', 'day'], ['B', 'day'], ['C', 'day'], ['W', 'week']].map(([text, pile], i) => L.add(s, now + i, text, pile));
  assert.equal(names(), 'ABC');
  const before = structuredClone(s);
  L.move(s, now + 9, c.id, 'day', 1); assert.equal(names(), 'ACB');
  L.move(s, now + 9, b.id, 'day', 0); assert.equal(names(), 'BAC');
  L.move(s, now + 9, b.id, 'day', 2); assert.equal(names(), 'ACB');
  L.move(s, now + 9, w.id, 'day', 1); assert.equal(names(), 'AWCB'); assert.equal(L.pileOf(w, now), 'day');
  const at1 = structuredClone(s); L.move(s, now + 9, w.id, 'day', 1); assert.deepEqual(s, at1);
  // One that has no place yet comes last, and a place in one pile means nothing in the next
  L.move(s, now + 9, a.id, 'week', 0); assert.equal(names(), 'WCB'); assert.equal(names('week'), 'A');
  // The other device gets the same order
  assert.equal(L.open(L.merge(before, s), now, 'day').map((x) => x.text).join(''), 'WCB');
  L.undo(s, now + 20, L.undoOf(before, s)); assert.equal(names(), 'ABC'); assert.equal(names('week'), 'W');
});
test('what the app saved as SleeperState is copied once, and the old entries stay', () => {
  const map = new Map([['sleeperstate', '{"tasks":[]}'], ['sleeperstate.quiet', '1'], ['sleeperstate.nomusic', '0'], ['other', 'x'], ['tasktuxedo.nomusic', '1']]);
  const store = { get length() { return map.size; }, key: (i) => [...map.keys()][i], getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) };
  L.adopt(store);
  assert.equal(map.get('tasktuxedo'), '{"tasks":[]}'); assert.equal(map.get('tasktuxedo.quiet'), '1');
  assert.equal(map.get('tasktuxedo.nomusic'), '1', 'the new one is kept'); assert.equal(map.get('sleeperstate'), '{"tasks":[]}');
  map.set('tasktuxedo', 'newer'); L.adopt(store); assert.equal(map.get('tasktuxedo'), 'newer'); assert.equal(map.size, 7);
});

test('filing pays one action for the first three of a day, and burning takes it back', () => {
  const s = L.freshState(), ids = [1, 2, 3, 4].map((n) => L.add(s, at(1), `${n}`).id);
  assert.equal(L.points(s), 3);
  L.scrub(s, at(1), ids[0]); assert.equal(L.points(s), 2);
  L.add(s, at(2), 'next day'); assert.equal(L.points(s), 3);
});
test('the Status Quo falls with each finished one and rises with a late one', () => {
  const s = L.freshState(), quo = (h, m = 0) => L.quoNow(s, at(1, h, m)).quo; L.wake(s, at(1));
  const ids = ['a', 'b', 'c', 'd'].map((x) => L.add(s, at(1), x, 'month').id), soon = L.add(s, at(1), 'soon', 'hour');
  assert.equal(quo(9), 100);
  L.toggle(s, at(1, 9), ids[0], plain); L.toggle(s, at(1, 9), ids[1], plain); assert.equal(quo(9, 30), 70);
  assert.equal(quo(11), 80, 'one is late');
  L.endSecret(s, at(1, 11), true, plain); assert.equal(L.quoNow(s, at(1, 11)).met, false);
  L.toggle(s, at(1, 12), ids[2], plain); assert.deepEqual([quo(12), L.quoNow(s, at(1, 12)).met], [35, true]);
  assert.ok(soon);
});
test('a day also counts when everything due is done, and keeps its result after a burn', () => {
  const s = L.freshState(); s.game = Game.begin(Game.fresh(), L.dayKey(at(1))); L.wake(s, at(1));
  const t = L.add(s, at(1), 'only one', 'day'); L.add(s, at(1), 'later', 'month');
  assert.equal(L.quoNow(s, at(1)).met, false);
  L.toggle(s, at(1, 10), t.id, plain); assert.deepEqual([L.quoNow(s, at(1, 10)).quo, L.quoNow(s, at(1, 10)).met], [85, true]);
  L.wake(s, at(2)); L.scrub(s, at(2), t.id);
  const day = L.daily(s, at(2)).of(L.dayKey(at(1))); assert.equal(day.met, true); assert.equal(day.quo, 85);
  assert.equal(Game.streak(s.game, L.daily(s, at(2)), L.dayKey(at(2))).n, 1);
  L.wake(s, at(4)); assert.equal(Game.streak(s.game, L.daily(s, at(4)), L.dayKey(at(4))).kinds.get(L.dayKey(at(2))), 'ice');
});
test('an older version without the game is not asked again', () => {
  const s = L.freshState(); L.add(s, at(1), 'x'); L.wake(s, at(1)); L.wake(s, at(2)); const { game, ...old } = structuredClone(s); assert.ok(game);
  assert.equal(L.missing(L.merge(s, old), old, true), null);
  Game.buyFreeze(s.game, 60, at(2), 60, 1, 'f'); assert.ok(L.missing(L.merge(s, structuredClone({ ...old, game })), { ...old, game }, true));
});
