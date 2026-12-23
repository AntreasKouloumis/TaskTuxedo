// Objectives, their deadlines and the daily Secret Objective, without any screen code.
(function (root) {
  const MINUTE = 60e3, HOUR = 60 * MINUTE;
  const PILES = ['hour', 'day', 'week', 'month'];
  const POOL = [
    'Ask for a discount somewhere you never would.', 'Eat out alone and leave your phone in your pocket.',
    'Send a message to someone you admire.', 'Show someone a piece of work that is not finished.',
    'Start a conversation with a stranger.', 'Say no to something you would usually accept.',
    'Take a route home you have never taken.', 'Call someone you have not spoken to for a year.',
    'Give an honest compliment to three people.', 'Do the thing you have put off the longest, for ten minutes.',
    'Order something you cannot pronounce.', 'Finish your shower with one cold minute.',
    'Ask a question in a room where you would stay quiet.', 'Record yourself speaking for two minutes, then watch it.',
    'Go somewhere in your town you have never been.', 'Ask someone for blunt feedback and only say thank you.',
  ];

  const pad = (n) => String(n).padStart(2, '0');
  const dayKey = (now) => { const d = new Date(now); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  /** The last millisecond of the day that lies [days] after now. Built from the calendar, so a clock change does not move it. */
  const endOfDay = (now, days = 0) => { const d = new Date(now); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days + 1).getTime() - 1; };
  const endOfMonth = (now, months = 0) => { const d = new Date(now); return new Date(d.getFullYear(), d.getMonth() + months + 1, 1).getTime() - 1; };
  const toSunday = (now) => (7 - new Date(now).getDay()) % 7;

  /** When something in this pile is due. A week that ends today, or a month that ends this week, means the next one. */
  function dueFor(pile, now) {
    if (pile === 'hour') return now + HOUR;
    if (pile === 'week') return endOfDay(now, toSunday(now) || 7);
    if (pile === 'month') return endOfMonth(now) > endOfDay(now, 7) ? endOfMonth(now) : endOfMonth(now, 1);
    return endOfDay(now);
  }

  /** The pile follows from the time left, so an objective moves up by itself. */
  function pileOf(task, now) {
    if (task.due - now <= HOUR) return 'hour';
    if (task.due <= endOfDay(now)) return 'day';
    return task.due <= endOfDay(now, 7) ? 'week' : 'month';
  }

  const freshState = () => ({ v: 2, tasks: [], pool: [...POOL], poolAt: 0, secret: null, used: [] });

  /** What was saved, with anything missing filled in. */
  function revive(text) {
    try {
      const s = JSON.parse(text);
      if (!s || !Array.isArray(s.tasks)) return freshState();
      // The first version numbered its objectives, which two devices would both do
      const tasks = s.tasks.map((t) => (typeof t.id === 'number' ? { ...t, id: `${t.made.toString(36)}-${t.id}`, at: t.done || t.made } : t));
      const { v, pool, poolAt, secret, used } = { ...freshState(), ...s };
      return { v: Math.max(2, v), tasks: tasks.sort(byId), pool, poolAt, secret: secret && { at: 0, ...secret }, used };
    } catch { return freshState(); }
  }

  const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  /** Later than the change before it, even when a clock was set back. */
  const after = (now, before) => Math.max(now, (before || 0) + 1);
  const newId = (now) => `${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

  /** [when] is a pile or an exact time. */
  function add(s, now, text, when) {
    const task = { id: newId(now), text, made: now, due: typeof when === 'number' ? when : dueFor(when || 'day', now), done: 0, at: now };
    s.tasks.push(task);
    s.tasks.sort(byId);
    return task;
  }
  const find = (s, id) => s.tasks.find((t) => t.id === id && !t.gone);
  const late = (task, now) => !task.done && task.due < now;
  const open = (s, now, pile) => s.tasks.filter((t) => !t.gone && !t.done && (!pile || pileOf(t, now) === pile)).sort((a, b) => a.due - b.due || a.made - b.made || byId(a, b));
  const redacted = (s, now) => s.tasks.filter((t) => !t.gone && t.done && !t.secret && dayKey(t.done) === dayKey(now)).sort((a, b) => b.done - a.done);
  /** Everything finished, newest first, in days. */
  function log(s) {
    const days = [];
    for (const t of s.tasks.filter((x) => !x.gone && x.done).sort((a, b) => b.done - a.done || byId(a, b))) {
      const day = dayKey(t.done);
      if (days.at(-1)?.day !== day) days.push({ day, tasks: [] });
      days.at(-1).tasks.push(t);
    }
    return days;
  }
  /** 14:05 */
  const clock = (at) => { const d = new Date(at); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  function change(s, now, id, next) { const t = find(s, id); if (t) Object.assign(t, next, { at: after(now, t.at) }); return t; }
  function toggle(s, now, id) { const t = find(s, id); return t && change(s, now, id, { done: t.done ? 0 : now }); }
  function move(s, now, id, pile) { const t = find(s, id); return t && pileOf(t, now) !== pile ? change(s, now, id, { due: dueFor(pile, now) }) : t; }
  /** A mark stays behind, so the other device removes it too. */
  function scrub(s, now, id) { s.tasks = s.tasks.map((t) => (t.id === id ? { id, gone: true, at: after(now, t.at) } : t)); }
  function setPool(s, now, pool) {
    if (same(pool, s.pool)) return;
    s.pool = pool; s.poolAt = after(now, s.poolAt);
    s.used = s.used.filter((x) => pool.includes(x));
  }

  /** What to put back to undo the step from [before] to [s]. Changes from the other device in the meantime stay. */
  function undoOf(before, s) {
    const old = new Map(before.tasks.map((t) => [t.id, t]));
    return { tasks: s.tasks.filter((t) => !same(t, old.get(t.id))).map((t) => old.get(t.id) || { id: t.id, gone: true }), pool: same(before.pool, s.pool) ? null : before.pool };
  }
  function undo(s, now, step) {
    for (const old of step.tasks) s.tasks = s.tasks.map((t) => (t.id === old.id ? { ...old, at: after(now, t.at) } : t));
    if (step.pool) setPool(s, now, step.pool);
  }

  /** Another one from the pool. None comes back before all have been used. */
  function draw(s, roll) {
    let left = s.pool.filter((x) => !s.used.includes(x));
    if (!left.length) {
      const last = s.used.at(-1);
      s.used = [];
      left = s.pool.filter((x) => x !== last);
      if (!left.length) left = [...s.pool];
    }
    const text = left[Math.min(left.length - 1, Math.floor(roll() * left.length))];
    if (text) s.used.push(text);
    return text || '';
  }

  /** Starts the day: a new Secret Objective, and what was finished a year ago is forgotten. True when something changed. */
  function wake(s, now, roll = Math.random) {
    const day = dayKey(now), old = s.secret;
    // The other device can be a time zone ahead
    if (old && old.day >= day && (old.text || !s.pool.length)) return false;
    s.tasks = s.tasks.filter((t) => !(t.gone || t.done) || t.at > now - (t.done ? 365 : 30) * 24 * HOUR);
    const text = draw(s, roll);
    // Not a change of yours, so an order opened on the other device wins
    s.secret = { day, text, read: false, swapped: false, done: 0, at: old && old.day === day ? after(now, old.at) : 0 };
    return true;
  }
  const setSecret = (s, now, next) => { s.secret = { ...s.secret, ...next, at: after(now, s.secret.at) }; };

  /** Finished, or open again. The log keeps a line about it. */
  function endSecret(s, now, done) {
    const x = s.secret, id = `secret-${x.day}`, old = s.tasks.find((t) => t.id === id);
    setSecret(s, now, done ? { done: now } : { done: 0, read: false });
    if (!done && !old) return;
    const at = after(now, old && old.at);
    s.tasks = [...s.tasks.filter((t) => t !== old), done ? { id, text: x.text, made: now, due: endOfDay(now), done: now, at, secret: true } : { id, gone: true, at }].sort(byId);
  }

  /** New orders, once a day, in a new sealed envelope. */
  function swap(s, now, roll = Math.random) {
    const x = s.secret;
    if (!x || x.swapped || x.done || s.pool.length < 2) return false;
    let text = draw(s, roll);
    if (text === x.text) text = draw(s, roll);
    setSecret(s, now, { text, swapped: true, read: false });
    return true;
  }

  // ---- Two devices ----
  const plain = (v) => JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, x[k]])) : x));
  const same = (a, b) => plain(a) === plain(b);
  // Any fixed choice works, as long as both devices make the same one
  const either = (a, b) => (plain(a) > plain(b) ? a : b);
  const newer = (a, b) => (a.at > b.at ? a : b.at > a.at ? b : either(a, b));

  /** Both devices get the same result, whatever the order. The newer change of each objective wins. [b] may hold only some. */
  function merge(a, b) {
    const tasks = new Map(a.tasks.map((t) => [t.id, t]));
    for (const t of b.tasks) tasks.set(t.id, tasks.has(t.id) ? newer(tasks.get(t.id), t) : t);
    const pool = a.poolAt > b.poolAt ? a : b.poolAt > a.poolAt ? b : { pool: either(a.pool, b.pool), poolAt: a.poolAt };
    // The list of used ones belongs to the order that wins
    const one = { secret: a.secret, used: a.used }, two = { secret: b.secret, used: b.used }, x = a.secret, y = b.secret;
    const order = !x || !y ? (x ? one : y ? two : either(one, two)) : x.day !== y.day ? (x.day > y.day ? one : two) : x.at !== y.at ? (x.at > y.at ? one : two) : either(one, two);
    return structuredClone({ v: 2, tasks: [...tasks.values()].sort(byId), pool: pool.pool, poolAt: pool.poolAt, ...order });
  }

  /** What the other device still misses after its message, or null. Objectives it did not send count only when it sent [all]. */
  function missing(merged, theirs, all) {
    const known = new Map(theirs.tasks.map((t) => [t.id, t]));
    const tasks = merged.tasks.filter((t) => (known.has(t.id) ? !same(t, known.get(t.id)) : all));
    return tasks.length || !same({ ...merged, tasks: 0 }, { ...theirs, tasks: 0 }) ? { ...merged, tasks } : null;
  }

  /** What the bubble and the reminders need while no page is running. */
  const brief = (s) => ({
    open: open(s, 0).map((t) => ({ text: t.text, due: t.due })),
    secret: s.secret && s.secret.text ? { day: s.secret.day, done: !!s.secret.done } : null,
    pool: s.pool.length,
  });

  /** The time left in a few letters: 42m, 7h, Fri, 31 Dec. */
  function left(due, now) {
    const ms = due - now;
    if (ms < 0) return 'late';
    if (ms < HOUR) return `${Math.ceil(ms / MINUTE)}m`;
    if (due <= endOfDay(now)) return `${Math.floor(ms / HOUR)}h`;
    const d = new Date(due);
    if (due <= endOfDay(now, 6)) return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()];
    return `${d.getDate()} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()]}`;
  }

  root.Logic = { PILES, POOL, HOUR, dayKey, endOfDay, endOfMonth, dueFor, pileOf, freshState, revive, add, find, late, open, redacted, log, clock, endSecret, toggle, move, scrub, change, setPool, undoOf, undo, wake, setSecret, swap, same, merge, missing, brief, left };
})(globalThis);
