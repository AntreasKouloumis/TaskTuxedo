const test = require('node:test');
const assert = require('node:assert');
require('../logic.js');
const L = globalThis.Logic;
const at = (d, h = 9, m = 0) => new Date(2026, 11, d, h, m).getTime();
const both = (a, b) => { const x = L.merge(a, b), y = L.merge(b, a); assert.ok(L.same(x, y), 'the order does not matter'); assert.ok(L.same(L.merge(x, a), x)); return x; };
const pair = () => { const a = L.freshState(); const t = L.add(a, at(23), 'x', 'week'); return [a, structuredClone(a), t.id]; };

test('objectives from both sides are kept', () => {
  const a = L.freshState(), b = L.freshState();
  L.add(a, at(23), 'one'); L.add(b, at(23), 'two');
  assert.equal(L.open(both(a, b), at(23)).length, 2);
});
test('the newer change wins, and a scrubbed one stays away', () => {
  const [a, b, id] = pair();
  L.toggle(a, at(23, 10), id); L.move(b, at(23, 11), id, 'day');
  assert.equal(L.find(both(a, b), id).done, 0);
  L.scrub(a, at(23, 12), id);
  assert.equal(L.find(both(a, b), id), undefined);
});
test('an undo wins over what it undoes, and leaves later changes of the other side alone', () => {
  const [a, b, id] = pair(), before = structuredClone(a);
  L.scrub(a, at(23, 10), id); L.add(a, at(23, 10), 'mistake');
  const step = L.undoOf(before, a), c = both(a, b);
  L.add(c, at(23, 11), 'from the other side');
  L.undo(c, at(23, 11), step);
  assert.deepEqual(L.open(both(c, a), at(23, 11)).map((t) => t.text).sort(), ['from the other side', 'x']);
});
test('an opened order beats a sealed one, and a new day beats both', () => {
  const a = L.freshState(), b = L.freshState();
  L.wake(a, at(23), () => 0); L.wake(b, at(23), () => .9);
  L.setSecret(a, at(23, 10), { read: true });
  assert.equal(both(a, b).secret.text, a.secret.text);
  L.wake(b, at(24));
  assert.equal(both(a, b).secret.day, '2026-12-24');
});
test('the last edit of the pool wins', () => {
  const a = L.freshState(), b = L.freshState();
  L.setPool(a, at(23, 10), ['A']); L.setPool(b, at(23, 11), ['B']);
  assert.deepEqual(both(a, b).pool, ['B']);
});
test('only what is missing travels', () => {
  const [a, b] = pair();
  assert.equal(L.missing(a, b, true), null);
  const t = L.add(a, at(23), 'new');
  assert.deepEqual(L.missing(a, b, true).tasks.map((x) => x.id), [t.id]);
});
test('a new, empty phone gets everything and never replaces anything on the PC', () => {
  for (const read of [false, true]) for (const day of [23, 24]) {
    const pc = L.freshState();
    L.setPool(pc, at(1), [...L.POOL, 'Mine']);
    for (let d = 1; d <= 23; d++) L.wake(pc, at(d));
    const done = L.add(pc, at(23), 'done'), burned = L.add(pc, at(23), 'burned'); L.add(pc, at(23), 'open', 'week');
    L.toggle(pc, at(23), done.id, () => .9); L.scrub(pc, at(23), burned.id); L.endSecret(pc, at(23, 10), true, () => .9);
    const phone = L.freshState(); L.wake(phone, at(day, 11));
    if (read) L.setSecret(phone, at(day, 12), { read: true });
    const x = both(pc, phone);
    assert.ok(L.same(x, pc), `opened first: ${read}, day ${day}`);
    assert.equal(L.points(x), L.points(pc)); assert.ok(L.goldOf(x));
  }
});
test('a PC that has only its first order still beats an empty phone', () => {
  const pc = L.freshState(), phone = L.freshState();
  L.add(pc, at(23), 'x'); L.wake(pc, at(23), () => 0); L.wake(phone, at(23), () => .9);
  assert.equal(both(pc, phone).secret.text, pc.secret.text);
  assert.deepEqual(both(pc, phone).used, pc.used);
});
