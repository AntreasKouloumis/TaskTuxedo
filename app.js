// The screen: the radio, the dossier, the Secret Objective and the settings.
(function () {
  const L = Logic, KEY = 'tasktuxedo';
  // In the Windows app an open pane lives in a window of its own, see openPane
  let away = null;
  const $ = (id) => document.getElementById(id) || (away && away.document.getElementById(id));
  // The Android and Windows apps put this object in the page. A browser does not have it.
  const phone = window.TaskTuxedoApp, onPc = !!phone && phone.kind() === 'pc';
  const NAMES = { hour: ['Immediate', 'next hour'], day: ['Tonight', 'end of day'], week: ['This week', 'end of week'], month: ['Long game', 'end of month'] };

  let lab = false, offset = 0, state, talk = null, drag = null, undo = null, undoTimer, lineTimer, sync = null, linkOn = false;
  const now = () => Date.now() + offset;
  function load() { try { return L.revive(localStorage.getItem(KEY)); } catch { return L.freshState(); } }
  function save() {
    if (lab) return;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { say('Not saved. Storage is full.', 8000); }
    if (phone) phone.brief(JSON.stringify(L.brief(state)));
    if (sync) sync.push();
  }
  // What the other device or the other page did. A newer change here is never lost, because both are merged.
  function absorb(other) {
    const mine = lab ? load() : state, merged = L.merge(mine, other);
    if (L.same(mine, merged)) return;
    if (lab) { try { localStorage.setItem(KEY, JSON.stringify(merged)); } catch { /* storage is off */ } return; }
    state = merged; save(); paint();
  }
  // Rows under a finger stay where they are
  let burning = 0;
  const hands = () => talk || drag || press || burning;
  function paint() { if (hands()) setTimeout(paint, 300); else drawAll(); }
  const make = (tag, name, text) => { const e = document.createElement(tag); if (name) e.className = name; if (text != null) e.textContent = text; return e; };
  const button = (text, name, act) => { const b = make('button', name, text); b.type = 'button'; b.onclick = (e) => { e.stopPropagation(); act(); }; return b; };
  const buzz = (ms) => { if (phone) phone.buzz(String(ms)); else if (navigator.vibrate) navigator.vibrate(ms); };

  // ---- The handler's line ----
  function standing() {
    const open = L.open(state, now()), late = open.filter((t) => L.late(t, now())).length, soon = L.open(state, now(), 'hour').length;
    const secret = state.secret && state.secret.text && !state.secret.done;
    if (!state.tasks.length) return 'Hold and say: buy milk today.';
    if (late) return `${late} compromised. Fix it.`;
    if (soon) return soon === 1 ? 'One is due within the hour.' : `${soon} are due within the hour.`;
    if (secret && !state.secret.read) return 'Wake up, sleeper. New orders.';
    const gold = goldNow(); if (gold && !gold.read) return 'Golden orders. Harder, and worth more.';
    if (open.length) return 'You know what to do.';
    return secret ? 'One order left. The secret one.' : 'Go dark. Nothing to report.';
  }
  const print = (text) => { $('line').textContent = text; Holo.changed(); };
  function say(text, ms = 3500) { print(text); clearTimeout(lineTimer); lineTimer = setTimeout(() => { lineTimer = 0; print(logOn ? logLine() : standing()); }, ms); }
  function logLine() { const n = state.tasks.filter((t) => !t.gone && t.done).length, today = state.tasks.filter((t) => !t.gone && t.done && L.dayKey(t.done) === L.dayKey(now())).length; return n ? `${n} finished. ${today} today.` : 'Nothing finished yet.'; }

  // ---- Actions, the currency SNOOZE fears ----
  const many = (n) => n.toLocaleString('en-US');
  const WINS = ['Clean work.', 'Textbook.', 'No witnesses.', 'They never saw you.', 'We deny everything.', 'Nobody will ever know.', 'Smooth.', 'As ordered.', 'Consider it buried.'];
  // The score on the glass lags behind while coins are on their way to it
  const purse = () => Game.wallet(Game.revive(state.game), L.points(state)).have;
  let shown$ = 0, flying = 0, chain = 1;
  function drawScore(v, hot) { shown$ = v; Holo.score(v, hot); $('points').textContent = `${many(v)} actions`; }
  function drawChain() { const { n, left } = L.combo(state, now()); Holo.combo(n, left); chain = n; $('times').textContent = n > 1 ? `next one pays ${n} times` : ''; }
  /** The Status Quo of today. At 0% SNOOZE goes off the air. */
  let quoWas = null;
  function drawQuo() {
    const d = L.quoNow(state, now()), box = $('quo'), day = L.dayKey(now()); box.children[0].style.transform = `scaleX(${d.quo / 100})`; box.classList.toggle('won', d.met); box.setAttribute('aria-valuenow', d.quo);
    box.lastElementChild.textContent = d.quo <= 0 ? 'SNOOZE is off the air' : `${d.quo}%${d.met ? ', day won' : ''}`; box.title = 'Below 50% by midnight, or everything due today done, wins the day';
    if (quoWas && quoWas.day === day && quoWas.quo !== d.quo) { box.classList.remove('hit'); void box.offsetWidth; box.classList.add('hit'); if (d.quo <= 0) setTimeout(() => { stamp('Off the air'); spill(50); say('SNOOZE lost the signal. The Status Quo is dead.', 9000); game.mood('win'); }, 1700); else if (d.met && !quoWas.met) setTimeout(() => { game.mood('win'); say('Day won. SNOOZE is losing its grip.', 6000); }, 900); }
    quoWas = { day, ...d };
  }
  /** After midnight: how yesterday ended, once on each device. */
  function report() {
    const today = L.dayKey(now()), day = Game.addDays(today, -1), key = KEY + '.report', view = game.view(), kind = view.kinds.get(day); let seen = '';
    if (lab ? report.lab === day : false) return; try { seen = lab ? '' : localStorage.getItem(key) || ''; if (!lab) localStorage.setItem(key, day); } catch { return; } report.lab = day;
    if (seen >= day || !kind || day < state.game.from) return;
    const d = L.dayOf(state, day), { quo } = L.daily(state, now()).of(day), paid = state.tasks.filter((t) => t.done && !t.gone && L.dayKey(t.done) === day).reduce((n, t) => n + L.earned(t), 0), rows = [['Finished', many(d.done)], ['Actions', many(paid)], ['Status Quo', `${Math.round(quo)}%`]];
    if (kind === 'met') game.tell({ top: 'Midnight report', title: quo <= 0 ? 'SNOOZE is off the air' : 'Day won', text: `${view.n} ${view.n === 1 ? 'day' : 'days'} in a row. They are getting nervous.`, rows, close: 'Back to work', mood: 'win' });
    else if (kind === 'ice') game.tell({ top: 'Midnight report', title: 'Alibi used', text: 'SNOOZE cannot prove you were gone. Your streak is safe.', rows, close: 'I was never here', tone: '#7cc9f5' });
    else game.tell({ top: 'A letter from SNOOZE', title: 'Dear citizen,', text: ['Thank you for your continued inactivity. You are no longer a threat.', 'Society for Normal, Ordinary, Obedient, Zero-change Existence'], rows, close: 'We will see about that', mood: 'sad', tone: '#ff5a6e' });
  }

  /** Pays out [n] at a point of the screen: a hit that everything feels, and coins that fly into the score. It gets wilder with the multiplier. */
  function reward(n, x, y, { crit = 1, combo = 1, pink = false, bonus = 0 } = {}) {
    const big = crit > 1, to = Fx.middle($('score')), from = shown$, end = purse() - bonus / L.UNIT, force = n * L.UNIT, coins = Math.min(26, 8 + Math.round(Math.sqrt(force) / 2.5) + (big ? 6 : 0)), left = $('score').getBoundingClientRect().left + 19, wild = combo - 1;
    Sound.hit(wild, crit); buzz(big ? [90, 40, 60, 30, 60, 30, 220] : [80, 25, 45, 25, 20]);
    Fx.stop(big ? 130 : 75); Holo.shock(x, y, (big ? 1.5 : 1) + wild * .12); if (!Stage.calm.matches) $('flash').animate([{ opacity: big ? .4 : .2 }, { opacity: 0 }], 240);
    Fx.shake(big ? 1.5 + Math.min(1, crit / 12) : .7 + wild * .1); Holo.blaze(x, y, big, pink || big); Fx.ring(x, y, big ? 460 : 230, big ? '#ff6ac0' : '#58b4ff'); Fx.ring(x, y, big ? 260 : 110, '#fff');
    Fx.sparks(x, y, big ? 80 : 40 + wild * 8, big ? 1.3 : .85, ['#fff', '#8fd0ff', '#4d8dff', '#c9a2ff']); if (big || wild > 1) Fx.foil(x, y, big ? 34 : wild * 7, big ? 1 : .8);
    // With a multiplier, lightning jumps to it
    if (wild) { const at = Fx.middle($('combo')), color = ['#8d6bff', '#a86bff', '#d95cff', '#ff5ab4'][wild - 1]; for (let i = 0; i < Math.min(3, wild); i++) Fx.bolt(x, y, at, .7 + wild * .15, color); Fx.sparks(...at, 8 + wild * 5, .5, ['#fff', color]); Sound.zap(wild); }
    if (big) spill(12 + crit);
    // With a stamp in the middle of the screen, the number goes below it
    Fx.text(big || pink ? innerWidth / 2 : x, big || pink ? innerHeight * .42 + 88 : y - 30, `+${many(n)}`, Math.min(62, 28 + Math.sqrt(force) * .75), big ? '#ff5ab4' : '#4db2ff');
    flying++; const mine = flying;
    Fx.fly(x, y, [Math.min(to[0], left), to[1]], coins, (i, all) => {
      if (!flying) return;
      drawScore(Math.max(shown$, Math.round(from + (end - from) * (i + 1) / all)), .9); Sound.coin(i); if (i % 4 === 3) buzz(8);
      if (i === all - 1) { Sound.cash(); buzz(25); Fx.ring(left, to[1], 80, '#ffb648'); Fx.sparks(left, to[1], 18, .5, ['#fff', '#ffd27a', '#ff9a2e']); }
    });
    // Whatever got lost on the way is there in the end
    setTimeout(() => { if (mine === flying) { flying = 0; if (game.update().length) report.badge = 1; drawScore(purse(), 0); } }, 2300);
  }
  /** Coins rain onto the walkie-talkie. */
  function spill(n) { Fx.rain(n, $('radio').getBoundingClientRect().top, Sound.clink); }

  // ---- Drawing ----
  function row(task, fresh) {
    const li = make('li', 'row'), time = make('time', '', task.done ? L.clock(task.done) : L.left(task.due, now()));
    li.dataset.id = task.id;
    if (task.done) li.classList.add('done');
    li.append(make('span'));
    if (L.late(task, now())) { li.classList.add('late'); time.textContent = 'Compromised'; }
    const pay = task.done ? L.earned(task) : L.worth(task, now()) * L.combo(state, now()).n; if (pay) time.append(make('small', '', `+${many(pay)}`));
    const text = make('span', 'text', task.text);
    text.tabIndex = 0; text.setAttribute('role', 'checkbox'); text.setAttribute('aria-checked', !!task.done);
    li.append(text, time);
    if (!task.done) { const redo = make('button', 'redo'); redo.type = 'button'; redo.title = 'Say it again'; redo.setAttribute('aria-label', `Say ${task.text} again`); li.append(redo); }
    if (fresh.includes(task.id)) { li.classList.add('new'); li.style.setProperty('--i', fresh.indexOf(task.id)); }
    return li;
  }

  // ---- The log ----
  let logOn = false;
  function dayName(day) {
    if (day === L.dayKey(now())) return 'Today';
    if (day === L.dayKey(L.endOfDay(now(), -1))) return 'Yesterday';
    return new Date(day + 'T12:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  }
  const logPiles = () => L.log(state).map(({ day, tasks }) => {
    const s = make('section', 'pile'), h = make('h2', '', dayName(day)), ul = make('ul'); const sum = tasks.reduce((n, t) => n + L.earned(t), 0); h.append(make('span', '', `${tasks.length} done${sum ? `, +${many(sum)}` : ''}`));
    ul.append(...tasks.map((t) => {
      const li = row(t, []), text = li.querySelector('.text'); li.classList.add('logged'); text.removeAttribute('role'); text.removeAttribute('aria-checked');
      if (t.secret) li.classList.add(t.gold ? 'golden-one' : 'hidden-one');
      if (t.done > t.due) li.querySelector('time').firstChild.data += ', late';
      return li;
    }));
    s.append(h, ul); return s;
  });
  function setLog(on) { if (on === logOn) return; logOn = on; $('log').textContent = on ? 'Back' : 'Log'; $('log').setAttribute('aria-pressed', on); drawAll(); Holo.top(); }
  $('log').onclick = () => { if (!talk && !drag && !Holo.busy()) { Sound.thump(); setLog(!logOn); } };

  /** The seconds until midnight. */
  function tick() {
    setTimeout(tick, 1000 - now() % 1000 + 5);
    if (document.hidden) return;
    if (state.secret && state.secret.day < L.dayKey(now()) && !hands()) drawAll(); else { Holo.clock(L.endOfDay(now()) + 1 - now()); const was = chain; drawChain(); if (chain !== was && !hands()) drawAll(); }
  }
  /** How tense the music gets: a little with each objective, more in the last hour of one, most when one is late. */
  function strain(open) {
    const least = Math.min(L.HOUR, ...open.map((t) => t.due - now()));
    return least < 0 ? .9 : least < L.HOUR ? .35 + .45 * (1 - least / L.HOUR) : Math.min(.25, open.length * .03);
  }
  function drawAll(fresh = []) {
    if (L.wake(state, now())) save();
    const open = L.open(state, now()), left = L.endOfDay(now()) + 1 - now(), hours = Math.floor(left / L.HOUR);
    $('count').textContent = open.length; $('left').textContent = `${hours} hours ${Math.floor((left - hours * L.HOUR) / 60000)} minutes`;
    Holo.numbers(open.length, open.some((t) => L.late(t, now())), left); drawChain(); if (!flying) game.update(); if (!flying) drawScore(purse(), 0); drawQuo(); report();
    Sound.mood(strain(open));
    if (!lineTimer) print(logOn ? logLine() : standing());
    const parts = logOn ? logPiles() : L.PILES.map((pile) => {
      const s = make('section', 'pile'), h = make('h2', '', NAMES[pile][0]), ul = make('ul');
      s.dataset.pile = pile; h.append(make('span', '', NAMES[pile][1]));
      ul.append(...L.open(state, now(), pile).map((t) => row(t, fresh)));
      s.append(h, ul); return s;
    });
    const gone = L.redacted(state, now());
    if (gone.length && !logOn) { const s = make('section', 'pile'), h = make('h2', '', 'Redacted today'), ul = make('ul'); h.append(make('span', '', 'earlier days: Log')); ul.append(...gone.map((t) => row(t, []))); s.append(h, ul); parts.push(s); }
    const top = $('dossier').scrollTop;
    $('dossier').replaceChildren(...parts); $('dossier').scrollTop = top;
    drawSecret();
    Holo.changed(); if (fresh.length) Holo.reveal(fresh[0]);
  }
  // The object stays in place between drawings, so it keeps turning. It is only made again when it says something else.
  let shown = '';
  const burns = () => `burns in ${L.left(L.endOfDay(now()), now())}`;
  const secretKey = (x, gold) => JSON.stringify([x.day, x.text, x.read, x.done, x.swapped, state.pool.length > 1, gold]);
  // The golden one comes when the celebration of the first is over
  let later = 0;
  const goldNow = () => (later ? null : L.goldOf(state));
  function openAgain(act) { clearTimeout(later); later = 0; flying = 0; noUndo(); act(); save(); drawAll(); Holo.twirl(-1); }
  const undoSecret = () => openAgain(() => L.endSecret(state, now(), false)), undoGold = () => openAgain(() => L.endGold(state, now(), false));
  function orders(x, gold) {
    const text = make('p', 'order', x.text), acts = make('div', 'acts');
    if (x.done) acts.append(button('Undo', '', gold ? undoGold : undoSecret));
    else if (gold) acts.append(button(`Done, +${L.GOLD}`, 'go', doneGold), button('Undo the first', '', undoSecret));
    else {
      acts.append(button(`Done, +${L.SECRET}`, 'go', doneSecret));
      if (!x.swapped && state.pool.length > 1) acts.append(button('New orders', '', swapSecret));
    }
    const head = make('h2', '', `${gold ? 'Golden' : 'Secret'} Objective${x.done ? ' complete' : ''}`); if (!x.done) head.append(make('span', 'burns', burns()));
    return { parts: [head, text, acts], text };
  }
  function drawSecret() {
    const x = state.secret, box = $('secret');
    if (Holo.busy()) return;
    box.hidden = !x || !x.text;
    if (box.hidden) { shown = ''; return; }
    const gold = goldNow(), v = gold || x;
    if (shown === secretKey(x, gold)) { const left = box.querySelector('.burns'); if (left) left.textContent = burns(); return; }
    shown = secretKey(x, gold); box.className = (v.done ? 'done' : v.read ? '' : 'sealed') + (gold ? ' gold' : '');
    if (v.read) { Holo.card(orders(v, gold).parts, v.done, !!gold); return; }
    Holo.sealed(make('span', 'burns', burns()), !!gold);
    const b = box.firstChild; b.tabIndex = 0; b.setAttribute('role', 'button'); b.setAttribute('aria-label', `Open the ${gold ? 'Golden' : 'Secret'} Objective`);
    b.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openSecret(); } };
  }
  async function openSecret() {
    const golden = !!goldNow();
    if (!state.secret || (goldNow() || state.secret).read || Holo.busy()) return;
    (golden ? L.setGold : L.setSecret)(state, now(), { read: true }); save();
    const gold = goldNow(), v = gold || state.secret, { parts, text } = orders(v, gold), key = secretKey(state.secret, gold);
    await Holo.open(parts, text, v.text, buzz);
    if (!Stage.calm.matches) { shown = key; $('secret').className = gold ? 'gold' : ''; }
    drawAll();
  }
  function doneSecret() {
    clearTimeout(later); later = setTimeout(bringGold, 3900);
    flying = flying || .5; L.endSecret(state, now(), true); save(); drawAll(); Holo.twirl(2); Holo.flare(); offerUndo(null, undoSecret);
    const got = L.find(state, `secret-${state.secret.day}`), [x, y] = Fx.middle($('secret')); flying = Math.floor(flying);
    stamp(got.crit > 1 ? `${got.crit}x critical` : 'Objective complete'); setTimeout(() => reward(got.points / L.UNIT, x, y, { ...got, bonus: 0, pink: true }), 230);
    if (got.crit > 1) setTimeout(() => stamp('Objective complete'), 1900); else { clearTimeout(later); later = setTimeout(bringGold, 2400); }
  }
  const GILT = ['#fff', '#ffd27a', '#ff9a2e'];
  /** The golden envelope takes the place of the finished card. */
  function bringGold() {
    if (hands() || Holo.busy()) { later = setTimeout(bringGold, 300); return; }
    later = 0; drawAll(); if (!goldNow()) return;
    Holo.twirl(2); Sound.rise(); buzz([30, 40, 80]); say('Golden orders. Harder, and worth more.', 5000);
    const [x, y] = Fx.middle($('secret')); Fx.ring(x, y, 300, '#ffb648'); Fx.sparks(x, y, 46, .9, GILT);
  }
  function doneGold() {
    flying = flying || .5; L.endGold(state, now(), true); save(); drawAll(); Holo.twirl(3); Holo.flare(); offerUndo(null, undoGold);
    const got = L.find(state, `gold-${state.secret.day}`), [x, y] = Fx.middle($('secret')); flying = Math.floor(flying);
    stamp(got.crit > 1 ? `${got.crit}x critical` : 'Pure gold'); spill(40); Fx.sparks(x, y, 60, 1.2, GILT); setTimeout(() => reward(got.points / L.UNIT, x, y, { ...got, bonus: 0, pink: true }), 230);
    if (got.crit > 1) setTimeout(() => stamp('Pure gold'), 1900);
  }
  function swapSecret() {
    L.swap(state, now()); save(); buzz(30); drawAll(); Holo.twirl(-1);
    const [x, y] = Fx.middle($('secret')); Fx.sparks(x, y, 26, .8);
    say('New orders. There is no second swap.');
  }
  Holo.tap = openSecret;
  function stamp(text) {
    Holo.stamp(text, () => { const x = innerWidth / 2, y = innerHeight * .42; Sound.stamp(); Fx.shake(1.3); Fx.ring(x, y, 400); Fx.sparks(x, y, 48); Fx.foil(x, y, 60, 1.1); buzz([80, 40, 40]); });
  }

  // ---- Finishing, moving, burning ----
  function noUndo() { clearTimeout(undoTimer); undo = null; $('undo').disabled = true; Holo.changed(); }
  /** The key for it works for six seconds. [act] takes back what is not in the list of objectives. */
  function offerUndo(before, act) {
    const step = act ? null : L.undoOf(before, state);
    undo = act || (() => { flying = 0; L.undo(state, now(), step); save(); drawAll(); }); $('undo').disabled = false; Holo.changed();
    clearTimeout(undoTimer); undoTimer = setTimeout(noUndo, 6000);
  }
  $('undo').onclick = () => { const act = undo; if (!act || talk || drag || Holo.busy()) return; Sound.thump(); noUndo(); act(); };
  function finish(id) {
    const task = L.find(state, id), li = $('dossier').querySelector(`[data-id="${id}"]`);
    if (!task || logOn) return;
    if (task.done) { flying = 0; L.toggle(state, now(), id); save(); drawAll(); return; }
    const before = structuredClone(state);
    const got = L.toggle(state, now(), id), { points, bonus, crit } = got; save();
    li.classList.add('cut'); Sound.cut(); buzz(35);
    // The bar slams down and the slab jumps
    const r = li.querySelector('.text').getBoundingClientRect(), pane = li.getBoundingClientRect();
    setTimeout(() => { const y = r.top + r.height / 2; Fx.chips(r.right, y, 16, '#5b2fb0'); Fx.glass(r.right, y, pane, 26 + got.combo * 4); Fx.chips(r.left + r.width / 2, y, 10, '#2a1650', .7);
      reward(points / L.UNIT, Math.min(innerWidth - 90, Math.max(innerWidth / 2, r.right)), y, got); say(`${WINS[Math.floor(Math.random() * WINS.length)]}${got.combo > 1 ? ` ${got.combo}x.` : ''}`);
      if (crit > 1) setTimeout(() => stamp(`${crit}x critical`), 140); // after the moment in which everything stands still
    }, 110);
    setTimeout(() => {
      paint();
      if (L.open(state, now()).length) return;
      setTimeout(() => { stamp('All clear'); spill(44); if (bonus && got.done) setTimeout(() => reward(bonus / L.UNIT, innerWidth / 2, innerHeight * .5, { combo: got.combo, pink: true }), 230); }, crit > 1 ? 1500 : 500);
    }, 340);
    offerUndo(before);
  }

  /** Gone for good, unless Undo brings it back. */
  function burn(id) {
    const before = structuredClone(state);
    burning++; flying = 0; L.scrub(state, now(), id); save(); Sound.burn(); buzz([30, 40, 20, 40, 20, 40, 60]); Fx.shake(.25);
    say('Burned. It never existed.'); offerUndo(before);
    return Holo.burn(id).then(() => { burning--; paint(); });
  }

  // Two taps finish it, a swipe to the right burns it, holding picks it up. The round arrow says it again.
  let press = null, tapped = null, hintTimer;
  const HOLD = 320, TWICE = 380;
  $('dossier').addEventListener('pointerdown', (e) => {
    const li = e.target.closest('.row');
    if (!li || e.button || talk || drag || !L.find(state, li.dataset.id)) return;
    const id = li.dataset.id, redo = !!e.target.closest('.redo'), { clientX, clientY } = e;
    press = { id, redo, x: clientX, y: clientY };
    if (redo) press.timer = setTimeout(() => { press = null; startTalk(id); }, 200);
    else if (!li.classList.contains('done')) press.timer = setTimeout(() => { press = null; startDrag(id, { clientX, clientY }); }, HOLD);
  });
  function tap({ id, redo }) {
    if (redo) { startTalk(id, true); return; }
    clearTimeout(hintTimer);
    if (tapped && tapped.id === id && performance.now() - tapped.t < TWICE) { tapped = null; finish(id); return; }
    tapped = { id, t: performance.now() }; Holo.nudge(id); if (!logOn) { Sound.arm(); buzz(8); }
    if (!logOn) hintTimer = setTimeout(() => say(L.find(state, id)?.done ? 'Twice: open it again. Right: burn.' : 'Twice: done. Hold: move. Right: burn.'), TWICE);
  }
  // A screen reader or a keyboard presses the arrow without a finger
  $('dossier').addEventListener('click', (e) => { const li = e.target.closest('.row'); if (li && !e.detail && e.target.matches('.redo')) startTalk(li.dataset.id, true); });
  $('dossier').addEventListener('keydown', (e) => { const li = e.target.closest('.row'); if (li && e.target.matches('.text') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); finish(li.dataset.id); } });
  $('dossier').addEventListener('contextmenu', (e) => e.preventDefault());
  const quietLine = () => { clearTimeout(lineTimer); lineTimer = 0; print(logOn ? logLine() : standing()); };
  const letGo = () => { if (press) { clearTimeout(press.timer); if (press.swipe) { document.body.classList.remove('swiping'); Holo.swipe(press.id, 0); quietLine(); } press = null; } };
  function moveSwipe(e) {
    const x = Math.max(0, e.clientX - press.x), y = Math.abs(e.clientY - press.y), { id } = press;
    // Pulled far up or down, it is meant for one of the corners
    if (y > 64 && !L.find(state, id).done) { letGo(); startDrag(id, e); return; }
    Holo.swipe(id, x); press.speed = (press.speed || 0) * .5 + (e.clientX - press.last) / Math.max(4, e.timeStamp - press.t) * .5; press.last = e.clientX; press.t = e.timeStamp;
    const hot = x > 110; if (hot === press.hot) return;
    press.hot = hot; if (hot) buzz(25); say(hot ? 'Let go to burn it.' : 'Swipe on to burn it.', 20000);
  }
  function endSwipe() {
    const { id, hot, speed, last, x } = press, go = hot || (speed > .7 && last - x > 45);
    if (!go) { letGo(); return; }
    document.body.classList.remove('swiping'); press = null; Holo.swipe(id, 0); burn(id); // it slides back into view while it burns
  }

  // Four corners, one for each pile, with what lies in it. The bright line shows where it will go.
  $('corners').append(...L.PILES.map((pile) => { const s = make('section'), h = make('h3', '', NAMES[pile][0]); s.dataset.pile = pile; s.style.visibility = 'hidden'; h.append(make('span')); s.append(h, make('ul'), make('i')); return s; }));
  function fillCorner(s, id, home) {
    const pile = s.dataset.pile, [head, ul] = s.children, tasks = L.open(state, now(), pile).filter((t) => t.id !== id);
    head.lastChild.textContent = pile === home ? 'it is here' : NAMES[pile][1];
    ul.replaceChildren(); const room = s.clientHeight - ul.offsetTop - 12, most = Math.max(1, Math.floor(room / 19)), some = tasks.length > most ? tasks.slice(0, most - 1) : tasks;
    ul.append(...some.map((t) => make('li', '', t.text))); if (some.length < tasks.length) ul.append(make('li', 'more', `${tasks.length - some.length} more`));
    const h = Math.min(27, Math.max(19, room / Math.max(1, ul.children.length))); ul.style.setProperty('--line', `${h}px`);
    s.lines = { tasks, some: some.length, top: $('corners').getBoundingClientRect().top + s.offsetTop + ul.offsetTop, from: ul.offsetTop, h };
  }
  function startDrag(id, e) {
    const task = L.find(state, id); if (!task || task.done || talk || drag) return;
    const home = L.pileOf(task, now()), from = L.open(state, now(), home).indexOf(task);
    clearTimeout(hintTimer); tapped = null;
    for (const c of $('corners').children) fillCorner(c, id, home);
    const ghost = make('div', '', task.text); ghost.id = 'ghost'; document.body.append(ghost);
    Holo.hold(id, ghost, e.clientX, e.clientY); document.body.classList.add('dragging'); Holo.changed(); $('talk').textContent = 'Drop here to burn';
    drag = { id, ghost, home, from, over: null, at: null, x: e.clientX, y: e.clientY, far: false }; Sound.whoosh(); buzz(30); moveDrag(e);
  }
  function moveDrag(e) {
    Holo.moveTo(e.clientX, e.clientY);
    // Letting go right where you picked it up changes nothing
    if (!drag.far && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 14) return;
    drag.far = true;
    // By where they will be, so a quick throw counts before the corners have swung in
    const all = $('corners'), r = all.getBoundingClientRect(), over = e.clientY < r.bottom ? all.children[(e.clientY > r.top + r.height / 2 ? 2 : 0) + (e.clientX > r.left + r.width / 2 ? 1 : 0)] : document.elementFromPoint(e.clientX, e.clientY)?.closest('#talk') || null;
    const l = over?.lines; let at = null;
    if (l) { at = Math.min(l.some, Math.max(0, Math.round((e.clientY - l.top) / l.h))); if (at === l.some && e.clientY - l.top > (l.some + .5) * l.h) at = l.tasks.length; }
    if (over === drag.over && at === drag.at) return;
    if (over) buzz(over === drag.over ? 6 : 12);
    drag.over?.classList.remove('over'); over?.classList.add('over'); drag.over = over; drag.at = at; Holo.small(!!l);
    if (!l) { if (over) say('Let go to burn it.', 20000); else quietLine(); return; }
    const row = Math.min(at, over.children[1].children.length); over.lastChild.style.top = `${l.from + row * l.h - 1.5}px`;
    say(`${NAMES[over.dataset.pile][0]}${l.tasks.length ? at < l.tasks.length ? `, before "${l.tasks[at].text}"` : ', last' : ''}.`, 20000);
  }
  function endDrag(drop) {
    const { id, ghost, home, from, over, at } = drag, fire = drop && over === $('talk');
    drag = null; if (!fire) { Holo.drop(); ghost.remove(); } over?.classList.remove('over'); document.body.classList.remove('dragging'); $('talk').textContent = 'Hold to talk';
    if (fire) { burn(id).then(() => ghost.remove()); return; }
    clearTimeout(lineTimer); lineTimer = 0; let landed = null;
    if (drop && over && (over.dataset.pile !== home || at !== from)) {
      const before = structuredClone(state), { pile } = over.dataset;
      L.move(state, now(), id, pile, at); Sound.thump(); buzz(20); landed = id; say(pile === home ? 'New order. Understood.' : `Moved to ${NAMES[pile][0].toLowerCase()}.`);
      save(); offerUndo(before);
    }
    drawAll();
    if (landed) { $('dossier').querySelector(`[data-id="${landed}"]`)?.classList.add('land'); Holo.reveal(landed); }
  }
  document.addEventListener('pointermove', (e) => {
    if (drag) moveDrag(e);
    else if (press?.swipe) moveSwipe(e);
    else if (press) {
      const x = Math.abs(e.clientX - press.x), y = Math.abs(e.clientY - press.y), { id } = press, right = e.clientX > press.x && x > y;
      if (Math.hypot(x, y) < 9) return;
      const task = L.find(state, id);
      if (right && task && !task.secret) { clearTimeout(press.timer); Object.assign(press, { swipe: true, last: e.clientX, t: e.timeStamp }); document.body.classList.add('swiping'); moveSwipe(e); return; }
      // A finger that goes up or down scrolls. A mouse has a wheel for that, so it picks up without waiting.
      letGo(); if (e.pointerType === 'mouse' && task) startDrag(id, e);
    }
  });
  document.addEventListener('pointerup', () => {
    if (drag) endDrag(true); else if (press?.swipe) endSwipe(); else if (talk && !talk.bubble && !talk.open) stopTalk();
    else if (press) { const p = press; clearTimeout(p.timer); press = null; tap(p); }
  });
  document.addEventListener('pointercancel', () => { letGo(); if (drag) endDrag(false); else if (talk && !talk.bubble && !talk.open) stopTalk(); });

  // ---- The radio ----
  /** With an [id] that objective is said again. [open] keeps listening after the tap, until you are silent or tap again. */
  let labId = null;
  function startTalk(id, open) {
    if (talk) return;
    if (!phone || (onPc && !phone.canHear())) {
      drawAll();
      if (phone) { Sound.no(); say('No English speech on this PC. Talk to your phone.', 8000); return; }
      say('No dictation in a browser. Use the Test lab.', 6000);
      if (lab) { labId = id || null; $('said').focus(); } else openSettings('pageLab');
      return;
    }
    openMic({ id, open }); if (id) $('dossier').querySelector(`[data-id="${id}"]`)?.classList.add('again');
    Sound.key(); phone.listen(); if (open) silence(8000);
  }
  let silent;
  function silence(ms) { clearTimeout(silent); silent = setTimeout(stopTalk, ms); }
  document.addEventListener('pointerdown', (e) => { if (talk?.open && !talk.stopped) { e.preventDefault(); e.stopPropagation(); stopTalk(); } }, true);
  function openMic(how) {
    Sound.mute(true); setLog(false); talk = { ...how, stopped: false }; letGo(); buzz(25);
    document.body.classList.add('talking'); $('heard').textContent = ''; $('talk').textContent = how.id ? 'Say it again' : 'Listening';
  }
  function stopTalk() { clearTimeout(silent); if (!talk || talk.stopped) return; talk.stopped = true; $('talk').textContent = 'Decoding'; phone.hush(); }
  function closeMic() { clearTimeout(silent); talk = null; Sound.mute(false); document.body.classList.remove('talking'); $('talk').textContent = 'Hold to talk'; $('heard').textContent = ''; }
  $('talk').addEventListener('pointerdown', (e) => { if (!e.button && !drag) startTalk(); });
  $('talk').addEventListener('contextmenu', (e) => e.preventDefault());

  /** Files what was said or typed, and returns the answer. With an [id] it replaces that objective. */
  function file(said, id) {
    setLog(false);
    const found = Speech.parse(said, now()), before = structuredClone(state), fresh = [];
    let secrets = 0;
    const old = id && L.find(state, id);
    for (const x of found) {
      if (x.secret) { if (!state.pool.includes(x.secret)) L.setPool(state, now(), [...state.pool, x.secret]); secrets++; }
      else if (old && !fresh.length) { L.change(state, now(), old.id, { ...(x.text && { text: x.text }), ...(x.due && { due: x.due }) }); fresh.push(old.id); }
      else if (x.text) fresh.push(L.add(state, now(), x.text, x.due).id);
    }
    if (!fresh.length && !secrets) { Sound.no(); say('Nothing heard. Say again.'); drawAll(); return ''; }
    save(); drawAll(fresh); offerUndo(before);
    if (fresh.length) { Sound.type(fresh.length); buzz(30); }
    say(fresh.length ? (old ? 'Corrected.' : fresh.length === 1 ? 'Copy that.' : `Copy. ${fresh.length} objectives.`) : 'Added to the secret pool.');
    return fresh.length ? fresh.map((x) => L.find(state, x)).map((t) => `${t.text}, ${NAMES[L.pileOf(t, now())][0].toLowerCase()}`).join('. ') + '.' : 'Added to the secret pool.';
  }

  // ---- What Android calls ----
  window.TaskTuxedo = {
    /** The bubble is held: the microphone is open already. */
    talking() { if ($('settings').open) $('settings').close(); if (drag) endDrag(false); openMic({ bubble: true }); },
    heard(text, final) {
      if (!talk) return;
      if (!final) { if (talk.open && !talk.stopped && text !== $('heard').textContent) silence(1800); $('heard').textContent = text; return; }
      const { id } = talk; closeMic(); Sound.over(); file(text, id);
    },
    failed(why) { closeMic(); Sound.no(); say(why, 9000); drawAll(); },
    drawPhone,
    /** How much of the page lies behind Android's navigation bar, in CSS pixels. */
    bar(px) { document.documentElement.style.setProperty('--bar', `${px}px`); Holo.changed(); },
    settings: () => openSettings(),
    back() { if (game.close()) return true; const d = ['pair', 'settings'].map($).find((x) => x.open); if (d) d.close(); return !!d; },
  };

  // ---- Settings ----
  const tabs = [...document.querySelectorAll('#settings [role=tab]')];
  function turnTo(tab) { for (const t of tabs) { t.setAttribute('aria-selected', t === tab); t.tabIndex = t === tab ? 0 : -1; $(t.getAttribute('aria-controls')).classList.toggle('on', t === tab); } }
  for (const t of tabs) {
    t.onclick = () => turnTo(t);
    t.onkeydown = (e) => {
      const step = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key];
      if (!step) return;
      e.preventDefault(); const next = tabs[(tabs.indexOf(t) + step + tabs.length) % tabs.length]; turnTo(next); next.focus();
    };
  }
  let was = null, pool = [], reseal = false;
  function drawPool() {
    $('pool').replaceChildren(...pool.map((x) => {
      const li = make('li'), field = make('textarea'), gone = button('×', 'x', () => { pool.splice(pool.indexOf(x), 1); li.remove(); });
      field.value = x.text; field.rows = 1; field.maxLength = 140; field.placeholder = 'New Secret Objective'; field.setAttribute('aria-label', 'Secret Objective');
      field.oninput = () => { x.text = field.value; };
      field.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); field.blur(); } };
      gone.title = 'Remove'; gone.setAttribute('aria-label', 'Remove this Secret Objective');
      li.append(field, gone); return li;
    }));
  }
  // ---- The objectives, open and finished, to edit ----
  let filed = [];
  const draft = (t) => { const text = t.text, pile = t.done ? 'done' : L.pileOf(t, now()); return { id: t.id, text, pile, was: { text, pile }, at: t.done }; };
  function drawFiled() {
    const groups = [['Open', filed.filter((x) => !x.at)], ['Done', filed.filter((x) => x.at)]].filter(([, list]) => list.length);
    $('filed').hidden = !groups.length;
    $('filed').replaceChildren(...groups.flatMap(([name, list]) => {
      const h = make('h3', '', name), ul = make('ul'); h.append(make('span', '', String(list.length)));
      ul.append(...list.map((x) => {
        const li = make('li'), field = make('textarea'), when = make('select'), gone = button('×', 'x', () => { x.gone = true; li.remove(); });
        field.value = x.text; field.rows = 1; field.maxLength = 300; field.setAttribute('aria-label', 'Objective'); field.oninput = () => { x.text = field.value; };
        field.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); field.blur(); } };
        // A pile chosen for a finished one opens it again
        for (const pile of [...(x.at ? ['done'] : []), ...L.PILES]) { const o = make('option', '', pile === 'done' ? 'Done' : NAMES[pile][0]); o.value = pile; when.append(o); }
        when.value = x.pile; when.setAttribute('aria-label', 'When'); when.onchange = () => { x.pile = when.value; };
        if (x.at) li.title = `${dayName(L.dayKey(x.at))}, ${L.clock(x.at)}`;
        gone.title = 'Remove'; gone.setAttribute('aria-label', 'Remove this objective');
        li.append(field, when, gone); return li;
      }));
      return [h, ul];
    }));
  }
  /** Only what was edited here is written, so a change from the other device meanwhile stays. */
  function keepFiled() {
    const before = structuredClone(state);
    for (const x of filed) {
      if (!L.find(state, x.id)) continue;
      if (x.gone) { L.scrub(state, now(), x.id); continue; }
      const text = x.text.replace(/\s+/g, ' ').trim(), next = {};
      if (text && text !== x.was.text) next.text = text;
      if (x.pile !== x.was.pile) Object.assign(next, { done: 0, due: L.dueFor(x.pile, now()) });
      if (Object.keys(next).length) L.change(state, now(), x.id, next);
    }
    filed = []; if (L.same(before.tasks, state.tasks)) return;
    flying = 0; save(); drawAll(); offerUndo(before);
  }
  // Switches only count once they are saved. `was` is what they said when the window opened.
  const read = () => ({
    bubble: $('bubble').checked, nags: $('nags').checked, startup: $('startup').checked, big: $('big').checked,
    place: JSON.stringify({ corner: $('corner').value, x: Math.round($('padX').value) || 0, y: Math.round($('padY').value) || 0 }),
  });
  const freePlace = () => { $('padX').disabled = $('padY').disabled = $('corner').value === 'Free'; };
  $('corner').onchange = freePlace;
  const tidyPool = () => [...new Set(pool.map((x) => x.text.replace(/\s+/g, ' ').trim()).filter(Boolean))];
  let poolWas = [];
  function openSettings(page) {
    if ($('settings').open) return;
    $('sound').checked = Sound.isOn(); $('music').checked = Sound.hasMusic();
    if (phone) $('bubble').checked = phone.bubble();
    if (onPc) {
      const { corner, x, y } = phone.place();
      $('corner').value = corner; $('padX').value = x; $('padY').value = y; freePlace();
      $('relay').value = phone.relay(); $('relayRow').hidden = false; $('relayField').hidden = true;
      $('startup').checked = phone.startup(); $('big').checked = phone.big();
    } else if (phone) $('nags').checked = phone.nags();
    $('typed').value = ''; $('typedNote').textContent = TYPED; reseal = false;
    filed = [...L.open(state, now()), ...L.log(state).flatMap((x) => x.tasks).filter((t) => !t.secret)].map(draft); drawFiled(); $('filed').scrollTop = 0;
    was = read(); pool = state.pool.map((text) => ({ text })); drawPool(); poolWas = tidyPool();
    $('labToggle').textContent = lab ? 'Leave' : 'Open';
    turnTo(tabs.find((t) => t.getAttribute('aria-controls') === page) || tabs[0]);
    $('quotes').scrollTop = 0;
    openPane($('settings'));
  }
  function keepSettings() {
    const next = read(), old = was, changed = (name) => next[name] !== old[name];
    was = next;
    Sound.setMusic($('music').checked); Sound.setOn($('sound').checked);
    try { localStorage.setItem(KEY + '.quiet', $('sound').checked ? '0' : '1'); localStorage.setItem(KEY + '.nomusic', $('music').checked ? '0' : '1'); } catch { /* storage is off */ }
    keepFiled();
    // Only an edit made here counts, so one that came from the other device meanwhile stays
    if (!L.same(tidyPool(), poolWas)) { poolWas = tidyPool(); L.setPool(state, now(), poolWas); save(); drawAll(); }
    if (reseal && state.secret) openAgain(() => L.reroll(state, now())); reseal = false;
    if (changed('bubble')) phone.setBubble(next.bubble);
    if (changed('nags')) phone.setNags(next.nags);
    if (changed('startup')) phone.setStartup(next.startup);
    if (changed('place')) phone.setPlace(JSON.parse(next.place));
    if (changed('big')) phone.setBig(next.big);
    if (onPc) {
      // "https://relay.name.workers.dev/" becomes "relay.name.workers.dev". Empty means the one LaunchWick uses.
      const host = $('relay').value.trim().toLowerCase().replace(/^(https?|wss?):\/\//, '').split('/')[0];
      if (host !== phone.relay() && /^([a-z0-9.-]+(:\d+)?)?$/.test(host)) phone.setRelay(host);
    }
  }
  $('gear').onclick = () => openSettings();
  const TYPED = 'Works like talking: "call the dentist this week, next, buy milk today".';
  function typeIt() {
    const text = $('typed').value.trim(), before = state.pool, had = new Set(state.tasks.map((t) => t.id));
    if (text) { $('typedNote').textContent = file(text) || 'Nothing to add there.'; $('typed').value = ''; }
    const added = state.tasks.filter((t) => !had.has(t.id)); if (added.length) { filed.unshift(...added.map(draft)); drawFiled(); $('filed').scrollTop = 0; }
    // A new Secret Objective also joins the list that is open for editing
    const more = state.pool.filter((x) => !before.includes(x)); if (more.length) { pool.push(...more.map((x) => ({ text: x }))); poolWas.push(...more); drawPool(); }
    $('typed').focus();
  }
  $('typeIt').onclick = typeIt; $('typed').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); typeIt(); } };
  $('addSecret').onclick = () => { pool.unshift({ text: '' }); drawPool(); $('pool').querySelector('textarea').focus(); };
  // A reset also brings a new sealed envelope for today
  $('resetPool').onclick = () => { reseal = true; pool = L.POOL.map((text) => ({ text })); drawPool(); };
  $('settings').querySelector('form').onsubmit = keepSettings;
  for (const d of document.querySelectorAll('dialog')) for (const b of d.querySelectorAll('.shut, .cancel')) b.onclick = () => d.close();
  // The Windows app shows a pane as a real window. The element moves there and back, so everything tied to it keeps working.
  function openPane(d) {
    const open = ['settings', 'pair'].map($).find((x) => x.open);
    if (open) open.close();
    const win = onPc ? window.open('', '_blank') : null;
    if (!win) { d.showModal(); return; }
    away = win;
    win.document.head.innerHTML = `<base href="${location.origin}/"><link rel="stylesheet" href="style.css">`;
    win.document.body.className = 'window';
    win.document.body.append(d);
    d.show(); d.focus();
    // As tall as what is in it
    const fit = () => {
      if (!d.open || !win.document.querySelector('link').sheet) return;
      const body = d.querySelector('.body'), at = body.scrollTop;
      d.style.height = 'auto'; const tall = d.offsetHeight; d.style.height = ''; body.scrollTop = at;
      phone.fitPane({ settings: 680, pair: 328 }[d.id], tall);
    };
    win.document.querySelector('link').onload = fit;
    win.addEventListener('resize', fit);
    const grown = new win.MutationObserver(fit);
    grown.observe(d, { childList: true, subtree: true });
    win.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); d.close(); } });
    const back = () => { grown.disconnect(); document.body.append(d); if (away === win) away = null; win.close(); };
    d.addEventListener('close', back, { once: true });
    win.addEventListener('pagehide', () => { if (d.open) d.close(); });
  }
  // As in HabitHell, a click outside keeps the changes
  $('settings').addEventListener('pointerdown', (e) => {
    const d = $('settings'), r = d.getBoundingClientRect();
    if (e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) { e.preventDefault(); keepSettings(); d.close(); }
  });

  // ---- Test lab ----
  function setLab(on) {
    if (on === lab) return;
    setLog(false);
    if (on) { save(); lab = true; } else { lab = false; offset = 0; state = load(); }
    noUndo(); $('lab').hidden = !lab; $('talk').hidden = lab; Holo.changed(); drawAll();
  }
  $('labToggle').onclick = () => { keepSettings(); $('settings').close(); setLab(!lab); };
  $('labLeave').onclick = () => setLab(false);
  $('labHour').onclick = () => { offset += L.HOUR; drawAll(); };
  $('labDay').onclick = () => { offset += L.endOfDay(now()) + 1 + 9 * L.HOUR - now(); drawAll(); };
  $('lab').querySelector('form').onsubmit = (e) => { e.preventDefault(); const text = $('said').value, id = labId; labId = null; $('said').value = ''; file(text, id); };

  // ---- The phone and the PC ----
  let sure = 0;
  function drawPhone() {
    $('bubbleRow').children[0].textContent = onPc ? 'Tab on the screen' : 'Bubble';
    if (onPc) document.body.classList.toggle('barred', !phone.big());
    else if ($('settings').open && was) { $('bubble').checked = was.bubble = phone.bubble(); $('nags').checked = was.nags = phone.nags(); }
    clearTimeout(sure); sure = 0;
    const link = phone.link() && JSON.parse(phone.link()), on = onPc ? linkOn : JSON.parse(phone.status()).on;
    $('link').textContent = link ? 'Unpair' : 'Pair with PC';
    // On the PC the same rows as LaunchWick's phone page: a new phone, the paired one, the relay
    $('pairRow').hidden = $('relayCard').hidden = !onPc;
    $('linkRow').hidden = onPc && !link;
    $('linkTab').querySelector('span').textContent = onPc ? 'Phone app' : 'PC';
    $('pageLink').setAttribute('aria-label', onPc ? 'Phone app' : 'PC');
    $('linkInfo').textContent = !link ? 'Keeps the same objectives on both.' : (link.name || (onPc ? 'Phone' : 'This PC')) + (on ? ', connected' : '');
  }
  function joinPhone() {
    if (sync) sync.stop();
    sync = null; linkOn = false;
    const link = phone.link();
    if (link) {
      sync = Sync.start({
        link: JSON.parse(link), role: 'pc', name: phone.name(), get: () => (lab ? load() : state), put: absorb,
        status(on) { linkOn = on; drawPhone(); },
        dropped() { phone.setLink(''); joinPhone(); },
        named(name) { const old = phone.link() && JSON.parse(phone.link()); if (old && old.name !== name) phone.setLink(JSON.stringify({ ...old, name })); },
      });
    }
    drawPhone();
  }
  function showCode() {
    const host = phone.relay();
    openPane($('pair'));
    $('code').hidden = !host;
    if (!host) { $('pairHelp').textContent = 'There is no relay yet. Pair your phone with LaunchWick once, or enter an address under Relay.'; return; }
    $('pairHelp').textContent = 'On your phone, open the settings of TaskTuxedo, tap Pair with PC and point it here.';
    const offer = Sync.offer(host, (link) => {
      // A new phone takes the place of the old one
      if (sync) { const old = sync; sync = null; old.forget(); }
      phone.setLink(JSON.stringify(link)); $('pair').close(); joinPhone(); say('Field phone connected.');
    });
    Qr.draw($('code'), offer.code);
    $('pair').addEventListener('close', offer.stop, { once: true });
  }
  if (phone) {
    for (const id of ['bubbleRow', 'linkTab', ...(onPc ? ['startupRow', 'place'] : ['nagsRow'])]) $(id).hidden = false;
    $('link').onclick = () => {
      if (!phone.link()) { keepSettings(); $('settings').close(); phone.scan(); return; }
      // Android asks in a window of its own. On the PC the second press within four seconds does it.
      if (!onPc) { phone.forget(); return; }
      if (!sure) { $('link').textContent = 'Press again'; $('linkInfo').textContent = 'Both keep what they have.'; sure = setTimeout(drawPhone, 4000); return; }
      if (sync) { const old = sync; sync = null; old.forget(); }
      phone.setLink(''); joinPhone();
    };
    if (onPc) {
      $('pairNew').onclick = () => { keepSettings(); showCode(); };
      $('relayChange').onclick = () => { $('relayRow').hidden = true; $('relayField').hidden = false; $('relay').focus(); };
      addEventListener('keydown', (e) => { if (e.key === 'Escape' && !window.TaskTuxedo.back()) phone.hide(); });
    }
  }

  // ---- The Agent ----
  const game = Play.open({
    hero: Hero, name: 'TaskTuxedo', place: $('heroSpot'), get: () => state, save, now, lab: () => lab, changed() { if (!flying) drawScore(purse(), 0); },
    sound: { key: () => Sound.thump(), buy: () => Sound.cash(), win: () => Sound.rise(), no: () => Sound.no() },
  });

  // ---- Start ----
  try { L.adopt(localStorage); } catch { /* storage is off */ }
  state = load();
  let quiet = false, still = false;
  try { quiet = localStorage.getItem(KEY + '.quiet') === '1'; still = localStorage.getItem(KEY + '.nomusic') === '1'; } catch { /* storage is off */ }
  Sound.setMusic(!still); Sound.setOn(!quiet); addEventListener('pointerdown', () => Sound.start(), { once: true });
  drawAll(); save(); tick();
  if (onPc) joinPhone(); else if (phone) drawPhone();
  // The app, the bubble's sheet and the sync page share one storage
  addEventListener('storage', (e) => { if (e.key === KEY && e.newValue) absorb(load()); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (onPc && talk) stopTalk(); return; }
    if (sync) sync.hurry();
    if (!lab) { absorb(load()); paint(); }
  });
  // Behind the folded tab it runs on, so a new day starts there too
  setInterval(() => { if (!hands() && (onPc || !document.hidden)) drawAll(); }, 15000);
  if (phone) phone.ready();
})();
