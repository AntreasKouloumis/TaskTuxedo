// Objectives, their deadlines and the daily Secret Objective, without any screen code.
if (typeof module !== 'undefined') require('./game.js');
(function (root) {
  const Game = root.Game;
  const MINUTE = 60e3, HOUR = 60 * MINUTE;
  const PILES = ['hour', 'day', 'week', 'month'];
  // Things you do alone, for yourself, and would rather not. Finishing one brings a golden one of the same kind, which is harder than all of them.
  const ORDERS = {
    cold: {
      pool: ['Finish your shower with one cold minute.', 'Take a two-minute shower, all of it cold.', 'Stand outside in a T-shirt for ten minutes.'],
      gold: ['Take a five-minute shower, all of it cold.', 'Sit in a cold bath up to your waist for four minutes.'],
    },
    strength: {
      pool: [
        'Do as many push-ups as you can in one go. Rest, then do it again.', 'Do 100 push-ups before midnight, in as many sets as you need.', 'Hold a plank for two minutes.',
        'Hold a wall sit for two minutes.', 'Do 50 burpees, as fast as you can.', 'Do 150 squats without sitting down in between.',
      ],
      gold: ['Do 200 push-ups before midnight.', 'Do 100 burpees in one session.', 'Do 400 squats before midnight.', 'Hold a plank for eight minutes in total, before midnight.'],
    },
    run: {
      pool: ['Run until you want to stop, then ten more minutes.', 'Run 5 km in under 30 minutes.', 'Sprint up a hill or a long staircase ten times.', 'Climb forty floors of stairs before midnight.'],
      gold: ['Run 5 km in under 25 minutes.', 'Run 10 km without walking.', 'Climb a hundred floors of stairs before midnight.'],
    },
    walk: {
      pool: ['Walk for an hour without a destination.', 'Walk 15,000 steps before midnight.', 'Take a route home you have never taken.', 'Go somewhere in your town you have never been.'],
      gold: ['Walk 25,000 steps before midnight.', 'Walk 15 km in one go.'],
    },
    fast: {
      pool: ['Fast for 16 hours, counted from your last meal.', 'Drink nothing but water until midnight.', 'Eat nothing sweet until midnight.'],
      gold: ['Eat nothing more until midnight. Only water.', 'Fast for 20 hours, counted from your last meal.'],
    },
    silence: {
      pool: [
        'Go outside for an hour without your phone.', 'Sit in silence for fifteen minutes. No phone, no music.', 'Eat out alone and leave your phone in your pocket.',
        'Delete the app that eats most of your time, for today.', 'Sleep tonight with your phone in another room.',
      ],
      gold: ['Sit in silence for a whole hour. No phone, no music.', 'Lock your phone in a drawer for four hours.'],
    },
    nerve: {
      pool: ['Record yourself speaking for two minutes, then watch it.', 'Sing one whole song at full volume.', 'Wear the thing you never dare to wear.'],
      gold: ['Record yourself singing a whole song, then watch it twice.', 'Go outside for an hour in the thing you never dare to wear.'],
    },
    make: {
      pool: [
        'Write one page about what you are avoiding.', 'Cook something you have never cooked.', 'Draw your own face in ten minutes, and keep it.',
        'Make something ugly on purpose, and finish it.', 'Write a letter to yourself in ten years.',
      ],
      gold: ['Write five pages by hand without stopping.', 'Cook three courses you have never cooked.', 'Draw your own face ten times, and keep them all.'],
    },
    study: {
      pool: ['Learn twenty words of a language you do not speak.', 'Read thirty pages without a break.'],
      gold: ['Learn sixty words of a language you do not speak.', 'Read a hundred pages before midnight.'],
    },
    clean: {
      pool: ['Do the thing you have put off the longest, for ten minutes.', 'Throw away ten things you only keep out of guilt.'],
      gold: ['Finish the thing you have put off the longest. All of it.', 'Throw away fifty things before midnight.'],
    },
  };
  const POOL = Object.values(ORDERS).flatMap((x) => x.pool);
  // These became harder when the physical dares arrived. A stored pool that still has one gets all the dares.
  const SOFT = ['Do push-ups until you cannot do one more.', 'Run until you want to stop, then one more minute.'];
  const DARES = ['cold', 'strength', 'run', 'walk', 'fast'].flatMap((x) => ORDERS[x].pool);
  // The first pool sent you to other people. These are taken out where they are still stored.
  const RETIRED = [
    'Ask for a discount somewhere you never would.', 'Send a message to someone you admire.', 'Show someone a piece of work that is not finished.',
    'Start a conversation with a stranger.', 'Say no to something you would usually accept.', 'Call someone you have not spoken to for a year.',
    'Give an honest compliment to three people.', 'Order something you cannot pronounce.', 'Ask a question in a room where you would stay quiet.',
    'Ask someone for blunt feedback and only say thank you.',
  ];
  // What an objective pays before the multiplier and a critical. Finishing it early pays more.
  const WORTH = { hour: 100, day: 200, week: 300, month: 500 }, LATE = 50, SECRET = 1000, GOLD = 2500, CLEAR = 500, COMBO_MAX = 5;
  // Until 31 Dec 2026 the pay was 50 times as high. What is stored keeps that scale, so old and new versions agree, and one action is 50 of it.
  // The first three objectives you file in a day pay one action each.
  const UNIT = 50, FILED = 3;
  // How far one finished objective pushes the Status Quo down, and a late one up
  const PUSH = 15, SHOVE = 30, SLIP = 10, WON = 50;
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

  const freshState = () => ({ v: 2, tasks: [], pool: [...POOL], poolAt: 0, secret: null, used: [], game: Game.fresh() });

  /** What was saved, with anything missing filled in. */
  function revive(text) {
    try {
      const s = JSON.parse(text);
      if (!s || !Array.isArray(s.tasks)) return freshState();
      // The first version numbered its objectives, which two devices would both do
      const tasks = s.tasks.map((t) => (typeof t.id === 'number' ? { ...t, id: `${t.made.toString(36)}-${t.id}`, at: t.done || t.made } : t));
      const { v, pool, poolAt, secret, used, game } = { ...freshState(), ...s };
      return renew({ v: Math.max(2, v), tasks: tasks.sort(byId), pool, poolAt, secret: secret && { at: 0, ...secret }, used, game: Game.revive(game) });
    } catch { return freshState(); }
  }

  /** The app was called SleeperState until 26 Dec 2026. What that one saved is copied once, and the old entries stay as a backup. */
  function adopt(store) {
    const old = 'sleeperstate';
    for (const key of Array.from({ length: store.length }, (_, i) => store.key(i))) {
      if (key !== old && !key.startsWith(old + '.')) continue;
      const next = 'tasktuxedo' + key.slice(old.length);
      if (store.getItem(next) === null) store.setItem(next, store.getItem(key));
    }
  }

  /** Swaps the retired ones for the new ones. Two devices that both do it end up with the same. */
  function renew(s) {
    if (s.pool.some((x) => RETIRED.includes(x))) {
      const own = s.pool.filter((x) => !RETIRED.includes(x));
      s.pool = s.poolAt ? [...own, ...POOL.filter((x) => !own.includes(x))] : [...POOL];
      s.poolAt++; s.used = s.used.filter((x) => s.pool.includes(x));
    }
    if (s.pool.some((x) => SOFT.includes(x))) {
      const own = s.pool.filter((x) => !SOFT.includes(x));
      s.pool = s.poolAt ? [...own, ...DARES.filter((x) => !own.includes(x))] : [...POOL];
      s.poolAt++; s.used = s.used.filter((x) => s.pool.includes(x));
    }
    const x = s.secret;
    if (x && !x.done && RETIRED.includes(x.text)) {
      const text = s.pool[Number(x.day.replaceAll('-', '')) % s.pool.length];
      s.secret = { ...x, text, read: false, at: x.at + 1 }; if (!s.used.includes(text)) s.used.push(text);
    }
    return s;
  }

  const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  /** Later than the change before it, even when a clock was set back. */
  const after = (now, before) => Math.max(now, (before || 0) + 1);
  const newId = (now) => `${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

  /** [when] is a pile or an exact time. */
  function add(s, now, text, when) {
    const task = { id: newId(now), text, made: now, due: typeof when === 'number' ? when : dueFor(when || 'day', now), done: 0, at: now };
    if (s.tasks.filter((t) => t.filed && dayKey(t.made) === dayKey(now)).length < FILED) task.filed = 1;
    s.tasks.push(task);
    s.tasks.sort(byId);
    return task;
  }
  const find = (s, id) => s.tasks.find((t) => t.id === id && !t.gone);
  const late = (task, now) => !task.done && task.due < now;
  // Where it stands in its pile: by its time, or where you put it. A place counts only in the pile it was given for.
  const placeOf = (t, pile) => (pile && t.pile === pile ? t.pos : t.due);
  const open = (s, now, pile) => s.tasks.filter((t) => !t.gone && !t.done && (!pile || pileOf(t, now) === pile)).sort((a, b) => placeOf(a, pile) - placeOf(b, pile) || a.made - b.made || byId(a, b));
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
  /** Finished, with its points, or open again. */
  function toggle(s, now, id, roll) {
    const t = find(s, id);
    if (!t) return t;
    if (t.done) return change(s, now, id, { done: 0 });
    const pay = payFor(s, now, t, worth(t, now), roll), clear = open(s, now).length === 1 && !s.tasks.some((x) => x.bonus && x.done && !x.gone && dayKey(x.done) === dayKey(now));
    return change(s, now, id, { done: now, ...pay, bonus: clear ? CLEAR : 0 });
  }

  // ---- Points ----
  // Everything follows from the finished objectives, so two devices agree on it and an undo takes it back.
  const worth = (task, now) => (late(task, now) ? LATE : WORTH[pileOf(task, now)]);
  const critical = (r) => (r < .01 ? 20 : r < .07 ? 5 : r < .27 ? 2 : 1);
  const lastDone = (s) => s.tasks.reduce((a, t) => (!t.gone && t.done && t.combo && (!a || t.done > a.done) ? t : a), null);
  /** The multiplier of the next objective: 2x within an hour of the last one, then 3x, up to 5x. */
  function combo(s, now) {
    const t = lastDone(s), left = t ? t.done + HOUR - now : 0;
    return left > 0 ? { n: Math.min(COMBO_MAX, t.combo + 1), left: Math.min(left, HOUR) } : { n: 1, left: 0 };
  }
  // The first roll is kept, so undoing and finishing again cannot fish for a better one
  function payFor(s, now, old, base, roll = Math.random) { const crit = (old && old.crit) || critical(roll()), { n } = combo(s, now); return { crit, combo: n, points: base * n * crit }; }
  /** All actions ever earned: filed, finished, cleared. */
  const points = (s) => s.tasks.reduce((sum, t) => sum + (t.filed || 0) + (t.done || t.gone ? (t.points || 0) + (t.bonus || 0) : 0) / UNIT, 0);
  const earned = (t) => (t.done ? ((t.points || 0) + (t.bonus || 0)) / UNIT : 0);
  /** What it would pay now, before the multiplier. */
  const offer = (task, now) => worth(task, now) / UNIT;

  // ---- The Status Quo ----
  // SNOOZE wants every day to look like the last one. The meter starts at 100% and what you finish pushes it down.
  /** How the day [day] stands or stood: { quo, done, clear, met }. */
  function dayOf(s, day, now = Infinity) {
    const end = endOfDay(Game.dateOf(day).getTime()), start = endOfDay(Game.dateOf(day).getTime(), -1) + 1; let done = 0, quo = 100, open = 0;
    for (const t of s.tasks) {
      if (t.gone) continue;
      if (t.done >= start && t.done <= end) { done++; quo -= t.secret ? SHOVE : PUSH; }
      if (t.secret || t.made > end || t.due > end) continue;
      if (!t.done || t.done > end) open++;
      if (t.due >= start && t.due < now && (!t.done || t.done > t.due)) quo += SLIP;
    }
    quo = Math.max(0, Math.min(100, quo)); const clear = done > 0 && !open;
    return { quo, done, clear, met: quo < WON || clear };
  }
  const quoNow = (s, now) => dayOf(s, dayKey(now), now);
  // A day is written down as 1 to 101 when it was won, by how far the meter fell, and as less than 1 when it was not
  const grade = (d) => (d.met ? 1 + (100 - d.quo) : Math.min(.99, (100 - d.quo) / 100));
  const daily = (s, now = Date.now()) => {
    const g = Game.revive(s.game), today = dayKey(now), dates = s.tasks.filter((t) => t.done && !t.gone).map((t) => dayKey(t.done)).concat(Object.keys(g.days));
    return {
      first: dates.reduce((a, b) => (a && a < b ? a : b), ''),
      of(day) { const kept = g.days[day] || 0, live = day === today ? grade(quoNow(s, now)) : kept ? 0 : grade(dayOf(s, day)), v = Math.max(kept, live); return { v: v >= 1 ? 1 : v, met: v >= 1, rest: false, quo: v >= 1 ? 101 - v : 100 - v * 100 }; },
    };
  };
  /** Writes down how the past days ended, because burned objectives take their history with them. */
  function closeDays(s, now) {
    const g = s.game = Game.begin(Game.revive(s.game), dayKey(now)); let changed = false;
    for (let day = Game.addDays(dayKey(now), -1), i = 0; day >= g.from && i < 60; day = Game.addDays(day, -1), i++) { const v = grade(dayOf(s, day)); if (v > (g.days[day] || 0)) { Game.close(g, day, v); changed = true; } }
    return changed;
  }
  /** Into another pile, or to another place in its own. [at] is how many of the others stand before it. */
  function move(s, now, id, pile, at) {
    const t = find(s, id); if (!t) return t;
    const list = open(s, now, pile), home = pileOf(t, now) === pile, next = home ? {} : { due: dueFor(pile, now) };
    if (home && (at == null || list.indexOf(t) === at)) return t;
    const rest = list.filter((x) => x !== t); if (at == null || !rest.length) return change(s, now, id, next);
    const low = at > 0 ? placeOf(rest[at - 1], pile) : null, high = at < rest.length ? placeOf(rest[at], pile) : null;
    if (low == null || high == null || high - low > 1) return change(s, now, id, { ...next, pile, pos: low == null ? high - MINUTE : high == null ? low + MINUTE : Math.floor((low + high) / 2) });
    // No room between two with the same time, so the whole pile is numbered. A new one still comes last.
    const end = placeOf(rest.at(-1), pile); rest.splice(at, 0, t);
    rest.forEach((x, i) => change(s, now, x.id, { ...(x === t && next), pile, pos: end - (rest.length - i) * MINUTE }));
    return find(s, id);
  }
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
    closeDays(s, now);
    s.tasks = s.tasks.flatMap((t) => {
      if (!(t.gone || t.done) || t.at > now - (t.done ? 365 : 30) * 24 * HOUR) return [t];
      // Forgotten, but its points still count
      const kept = (t.points || 0) + (t.bonus || 0) + (t.filed || 0) * UNIT; return kept ? [{ id: t.id, gone: true, at: t.at, points: kept }] : [];
    });
    // Not a change of yours, so an order opened on the other device wins. An empty device stays below 0, so a new phone never replaces the order of the PC.
    const empty = !s.tasks.length && !s.poolAt, text = draw(s, roll);
    s.secret = { day, text, read: false, swapped: false, done: 0, at: old && old.day === day ? after(now, old.at) : empty ? -1 : 0 };
    return true;
  }
  const setSecret = (s, now, next) => { s.secret = { ...s.secret, ...next, at: s.secret.at < 0 ? s.secret.at / 2 : after(now, s.secret.at) }; };

  /** Writes a finished order into the log, or takes it out again. What it once rolled stays, so nobody can fish for a critical. */
  function book(s, now, id, done, base, roll, more) {
    const old = s.tasks.find((t) => t.id === id);
    if (!done && !old) return;
    const at = after(now, old && old.at), pay = done ? payFor(s, now, old, base, roll) : { crit: old.crit };
    s.tasks = [...s.tasks.filter((t) => t !== old), done ? { id, made: now, due: endOfDay(now), done: now, at, secret: true, ...more, ...pay } : { id, gone: true, at, ...pay }].sort(byId);
  }

  /** A harder one of the same kind. One you wrote yourself has no kind, so it comes back as its own harder version. */
  function goldFor(text, roll) {
    const kind = Object.values(ORDERS).find((x) => x.pool.includes(text));
    return kind ? kind.gold[Math.min(kind.gold.length - 1, Math.floor(roll() * kind.gold.length))] : `Once more, and twice as hard: ${text}`;
  }

  /** Finished, which brings a golden one, or open again. The golden one stays the same when you finish it a second time. */
  function endSecret(s, now, done, roll = Math.random) {
    const x = s.secret;
    if (!done && x.gold && x.gold.done) endGold(s, now, false);
    book(s, now, `secret-${x.day}`, done, SECRET, roll, { text: x.text });
    const gold = { text: (x.gold && x.gold.text) || (done ? goldFor(x.text, roll) : ''), read: false, done: 0 };
    setSecret(s, now, { ...(done ? { done: now } : { done: 0, read: false }), ...(gold.text && { gold }) });
  }
  const setGold = (s, now, next) => setSecret(s, now, { gold: { ...s.secret.gold, ...next } });
  /** The golden one is there once the first is finished. */
  const goldOf = (s) => (s.secret && s.secret.done && s.secret.gold) || null;
  function endGold(s, now, done, roll) {
    book(s, now, `gold-${s.secret.day}`, done, GOLD, roll, { text: s.secret.gold.text, gold: true });
    setGold(s, now, done ? { done: now } : { done: 0, read: false });
  }

  /** Another order in a new sealed envelope. The golden one belonged to the old order. */
  function redraw(s, now, roll, next) {
    const old = s.secret.text;
    let text = draw(s, roll);
    if (text === old && s.pool.length > 1) text = draw(s, roll);
    const { gold, ...rest } = s.secret; s.secret = rest;
    setSecret(s, now, { text, read: false, ...next });
  }
  /** New orders, once a day. */
  function swap(s, now, roll = Math.random) {
    const x = s.secret;
    if (!x || x.swapped || x.done || s.pool.length < 2) return false;
    redraw(s, now, roll, { swapped: true });
    return true;
  }
  /** The day starts over: what was finished is open again, and a new sealed envelope lies there. */
  function reroll(s, now, roll = Math.random) {
    if (!s.secret) return;
    if (s.secret.done) endSecret(s, now, false);
    redraw(s, now, roll, { swapped: false });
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
    const order = !x || !y ? (x ? one : y ? two : either(one, two)) : x.at < 0 !== y.at < 0 ? (y.at < 0 ? one : two) : x.day !== y.day ? (x.day > y.day ? one : two) : x.at !== y.at ? (x.at > y.at ? one : two) : either(one, two);
    return structuredClone({ v: 2, tasks: [...tasks.values()].sort(byId), pool: pool.pool, poolAt: pool.poolAt, ...order, game: Game.merge(a.game, b.game) });
  }

  /** What the other device still misses after its message, or null. Objectives it did not send count only when it sent [all]. */
  function missing(merged, theirs, all) {
    const known = new Map(theirs.tasks.map((t) => [t.id, t]));
    const tasks = merged.tasks.filter((t) => (known.has(t.id) ? !same(t, known.get(t.id)) : all));
    return tasks.length || !same({ ...merged, tasks: 0, game: 0 }, { ...theirs, tasks: 0, game: 0 }) || !Game.agrees(merged.game, theirs.game) ? { ...merged, tasks } : null;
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

  root.Logic = { PILES, POOL, CLEAR: CLEAR / UNIT, UNIT, SECRET: SECRET / UNIT, GOLD: GOLD / UNIT, dayOf, quoNow, daily, closeDays, worth: offer, combo, points, earned, HOUR, dayKey, endOfDay, endOfMonth, dueFor, pileOf, freshState, revive, adopt, add, find, late, open, redacted, log, clock, endSecret, goldOf, setGold, endGold, reroll, ORDERS, toggle, move, scrub, change, setPool, undoOf, undo, wake, setSecret, swap, same, merge, missing, brief, left };
})(globalThis);
