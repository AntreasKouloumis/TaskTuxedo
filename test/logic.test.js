const test = require('node:test');
const assert = require('node:assert');
require('../logic.js');
const L = globalThis.Logic;
// 23 December 2026 is a Wednesday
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
  assert.equal(s.tasks.length, 0);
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
