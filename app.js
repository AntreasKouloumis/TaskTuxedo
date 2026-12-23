// The screen: the radio, the dossier, the Secret Objective and the settings.
(function () {
  const L = Logic, KEY = 'sleeperstate';
  // In the Windows app an open pane lives in a window of its own, see openPane
  let away = null;
  const $ = (id) => document.getElementById(id) || (away && away.document.getElementById(id));
  // The Android and Windows apps put this object in the page. A browser does not have it.
  const phone = window.SleeperStateApp, onPc = !!phone && phone.kind() === 'pc';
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
    if (open.length) return 'You know what to do.';
    return secret ? 'One order left. The secret one.' : 'Go dark. Nothing to report.';
  }
  const print = (text) => { $('line').textContent = text; Holo.changed(); };
  function say(text, ms = 3500) { print(text); clearTimeout(lineTimer); lineTimer = setTimeout(() => { lineTimer = 0; print(logOn ? logLine() : standing()); }, ms); }
  function logLine() { const n = state.tasks.filter((t) => !t.gone && t.done).length, today = state.tasks.filter((t) => !t.gone && t.done && L.dayKey(t.done) === L.dayKey(now())).length; return n ? `${n} finished. ${today} today.` : 'Nothing finished yet.'; }

  // ---- Drawing ----
  function row(task, fresh) {
    const li = make('li', 'row'), time = make('time', '', task.done ? L.clock(task.done) : L.left(task.due, now()));
    li.dataset.id = task.id;
    if (task.done) { li.classList.add('done'); li.append(make('span')); }
    else { const grip = make('button', 'grip'); grip.type = 'button'; grip.setAttribute('aria-label', `Move ${task.text}`); li.append(grip); }
    if (L.late(task, now())) { li.classList.add('late'); time.textContent = 'Compromised'; }
    const text = make('span', 'text', task.text);
    text.tabIndex = 0; text.setAttribute('role', 'checkbox'); text.setAttribute('aria-checked', !!task.done);
    li.append(text, time);
    if (!task.done) { const tick = make('button', 'tick'); tick.type = 'button'; tick.tabIndex = -1; tick.title = 'Done'; tick.setAttribute('aria-label', `Finish ${task.text}`); li.append(tick); }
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
    const s = make('section', 'pile'), h = make('h2', '', dayName(day)), ul = make('ul'); h.append(make('span', '', `${tasks.length} done`));
    ul.append(...tasks.map((t) => {
      const li = row(t, []), text = li.querySelector('.text'); li.classList.add('logged'); text.removeAttribute('role'); text.removeAttribute('aria-checked');
      if (t.secret) li.classList.add('hidden-one');
      if (t.done > t.due) li.querySelector('time').textContent += ', late';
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
    if (state.secret && state.secret.day < L.dayKey(now()) && !hands()) drawAll(); else Holo.clock(L.endOfDay(now()) + 1 - now());
  }
  function drawAll(fresh = []) {
    if (L.wake(state, now())) save();
    const open = L.open(state, now()), left = L.endOfDay(now()) + 1 - now(), hours = Math.floor(left / L.HOUR);
    $('count').textContent = open.length; $('left').textContent = `${hours} hours ${Math.floor((left - hours * L.HOUR) / 60000)} minutes`;
    Holo.numbers(open.length, open.some((t) => L.late(t, now())), left);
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
  const secretKey = (x) => JSON.stringify([x.day, x.text, x.read, x.done, x.swapped, state.pool.length > 1]);
  function orders(x) {
    const text = make('p', 'order', x.text), acts = make('div', 'acts');
    if (x.done) acts.append(button('Undo', '', () => { L.endSecret(state, now(), false); save(); drawAll(); Holo.twirl(-1); }));
    else {
      acts.append(button('Done', 'go', doneSecret));
      if (!x.swapped && state.pool.length > 1) acts.append(button('New orders', '', swapSecret));
    }
    const head = make('h2', '', x.done ? 'Secret Objective complete' : 'Secret Objective'); if (!x.done) head.append(make('span', 'burns', burns()));
    return { parts: [head, text, acts], text };
  }
  function drawSecret() {
    const x = state.secret, box = $('secret');
    if (Holo.busy()) return;
    box.hidden = !x || !x.text;
    if (box.hidden) { shown = ''; return; }
    if (shown === secretKey(x)) { const left = box.querySelector('.burns'); if (left) left.textContent = burns(); return; }
    shown = secretKey(x); box.className = x.done ? 'done' : x.read ? '' : 'sealed';
    if (x.read) { Holo.card(orders(x).parts, x.done); return; }
    Holo.sealed(make('span', 'burns', burns()));
    const b = box.firstChild; b.tabIndex = 0; b.setAttribute('role', 'button'); b.setAttribute('aria-label', 'Open the Secret Objective');
    b.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openSecret(); } };
  }
  async function openSecret() {
    if (!state.secret || state.secret.read || Holo.busy()) return;
    L.setSecret(state, now(), { read: true }); save();
    const { parts, text } = orders(state.secret), key = secretKey(state.secret);
    await Holo.open(parts, text, state.secret.text, buzz);
    if (!Stage.calm.matches) { shown = key; $('secret').className = ''; }
    drawAll();
  }
  function doneSecret() { L.endSecret(state, now(), true); save(); drawAll(); Holo.twirl(2); Holo.flare(); stamp('Objective complete'); }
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
  function offerUndo(before) {
    undo = L.undoOf(before, state); $('undo').hidden = false;
    clearTimeout(undoTimer); undoTimer = setTimeout(() => { $('undo').hidden = true; Holo.changed(); }, 6000);
  }
  $('undo').onclick = () => { L.undo(state, now(), undo); $('undo').hidden = true; save(); drawAll(); };
  function finish(id) {
    const task = L.find(state, id), li = $('dossier').querySelector(`[data-id="${id}"]`);
    if (!task || logOn) return;
    if (task.done) { L.toggle(state, now(), id); save(); drawAll(); return; }
    const before = structuredClone(state);
    L.toggle(state, now(), id); save();
    li.classList.add('cut'); Sound.cut(); buzz(35);
    // The bar slams down and the slab jumps
    const r = li.querySelector('.text').getBoundingClientRect();
    setTimeout(() => { const y = r.top + r.height / 2; Fx.chips(r.right, y, 16, '#5b2fb0'); Fx.sparks(r.right, y, 14, .55); Fx.chips(r.left + r.width / 2, y, 10, '#2a1650', .7); Fx.shake(.3); }, 110);
    setTimeout(() => {
      paint();
      if (!L.open(state, now()).length) stamp('All clear');
    }, 340);
    offerUndo(before);
  }

  /** Gone for good, unless Undo brings it back. */
  function burn(id) {
    const before = structuredClone(state);
    burning++; L.scrub(state, now(), id); save(); Sound.burn(); buzz([30, 40, 20, 40, 20, 40, 60]); Fx.shake(.25);
    say('Burned. It never existed.'); offerUndo(before);
    return Holo.burn(id).then(() => { burning--; paint(); });
  }

  // A tap finishes, holding says it again, the dots or a pull to the right move it, a swipe to the left burns it
  let press = null;
  $('dossier').addEventListener('pointerdown', (e) => {
    const li = e.target.closest('.row');
    if (!li || e.button || talk || drag || !L.find(state, li.dataset.id)) return;
    const id = li.dataset.id;
    if (e.target.closest('.grip')) { e.preventDefault(); startDrag(id, e); return; }
    press = { id, x: e.clientX, y: e.clientY };
    if (!li.classList.contains('done') && !e.target.closest('.tick')) press.timer = setTimeout(() => { press = null; li.classList.add('again'); startTalk(id); }, 450);
  });
  $('dossier').addEventListener('click', (e) => {
    const li = e.target.closest('.row');
    if (!li || !press || e.target.closest('.grip')) return;
    clearTimeout(press.timer); press = null; finish(li.dataset.id);
  });
  $('dossier').addEventListener('keydown', (e) => { const li = e.target.closest('.row'); if (li && e.target.matches('.text') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); finish(li.dataset.id); } });
  $('dossier').addEventListener('contextmenu', (e) => e.preventDefault());
  const letGo = () => { if (press) { clearTimeout(press.timer); if (press.swipe) { document.body.classList.remove('swiping'); Holo.swipe(press.id, 0); clearTimeout(lineTimer); lineTimer = 0; print(logOn ? logLine() : standing()); } press = null; } };
  function moveSwipe(e) {
    const x = Math.min(0, e.clientX - press.x), y = Math.abs(e.clientY - press.y), { id } = press;
    // Pulled far up or down, it is meant for one of the corners
    if (y > 64 && !L.find(state, id).done) { letGo(); startDrag(id, e); return; }
    Holo.swipe(id, x); press.speed = (press.speed || 0) * .5 + (e.clientX - press.last) / Math.max(4, e.timeStamp - press.t) * .5; press.last = e.clientX; press.t = e.timeStamp;
    const hot = x < -110; if (hot === press.hot) return;
    press.hot = hot; if (hot) buzz(25); say(hot ? 'Let go to burn it.' : 'Swipe on to burn it.', 20000);
  }
  function endSwipe() {
    const { id, hot, speed, last, x } = press, go = hot || (speed < -.7 && last - x < -45);
    if (!go) { letGo(); return; }
    document.body.classList.remove('swiping'); press = null; Holo.swipe(id, 0); burn(id); // it slides back into view while it burns
  }

  // Four corners, one for each pile
  $('corners').append(...L.PILES.map((pile) => { const s = make('section'); s.dataset.pile = pile; s.style.visibility = 'hidden'; s.append(make('b', '', NAMES[pile][0]), make('span', '', NAMES[pile][1]), make('i')); return s; }));
  function startDrag(id, e) {
    const home = L.pileOf(L.find(state, id), now());
    for (const c of $('corners').children) c.lastChild.textContent = c.dataset.pile === home ? 'It is here now' : `${L.open(state, now(), c.dataset.pile).length} open`;
    const ghost = make('div', '', L.find(state, id).text); ghost.id = 'ghost'; document.body.append(ghost);
    Holo.hold(id, ghost, e.clientX, e.clientY); document.body.classList.add('dragging'); Holo.changed(); $('talk').textContent = 'Drop here to burn';
    drag = { id, ghost, home, over: null, x: e.clientX, y: e.clientY, far: false }; Sound.whoosh(); buzz(20); moveDrag(e);
  }
  function moveDrag(e) {
    Holo.moveTo(e.clientX, e.clientY);
    // Letting go right where you picked it up changes nothing
    if (!drag.far && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 30) return;
    drag.far = true;
    // By where they will be, so a quick throw counts before the corners have swung in
    const all = $('corners'), r = all.getBoundingClientRect(), over = e.clientY < r.bottom ? all.children[(e.clientY > r.top + r.height / 2 ? 2 : 0) + (e.clientX > r.left + r.width / 2 ? 1 : 0)] : document.elementFromPoint(e.clientX, e.clientY)?.closest('#talk') || null;
    if (over === drag.over) return;
    if (over) buzz(10);
    drag.over?.classList.remove('over'); over?.classList.add('over'); drag.over = over;
  }
  function endDrag(drop) {
    const { id, ghost, home, over } = drag, fire = drop && over === $('talk');
    drag = null; if (!fire) { Holo.drop(); ghost.remove(); } over?.classList.remove('over'); document.body.classList.remove('dragging'); $('talk').textContent = 'Hold to talk';
    if (fire) { burn(id).then(() => ghost.remove()); return; }
    let landed = null;
    if (drop && over && over.dataset.pile !== home) {
      const before = structuredClone(state);
      L.move(state, now(), id, over.dataset.pile); Sound.thump(); buzz(20); landed = id; say(`Moved to ${NAMES[over.dataset.pile][0].toLowerCase()}.`);
      save(); offerUndo(before);
    }
    drawAll();
    if (landed) { $('dossier').querySelector(`[data-id="${landed}"]`)?.classList.add('land'); Holo.reveal(landed); }
  }
  document.addEventListener('pointermove', (e) => {
    if (drag) moveDrag(e);
    else if (press?.swipe) moveSwipe(e);
    else if (press) {
      const x = Math.abs(e.clientX - press.x), y = Math.abs(e.clientY - press.y), id = press.id;
      if (Math.hypot(x, y) < 9) return;
      const task = L.find(state, id), left = e.clientX < press.x && x > y;
      if (left && task && !task.secret) { clearTimeout(press.timer); Object.assign(press, { swipe: true, last: e.clientX, t: e.timeStamp }); document.body.classList.add('swiping'); moveSwipe(e); return; }
      // Pulled to the right it comes along. Up and down scrolls, except with a mouse, which has a wheel.
      letGo(); if ((e.pointerType === 'mouse' || x > y) && task && !task.done) startDrag(id, e);
    }
  });
  document.addEventListener('pointerup', () => { if (drag) endDrag(true); else if (press?.swipe) endSwipe(); else if (talk && !talk.bubble) stopTalk(); else if (press) clearTimeout(press.timer); });
  document.addEventListener('pointercancel', () => { letGo(); if (drag) endDrag(false); else if (talk && !talk.bubble) stopTalk(); });

  // ---- The radio ----
  function startTalk(id) {
    if (talk) return;
    if (!phone || (onPc && !phone.canHear())) {
      drawAll();
      if (phone) { Sound.no(); say('No English speech on this PC. Talk to your phone.', 8000); return; }
      say('No dictation in a browser. Use the Test lab.', 6000);
      if (lab) $('said').focus(); else openSettings('pageLab');
      return;
    }
    openMic({ id }); Sound.key(); phone.listen();
  }
  function openMic(how) {
    setLog(false); talk = { ...how, stopped: false }; letGo(); buzz(25);
    document.body.classList.add('talking'); $('heard').textContent = ''; $('talk').textContent = how.id ? 'Say it again' : 'Listening';
  }
  function stopTalk() { if (!talk || talk.stopped) return; talk.stopped = true; $('talk').textContent = 'Decoding'; phone.hush(); }
  function closeMic() { talk = null; document.body.classList.remove('talking'); $('talk').textContent = 'Hold to talk'; $('heard').textContent = ''; }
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
  window.SleeperState = {
    /** The bubble is held: the microphone is open already. */
    talking() { if ($('settings').open) $('settings').close(); if (drag) endDrag(false); openMic({ bubble: true }); },
    heard(text, final) {
      if (!talk) return;
      if (!final) { $('heard').textContent = text; return; }
      const { id } = talk; closeMic(); Sound.over(); file(text, id);
    },
    failed(why) { closeMic(); Sound.no(); say(why, 9000); drawAll(); },
    drawPhone,
    settings: () => openSettings(),
    back() { const d = ['pair', 'settings'].map($).find((x) => x.open); if (d) d.close(); return !!d; },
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
    $('sound').checked = Sound.isOn();
    if (phone) $('bubble').checked = phone.bubble();
    if (onPc) {
      const { corner, x, y } = phone.place();
      $('corner').value = corner; $('padX').value = x; $('padY').value = y; freePlace();
      $('relay').value = phone.relay(); $('relayRow').hidden = false; $('relayField').hidden = true;
      $('startup').checked = phone.startup(); $('big').checked = phone.big();
    } else if (phone) $('nags').checked = phone.nags();
    $('typed').value = ''; $('typedNote').textContent = TYPED; reseal = false;
    was = read(); pool = state.pool.map((text) => ({ text })); drawPool(); poolWas = tidyPool();
    $('labToggle').textContent = lab ? 'Leave' : 'Open';
    turnTo(tabs.find((t) => t.getAttribute('aria-controls') === page) || tabs[0]);
    $('quotes').scrollTop = 0;
    openPane($('settings'));
  }
  function keepSettings() {
    const next = read(), old = was, changed = (name) => next[name] !== old[name];
    was = next;
    Sound.setOn($('sound').checked);
    try { localStorage.setItem(KEY + '.quiet', $('sound').checked ? '0' : '1'); } catch { /* storage is off */ }
    // Only an edit made here counts, so one that came from the other device meanwhile stays
    if (!L.same(tidyPool(), poolWas)) { poolWas = tidyPool(); L.setPool(state, now(), poolWas); save(); drawAll(); }
    if (reseal && state.secret) { L.endSecret(state, now(), false); save(); drawAll(); } reseal = false;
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
    const text = $('typed').value.trim(), before = state.pool;
    if (text) { $('typedNote').textContent = file(text) || 'Nothing to add there.'; $('typed').value = ''; }
    // A new Secret Objective also joins the list that is open for editing
    const more = state.pool.filter((x) => !before.includes(x)); if (more.length) { pool.push(...more.map((x) => ({ text: x }))); poolWas.push(...more); drawPool(); }
    $('typed').focus();
  }
  $('typeIt').onclick = typeIt; $('typed').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); typeIt(); } };
  $('addSecret').onclick = () => { pool.unshift({ text: '' }); drawPool(); $('pool').querySelector('textarea').focus(); };
  // A reset also seals the envelope of today, so it can be opened again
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
    $('undo').hidden = true; $('lab').hidden = !lab; $('talk').hidden = lab; Holo.changed(); drawAll();
  }
  $('labToggle').onclick = () => { keepSettings(); $('settings').close(); setLab(!lab); };
  $('labLeave').onclick = () => setLab(false);
  $('labHour').onclick = () => { offset += L.HOUR; drawAll(); };
  $('labDay').onclick = () => { offset += L.endOfDay(now()) + 1 + 9 * L.HOUR - now(); drawAll(); };
  $('lab').querySelector('form').onsubmit = (e) => { e.preventDefault(); const text = $('said').value; $('said').value = ''; file(text); };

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
    $('pairHelp').textContent = 'On your phone, open the settings of SleeperState, tap Pair with PC and point it here.';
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
      addEventListener('keydown', (e) => { if (e.key === 'Escape' && !window.SleeperState.back()) phone.hide(); });
    }
  }

  // ---- Start ----
  state = load();
  let quiet = false;
  try { quiet = localStorage.getItem(KEY + '.quiet') === '1'; } catch { /* storage is off */ }
  Sound.setOn(!quiet);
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
