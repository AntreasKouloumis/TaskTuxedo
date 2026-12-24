// Everything you see is an object in one 3D scene. The page lays things out and holds the words,
// and every frame each piece of text gets the same matrix as the object it sits on.
(function (root) {
  const { EYE, mul, move, grow, rotX, rotY, rotZ, all, round, rect, cut, disc, cog, solid, tube, gem, join } = G3;
  const $ = (id) => document.getElementById(id), calm = Stage.calm, app = $('app'), box = $('secret'), list = $('dossier');
  const make = (tag, name, ...inside) => { const e = document.createElement(tag); if (name) e.className = name; e.append(...inside); return e; };
  const clamp = (v, a = -1, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

  const G = G3.open($('scene'), Fx.hat), sky = G3.sky($('sky'), Stage.calm);
  if (!G) document.body.classList.add('flat');

  // ---- Where you look from: the mouse, a finger, or how the phone is held ----
  const target = { x: 0, y: 0 }, look = { x: 0, y: 0 }, mouse = { x: -1e4, y: -1e4 }, AWAKE = 12000;
  let seen = performance.now(), level = null;
  const stir = () => { seen = performance.now(); Stage.wake(); };
  function see(e) { mouse.x = e.clientX; mouse.y = e.clientY; target.x = clamp(e.clientX / innerWidth * 2 - 1); target.y = clamp(1 - e.clientY / innerHeight * 2); stir(); }
  addEventListener('pointermove', see, { passive: true }); addEventListener('pointerdown', see, { passive: true });
  const leave = () => { mouse.x = mouse.y = -1e4; };
  document.documentElement.addEventListener('pointerleave', leave); addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') leave(); });
  function held(e) {
    if (e.gamma == null) return;
    // However the phone is held becomes level after a moment
    if (!level) level = { x: e.gamma, y: e.beta };
    const x = e.gamma - level.x, y = e.beta - level.y;
    level.x += x * .02; level.y += y * .02;
    // A hand is never quite still. Below this, the page may sleep.
    if (Math.abs(x) > 90 || Math.hypot(x / 22 - target.x, y / 22 + target.y) < .07) return;
    target.x = clamp(x / 22); target.y = clamp(-y / 22); stir();
  }
  function feel() { removeEventListener('deviceorientation', held); level = null; if (!document.hidden && !calm.matches && matchMedia('(pointer: coarse)').matches) addEventListener('deviceorientation', held); if (!document.hidden) stir(); }
  document.addEventListener('visibilitychange', feel);

  // ---- Movement ----
  let moving = false;
  /** Pulls o[key] to a value like a spring. Remembers its speed next to it. */
  function spring(o, key, to, dt, stiff = 260, damp = 20) {
    if (calm.matches) { o[key] = to; return; }
    // In short steps, because a stiff spring flies apart when a slow phone leaves long ones
    const v = 'v' + key, n = Math.ceil(dt / .017) || 1, d = dt / n; o[v] = o[v] || 0;
    for (let i = 0; i < n; i++) { o[v] += ((to - o[key]) * stiff - o[v] * damp) * d; o[key] += o[v] * d; }
    if (Math.abs(o[v]) < .02 && Math.abs(to - o[key]) < .002) { o[key] = to; o[v] = 0; } else moving = true;
  }
  const EASE = { out: (k) => 1 - (1 - k) ** 3, in: (k) => k ** 3, both: (k) => (k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2), over: (k) => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2, line: (k) => k };
  let hurry = 1, tweens = [];
  /** Moves values of an object over time. */
  function go(o, to, ms, ease = 'out') { return new Promise((done) => { tweens.push({ o, to, from: Object.fromEntries(Object.keys(to).map((k) => [k, o[k]])), ms, k: 0, ease: EASE[ease], done }); Stage.wake(); }); }
  const BURN = 900;
  const wait = (ms) => go({ a: 0 }, { a: 1 }, ms, 'line');
  $('dim').addEventListener('pointerdown', () => { hurry = 4; });

  // ---- Text on objects ----
  const LENS = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, -1 / EYE, 0, 0, 0, 1];
  /** Puts an element, whose middle lies at x, y from the middle of the screen, onto the face of an object. */
  function stick(el, x, y, M, z = 0, show = 1) {
    show *= veil;
    const F = mul(M, move(0, 0, z)), away = F[8] * -F[12] + F[9] * -F[13] + F[10] * (EYE - F[14]) <= 0;
    const see = away || show < .02 ? 'hidden' : '';
    if (el.style.visibility !== see) el.style.visibility = see;
    if (see) return;
    el.style.transform = `matrix3d(${all(move(-x, -y), LENS, F).map((v) => +v.toFixed(6)).join()})`;
    if (el.fade !== show) { el.fade = show; el.style.opacity = show === 1 ? '' : show.toFixed(2); }
  }
  /** Where the page puts an element, without its transform. */
  function place(el) {
    let x = 0, y = 0;
    for (let e = el; e; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
    return { x: x + el.offsetWidth / 2, y: y + el.offsetHeight / 2, w: el.offsetWidth, h: el.offsetHeight };
  }
  const near = (s) => { const x = (mouse.x - s.x) / (s.w / 2), y = (mouse.y - s.y) / (s.h / 2); return Math.abs(x) <= 1 && Math.abs(y) <= 1 ? { x, y } : null; };

  // ---- Materials: colour and thickness, then roughness, shine, film and glass edge ----
  const INK = [.030, .022, .060, 1], NONE = [0, 0, 0];
  const GLASS = { base: [.105, .075, .22, .40], mat: [.05, 1.2, .55, 1] }, FOIL = { base: [.050, .032, .115, .62], mat: [.07, 1.3, .95, 0] }, METAL = { base: [.13, .12, .18, 1], mat: [.30, 1.9, .25, 0] };
  const VIOLET = [.52, .22, 1], RED = [1, .07, .12], EMBER = [1, .30, .05], blend = (a, b, k) => a.map((v, i) => mix(v, b[i], k)), tint = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
  /** Fire eats the words from the right, together with the glass under them. */
  function scorch(el, k) { if ((el.burnt || 0) === k) return; el.burnt = k; const a = clamp((k * 1.1 - .11) / .84, 0, 1) * 100; el.style.maskImage = k ? `linear-gradient(to left, transparent ${a.toFixed(1)}%, #000 ${(a + 5).toFixed(1)}%)` : ''; }
  let bodies, glass, under, lights, cam, gloom = { v: 0 }, W2 = 0, H2 = 0;
  // How visible the things are that are being drawn. The page fades while you carry an objective.
  let veil = 1; const OPEN = [-1e6, 1e6, 1, 1];
  const put = (key, shape, M, how) => { if (veil < .02) return; (how.see ? glass : bodies).push({ mesh: G.mesh(key, shape), M, z: M[14], half: [1, 1], spot: how.kind === 9 ? [how.r || 10, 0, 0, 1] : undefined, ...how, clip: veil < 1 ? [...(how.clip || OPEN).slice(0, 3), veil] : how.clip }); };
  const slab = (w, h, d, c, b = Math.min(3, d / 2)) => [`s${Math.round(w)}/${Math.round(h)}/${d}/${c}/${b}`, () => solid(round(rect(w, h), c, 7), d, b, 3)];
  const block = (w, h, d, c, b) => [`b${Math.round(w)}/${Math.round(h)}/${d}/${c}`, () => solid(round(cut(w, h, c), c * .7, 4), d, b, 3)];
  const glowAt = (M, w, h, color, k, kind = 0, clip) => { if ((k *= veil) > .005) lights.push({ M, w, h, color: [...color, k], kind, clip }); };
  const shadow = (M, w, h, k, clip) => { if ((k *= veil) > .01) under.push({ M, w: w / 2 + 26, h: h / 2 + 26, color: [0, 0, 0, k], kind: 2, clip }); };

  // ---- Hush money: a gold coin with an eye, drawn like the sign of a currency. Its pupil is the spark of an AI. ----
  const along = (n, ...p) => Array.from({ length: n }, (_, i) => { const k = i / n, a = 1 - k; return [0, 1].map((j) => a * a * p[0][j] + 2 * a * k * p[1][j] + k * k * p[2][j]); });
  const ring = (r, n) => disc(r, n).map(([x, y]) => [x, y]), LID = [...along(14, [-27, 0], [0, -27], [27, 0]), ...along(14, [27, 0], [0, 27], [-27, 0])];
  const SPARK = [[0, -13], [13, 0], [0, 13], [-13, 0]].flatMap((p, i, all) => along(5, p, [p[0] * .06, p[1] * .06], all[(i + 1) % 4]));
  /** The parts of a coin with radius 49, on the side that faces you. [lid] is how far the eye is open. */
  function coin(M, lid = 1, at = { x: 0, y: 0 }, k = 1) {
    const S = all(M[10] < 0 ? mul(M, rotY(180)) : M, rotZ(13)), gold = (more, half = 99, spot) => ({ base: [more, 0, 0, 1], mat: [.1, 0, 0, 0], half: [half, half], kind: 10, glow: [k, k, k], spot });
    return [
      ['coinPlate', () => solid(disc(47, 60), 19, 3, 3), M, gold(-.13, 46, [1, lid, 0, 1])],
      ['coinRim', () => join(...[-9, 9].map((z) => tube(ring(43.5, 56), 4.6, z, true, 10))), M, gold(.06)],
      ['coinBars', () => join(...[-7.5, 7.5].flatMap((x) => [-1, 1].map((s) => tube([[x, 15 * s], [x, 27 * s]], 4, 10)))), S, gold(.16)],
      ['coinLid', () => tube(LID, 4.4, 10, true), mul(S, grow(1, lid, 1)), gold(.16)],
      ['coinSpark', () => gem(SPARK, 9, 7), all(S, move(at.x * 5, at.y * -3), grow(1, lid, 1)), { base: INK, mat: [.05, 1, .3, 0], half: [1, 1], kind: 8, glow: [.75 * k, 1.0 * k, 1.35 * k], heat: 1 }],
    ];
  }
  let filmed = false;
  /** Films half a turn of the coin, all steps in one picture. Each one is slanted so that it looks as if it stood in the middle. */
  function filmCoin() {
    const cols = 5, lines = 6, n = cols * lines, cell = Math.floor(Math.min(innerWidth / cols, innerHeight / lines)), r = cell * .41, bodies = []; if (cell < 30) return; filmed = true;
    for (let i = 0; i < n; i++) {
      const x = (i % cols + .5) * cell - W2, y = (Math.floor(i / cols) + .5) * cell - H2;
      for (const [key, shape, M, how] of coin(all(move(x, y), [1, 0, 0, 0, 0, 1, 0, 0, -x / EYE, -y / EYE, 1, 0, 0, 0, 0, 1], rotX(-16), rotY(i / n * 180), grow(r / 49)))) bodies.push({ mesh: G.mesh(key, shape), M, ...how });
    }
    G.draw({ time: 0, bodies, glass: [], under: [], lights: [] }); if (G.gl.isContextLost()) return;
    const from = $('scene'), k = from.width / innerWidth, img = document.createElement('canvas'); img.width = cols * cell * k; img.height = lines * cell * k; img.getContext('2d').drawImage(from, 0, 0); Fx.film({ img, cols, n, cell: cell * k, r: r * k });
  }

  const ICE = [.16, .58, 1], AMBER = [1, .52, .12], HOT = [1, .24, .72];

  // ---- The page, measured ----
  let at = {}, rows = new Map(), piles = [], scroll = 0, pull = 0, dirty = true;
  function measure() {
    dirty = false; W2 = innerWidth / 2; H2 = innerHeight / 2;
    fit($('line'), 38, 9);
    // The money is as big as its place allows
    { const el = $('score'), words = el.lastElementChild; el.style.fontSize = ''; const room = el.clientWidth - parseFloat(getComputedStyle(el).paddingLeft); if (words.offsetWidth > room) el.style.fontSize = `${Math.max(15, Math.floor(32 * room / words.offsetWidth))}px`; }
    // A mission of your own that is too long even in small letters gets a taller card
    box.style.removeProperty('--h'); { const p = cardEl?.querySelector('.order'); if (p && !cardEl.classList.contains('secretive')) { fit(p, p.clientHeight, card.done ? 11 : 13); const more = p.scrollHeight - p.clientHeight; if (more > 1 && !card.done) box.style.setProperty('--h', `${box.offsetHeight + more}px`); } }
    at.head = place(app.firstElementChild); at.corners = [...$('corners').children].map(place); for (const id of ['open', 'clock', 'gear', 'score', 'combo', 'secret', 'desk', 'radio', 'lcd', 'undo', 'log', 'talk']) at[id] = place($(id)); at.foot = place($($('talk').hidden ? 'lab' : 'talk'));
    const top = place(list), local = (el) => { const p = place(el); return { x: p.x, y: p.y - (top.y - top.h / 2), w: p.w, h: p.h }; };
    const kept = new Map();
    for (const el of list.querySelectorAll('.row')) {
      const id = el.dataset.id, now = local(el), it = rows.get(id) || { z: 0, tx: 0, ty: 0, rx: 0, hot: 0, oy: 0, fade: 1, sx: 0, pull: 0, burn: 0 };
      if (it.y != null && !calm.matches) it.oy += it.y - now.y;
      if (el.classList.contains('new') && !it.fresh) { it.fresh = true; it.hold = (parseFloat(el.style.getPropertyValue('--i')) || 0) * .13; if (!calm.matches) { it.z = 230; it.rx = -80; it.oy = 170; it.hot = 1; it.fade = 0; } }
      if (el.classList.contains('land')) { it.z = 170; it.rx = -30; it.hot = 1; el.classList.remove('land'); }
      kept.set(id, Object.assign(it, now, { el, id, done: el.classList.contains('done'), late: el.classList.contains('late') }));
    }
    rows = kept; piles = [...list.querySelectorAll('.pile')].map((el) => ({ el, head: el.firstChild, name: el.dataset.pile, ...local(el), h2: local(el.firstChild) }));
    scroll = clamp(scroll, 0, Math.max(0, list.scrollHeight - list.clientHeight));
    for (const key of box.querySelectorAll('.acts button')) key.spot = { x: 0, y: 0, w: key.offsetWidth, h: key.offsetHeight };
  }
  /** Makes the letters smaller until the words fit. */
  function fit(el, room, least) {
    el.style.fontSize = ''; let size = parseFloat(getComputedStyle(el).fontSize);
    while (el.scrollHeight > room + 1 && size > least) el.style.fontSize = `${size -= 1}px`;
  }
  const changed = () => { dirty = true; Stage.wake(); };
  addEventListener('resize', changed); new ResizeObserver(changed).observe(app); document.fonts?.ready.then(changed);

  // The list scrolls together with the objects, so words and glass never drift apart
  let pan = null, slide = 0;
  const most = () => Math.max(0, list.scrollHeight - list.clientHeight);
  list.addEventListener('pointerdown', (e) => { slide = 0; if (!e.button) pan = { y: e.clientY, from: e.clientY, t: e.timeStamp, on: false }; });
  addEventListener('pointermove', (e) => {
    if (!pan) return;
    if (document.body.matches('.talking, .dragging, .swiping')) { pan = null; return; }
    if (!pan.on && Math.abs(e.clientY - pan.from) > 10) { pan.on = true; pan.y = e.clientY; }
    if (!pan.on) return;
    const d = pan.y - e.clientY; scroll += d * (scroll < 0 || scroll > most() ? .4 : 1); slide = slide * .5 + d / Math.max(.008, (e.timeStamp - pan.t) / 1000) * .5; pan.y = e.clientY; pan.t = e.timeStamp; stir();
  });
  const loose = (e) => { if (pan && e.timeStamp - pan.t > 90) slide = 0; pan = null; }; addEventListener('pointerup', loose); addEventListener('pointercancel', loose);
  list.addEventListener('wheel', (e) => { pull += e.deltaY * (e.deltaMode ? 30 : 1); stir(); }, { passive: true });
  list.addEventListener('scroll', () => { if (Math.abs(list.scrollTop - clamp(scroll, 0, most())) > 2) { scroll = list.scrollTop; stir(); } });

  // ---- The Secret Objective ----
  const nod = { z: 0 }; // How far a hit pushed the envelope and the numbers back
  const ZERO = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1 };
  const group = { ...ZERO }, SHUT = { ...ZERO, gap: 0, rip: 0, fly: 0, heat: 0, beam: 0, shiver: 0 }, env = { ...SHUT, there: false }, card = { ...ZERO, there: false, tucked: false, done: false, flare: 0, text: 1 };
  const lean = { x: 0, y: 0, lift: 0 };
  // The golden one is the same envelope and card in gold
  const dye = (gold, c) => (gold ? [c[2] * 1.55, c[2] * .86, c[2] * .10, Math.min(1, c[3] + .18)] : c);
  let grab = null, yaw = 0, spin = 0, goal = 0, busy = false, envEl = null, cardEl = null;
  box.addEventListener('pointerdown', (e) => { if (e.button || busy || e.target.closest('button')) return; grab = { x: e.clientX, y: e.clientY, last: e.clientX, far: 0, t: e.timeStamp }; spin = 0; });
  addEventListener('pointermove', (e) => {
    if (!grab) return;
    const d = e.clientX - grab.last; grab.last = e.clientX; grab.far = Math.max(grab.far, Math.hypot(e.clientX - grab.x, e.clientY - grab.y));
    if (grab.far > 9 && !calm.matches) { yaw += d * .75; spin = spin * .6 + d * .75 / Math.max(.008, (e.timeStamp - grab.t) / 1000) * .4; }
    grab.t = e.timeStamp;
  });
  function drop(e) {
    if (!grab) return;
    const tap = grab.far <= 9 && e.type === 'pointerup'; grab = null;
    // The flick decides how many turns are left, at most three
    spin = clamp(spin, -2600, 2600); goal = Math.round((yaw + clamp(spin * .4, -1080, 1080)) / 360) * 360;
    if (tap) root.Holo.tap(); else if (Math.abs(spin) > 500) Sound.whoosh();
    Stage.wake();
  }
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  const turned = (o) => all(move(o.x, o.y, o.z), rotX(o.rx), rotY(o.ry), rotZ(o.rz), grow(o.s));

  const soft = (w, h) => rect(w, h).map((p) => [...p, 22]);
  // Where the end of the envelope is torn off
  const TEAR = 21;
  /** The envelope. With [part] 1 what is left after the tear, with -1 the strip that comes off. */
  function drawEnvelope(M, w, h, t, part = 0) {
    const a = w / 2, b = h / 2, hot = env.heat, up = env.gap, half = [a, b], gold = env.gold, tone = gold ? AMBER : VIOLET, gild = gold ? 1 : 0, foil = { ...FOIL, base: dye(gold, FOIL.base), gild, half, kind: 1, glow: tint(tone, hot * .10) }, ran = part * (1 + env.rip);
    const shape = (key, points, d, bevel = 1.8) => [`e${key}${Math.round(w)}/${Math.round(h)}`, () => solid(round(points, 4, 7), d, bevel, 3)];
    const lay = (mesh, at, how, c = 1, s = 0, x = 0) => put(...mesh, at, { ...how, rip: part ? [c, -s, x + a - TEAR, ran] : undefined });
    const wide = [a + 2.5, b + 2.5];
    lay(shape('rear', soft(w + 5, h + 5), 1.8, .7), mul(M, move(0, 0, -2.4)), { ...foil, half: wide, kind: 7, spot: [0, 0, 1.1, 22] });
    lay(shape('back', soft(w + 5, h + 5), 1.8, .7), M, { ...foil, half: wide, mat: [.07, 1, .30, 0], spot: [.5, 0, 1.3, 22] });
    if (hot > .01 && part >= 0) glowAt(mul(M, move(0, -b * .1, 3)), a * .95, b * .9, [.8, .55, 1], hot * .8);
    const side = (s) => [[s * a, -b + 2, 17], [s * a, b - 2, 17], [s * w * .085, h * .07], [s * w * .085, -h * .03]];
    for (const s of [-1, 1]) if (part >= 0 || s < 0) lay(shape('side' + s, side(s), 2.4, 1.1), all(M, move(0, 0, 2.2 + up), move(s * a, 0), rotY(s * .7), move(-s * a, 0)), { ...foil, spot: [s * 1.05, 0, 1, 1], base: dye(gold, [.036, .024, .090, .55]) });
    lay(shape('low', [[-a + 1, b - 17, 14], [-w * .13, -h * .05, 16], [w * .13, -h * .05, 16], [a - 1, b - 17, 14], [a - 17, b - 1, 14], [-a + 17, b - 1, 14]], 2.4, 1.1), all(M, move(0, b, 5.4 + up), rotX(-1.5), move(0, -b)), { ...foil, base: dye(gold, [.052, .034, .130, .62]), spot: [0, 0, 1.1, 1] });
    // The flap: a long blade with a flat tip
    const F = all(M, move(0, -b + 1, 7.8 + up), rotX(2.2)), tip = h * .62;
    lay(shape('flap', [[-a + 17, 0, 14], [a - 17, 0, 14], [a - 1, 17, 14], [w * .12, tip, 22], [-w * .12, tip, 22], [-a + 1, 17, 14]], 2.6, 1.25), F, { ...foil, base: dye(gold, [.078, .048, .185, .70]), mat: [.06, 1.2, 1.15, 0], spot: [1.5708, 0, 1.35, 1] });
    // Thin light running along the fold
    const run = (x1, y1, x2, y2, k) => { const l = Math.hypot(x2 - x1, y2 - y1), c = (x2 - x1) / l, s = (y2 - y1) / l; lay([`w${Math.round(l)}`, () => solid(round(rect(l, 1.5), .7, 2), 1.4, .6, 2)], all(F, move((x1 + x2) / 2, (y1 + y2) / 2, 1.8), rotZ(Math.atan2(s, c) * 57.2958)), { base: INK, mat: [.2, .5, .2, 0], glow: tint(tone, k), kind: 8, heat: hot }, c, s, (x1 + x2) / 2); };
    const pulse = .50 + .22 * Math.sin(t / 420) * (calm.matches ? 0 : 1) + hot * 1.5;
    { const ex = w * .12 - a + 1, ey = tip - 17, l = Math.hypot(ex, ey), dx = ex / l, dy = ey / l, on = (k) => [a - 1 + ex * k - dy * 9, 17 + ey * k + dx * 9], [x1, y1] = on(.12), [x2, y2] = on(.78); for (const s of [-1, 1]) if (part >= 0 || s < 0) run(s * x1, y1, s * x2, y2, pulse); }
    if (part < 0) return;
    // Wax on a steel ring
    const S = mul(F, move(0, tip * .80, 2.6)), r = Math.min(34, h * .20);
    put(`ring${r | 0}`, () => solid(cog(r * 1.22, 24), 2.6, .8, 2), S, { ...METAL, base: [.24, .20, .36, 1] }); put(`wax${r | 0}`, () => solid(disc(r, 40), 7, 2.2, 4), mul(S, move(0, 0, 3.6)), { base: [.46, .012, .035, 1], mat: [.18, 1.7, .10, 0], half: [r, r], kind: 4, glow: tint(RED, .02 + hot * .5) });
    // Light pours out of the open end
    if (env.beam > .01) { glowAt(all(M, move(-a * 1.15, 0, 4)), h * 1.2, b * 1.1, gold ? AMBER : [.62, .38, 1], env.beam * .85); glowAt(all(M, move(-a, 0, 6)), h * .5, b * .7, [1, .9, 1], env.beam * .9); }
    if (envEl) stick(envEl, at.secret.x - W2, at.secret.y - H2, M, 9 + up, 1);
  }
  /** The strip hangs on at the far corner until the tear gets there, then it is thrown off. */
  function drawStrip(M, w, h, t) {
    const x = TEAR - w / 2, y = -h / 2, k = env.fly;
    drawEnvelope(all(M, move(-(430 * k - 1300 * k * k), -190 * k, 190 * k), move(x, y), rotZ(env.rip * 13), move(-x, -y), move(x - 10, 0), rotZ(k * 170), rotY(k * 400), move(10 - x, 0)), w, h, t, -1);
  }
  function drawCard(M, w, h) {
    const half = [w / 2, h / 2], dull = card.done ? .35 : 1, gold = card.gold, tone = gold ? AMBER : VIOLET, gild = gold ? 1 : 0;
    put(...slab(w, h, 1.8, 22, .7), mul(M, move(0, 0, -2.6)), { ...FOIL, base: dye(gold, [.034, .022, .080, .78]), mat: [.07, 1.2, .55 * dull, 0], gild, half, kind: 7, spot: [0, 0, 1, 1], glow: tint(tone, card.flare * .5) });
    put(...slab(w, h, 2.6, 22, 1), M, { base: dye(gold, [.030, .020, .070, .52]), mat: [.05, 1.1, .4 * dull, 1], gild, half, r: 22, kind: 9, glow: tint(tone, .42 * dull + card.flare), heat: card.flare * .4, see: true });
    if (!cardEl) return;
    stick(cardEl, at.secret.x - W2, at.secret.y - H2, M, 3, card.text);
    // Words still inside the envelope stay hidden
    const inside = card.tucked ? clamp(w / 2 - (env.x + TEAR - w / 2 - card.x) / card.s, 0, w) + 3 : 0, cover = inside ? `inset(0 ${inside.toFixed(1)}px 0 0)` : ''; if (cardEl.cover !== cover) cardEl.style.clipPath = cardEl.cover = cover;
    if (card.text < .5 || cardEl.classList.contains('secretive')) return;
    for (const key of cardEl.querySelectorAll('.acts button')) {
      if (!key.spot) continue;
      const p = place(key), k = key.push ||= { z: 0 }, main = key.classList.contains('go'); spring(k, 'z', key.matches(':active') ? -5 : key.matches(':hover') ? 5 : 0, frame.dt, 900, 34);
      key.style.transform = `translateZ(${(9 + k.z).toFixed(1)}px)`;
      put(...slab(p.w, p.h, 3.4, 13, 1.1), all(M, move(p.x - at.secret.x, p.y - at.secret.y, 9 + k.z)), { base: main ? (gold ? [.50, .27, .03, .90] : [.30, .13, .66, .82]) : dye(gold, [.12, .09, .24, .60]), mat: [.05, 1.3, .4, 1], gild, half: [p.w / 2, p.h / 2], r: 13, see: true, kind: 9, glow: tint(tone, main ? .75 : .22) });
    }
  }
  function drawSecret(t, dt) {
    if (box.hidden || !at.secret || !(env.there || card.there)) return;
    const s = at.secret, over = !busy && near(s), to = calm.matches ? { x: 0, y: 0 } : over ? { x: over.x, y: -over.y } : { x: look.x * .55, y: look.y * .55 };
    spring(lean, 'x', to.x, dt, 150, 15); spring(lean, 'y', to.y, dt, 150, 15); spring(lean, 'lift', over || grab ? 1 : 0, dt, 200, 17);
    if (!grab && (yaw || spin)) { spin += ((goal - yaw) * 22 - spin * 6.4) * dt; yaw += spin * dt; moving = true; if (Math.abs(spin) < 6 && Math.abs(yaw - goal) < .5) yaw = spin = goal = 0; }
    card.flare = Math.max(0, card.flare - dt * 1.8); if (card.flare) moving = true;
    const j = env.shiver, rest = calm.matches ? 0 : 1 - gloom.v, base = all(cam, move(s.x - W2 + group.x + (Math.random() - .5) * j * 16, s.y - H2 + group.y + (Math.random() - .5) * j * 12, 26 + group.z + lean.lift * 34 + nod.z), rotX(lean.y * 20 + group.rx + 9 * rest), rotY(lean.x * 24 + yaw + group.ry - 7 * rest), rotZ(group.rz + (Math.random() - .5) * j * 6), grow(group.s));
    if (!busy) shadow(all(cam, move(s.x - W2 + 12 - lean.x * 10, s.y - H2 + 36 + lean.lift * 14, -70)), s.w * .98, s.h * .94, .85 - lean.lift * .15);
    glowAt(all(cam, move(s.x - W2 + group.x, s.y - H2 + group.y, -60)), s.w * .75, s.h * .95, (env.there ? env : card).gold ? [.70, .36, .07] : [.30, .13, .75], .20 + env.heat * .6);
    if (gloom.v > .02 && env.beam + card.flare > .02) lights.push({ M: all(move(group.x + s.x - W2, group.y + s.y - H2 - env.beam * s.w * .5 * group.s, -80), rotZ(t / 60)), w: 760, h: 760, color: [...((env.there ? env : card).gold ? [1, .62, .20] : [.45, .25, 1]), Math.min(1, env.beam + card.flare) * .5], kind: 1 });
    if (env.there) { const E = mul(base, turned(env)); drawEnvelope(E, s.w - 6, s.h - 6, t, env.rip ? 1 : 0); if (env.rip && env.fly < 1) drawStrip(E, s.w - 6, s.h - 6, t); }
    if (card.there) drawCard(mul(base, turned(card)), s.w - 6, s.h - 6);
  }

  // ---- The list: slabs of glass on a drum ----
  function drawList(dt, dim) {
    const d = at.desk, mid = d.y - H2, reach = d.h / 2, clip = [innerHeight - (d.y + reach) + 1, innerHeight - (d.y - reach) - 1, 16, 1], text = clamp(1 - gloom.v * 1.3, 0, 1);
    if (!pan && Math.abs(slide) > 6) { scroll += slide * dt; slide *= Math.exp(-3.2 * dt); moving = true; } else if (!pan) slide = 0;
    if (Math.abs(pull) > .3) { const k = pull * (1 - Math.exp(-16 * dt)); scroll += k; pull -= k; if (scroll < 0 || scroll > most()) pull *= .5; moving = true; }
    if (!pan?.on) { const end = clamp(scroll, 0, most()); if (end !== scroll) { scroll = mix(scroll, end, 1 - Math.exp(-14 * dt)); if (Math.abs(scroll - end) < .4) scroll = end; else moving = true; } }
    if (Math.abs(list.scrollTop - scroll) > .3) list.scrollTop = scroll;
    const real = list.scrollTop, stretch = scroll - clamp(scroll, 0, most()), top = d.y - reach - H2;
    const drum = (y) => { const u = (y - mid) / reach, k = smooth(.78, 1.12, Math.abs(u)); return { rx: -Math.sign(u) * k * 58, z: -k * 74, in: Math.abs(u) < 1.25 }; };
    for (const p of piles) {
      const y = top + p.h2.y - real, r = drum(y - stretch), M = all(cam, move(p.h2.x - W2, y - stretch, r.z + 4), rotX(r.rx));
      stick(p.head, p.h2.x - W2, y, M, 0, r.in ? text : 0);
      if (r.in) { const c = p.name === 'hour' ? [1, .16, .62] : VIOLET; put(`rod${Math.round(p.w)}`, () => solid(round(rect(p.w - 26, 2.6), 1.2, 3), 2.6, 1.2, 2), all(M, move(0, p.h2.h / 2 + 1, 0)), { base: INK, mat: [.2, .5, .2, 0], glow: tint(c, p.name ? .55 : .16), kind: 8, heat: .7, clip, dim }); }
    }
    for (const it of rows.values()) {
      if (it.hold > 0) { it.hold -= dt; moving = true; }
      const lay = top + it.y - real, wide = it.w - 4;
      if (!(it.hold > 0)) { spring(it, 'oy', 0, dt, 190, 19); spring(it, 'rx', 0, dt, 170, 15); spring(it, 'fade', 1, dt, 120, 24); it.hot = Math.max(0, it.hot - dt * 1.5); if (it.hot) moving = true; }
      const y = lay - stretch + it.oy, r = drum(y), on = !it.done && !hold && !gloom.v && near({ x: it.x, y: y + H2, w: it.w, h: it.h }), cut = it.el.classList.contains('cut'), down = cut || (on && it.el.matches(':active')), again = it.el.classList.contains('again');
      if (cut && !it.cut) { it.vrx = -900; it.hot = 1; } it.cut = cut;
      if (!(it.hold > 0)) spring(it, 'z', cut ? -60 : again ? 60 : down ? -10 : on ? 30 : 0, dt, 300, 17);
      spring(it, 'sx', it.pull, dt, it.pull ? 1600 : 260, it.pull ? 78 : 20); const ember = it.burn ? 1 : clamp(it.sx / 110, 0, 1) * .8;
      spring(it, 'tx', on ? on.x : 0, dt, 170, 15); spring(it, 'ty', on ? on.y : 0, dt, 170, 15);
      if (!r.in && Math.abs(it.oy) < 4) { if (it.el.style.visibility !== 'hidden') it.el.style.visibility = 'hidden'; continue; }
      const gone = it.id === hold?.id ? .25 : 1, thick = it.done ? 2 : 3.6;
      const M = all(cam, move(it.x - W2 + it.sx, y, r.z + it.z + (it.done ? -10 : 0)), rotX(r.rx + it.rx + it.ty * -9 + (it.done ? 0 : 7)), rotY(it.tx * 7 + it.sx * .05));
      if (!it.done && !it.burn) shadow(all(cam, move(it.x - W2 + it.sx + 10, y + 25 + it.z * .35, -60)), wide * .98, it.h - 14, .74 * dim * gone * it.fade, clip);
      const plain = it.late ? tint(RED, .75) : it.done ? NONE : tint(VIOLET, (on ? .55 : .13) + it.hot * 1.3 + (again ? .8 : 0)), glow = ember ? blend(plain, EMBER, ember) : plain;
      put(...slab(wide, it.h - 5, thick, it.done ? 9 : 13, it.done ? .7 : 1.1), mul(M, move(0, 0, -thick / 2)), { r: it.done ? 9 : 13, base: it.done ? [.02, .016, .04, .45] : it.late ? [.24, .04, .09, .50] : GLASS.base, mat: it.done ? [.3, .5, .2, .25] : GLASS.mat, half: [wide / 2, (it.h - 5) / 2], kind: 9, glow, heat: it.hot * .35 + ember * .10, rip: it.burn ? [it.burn, 0, 0, 9] : undefined, clip: z(clip, it), see: true, dim: dim * gone * clamp(it.fade, 0, 1) });
      if (!it.done && gone === 1 && !it.burn) {
        const key = it.el.lastChild, hit = key.matches(':active') ? 1 : 0, hov = on && it.tx > 1 - 92 / it.w ? 1 : 0, T = mul(M, move(it.w / 2 - 25, 0, 5 - hit * 4)), c = it.late ? RED : VIOLET, more = { clip: z(clip, it), dim: dim * clamp(it.fade, 0, 1) };
        put(...slab(29, 27, 2.6, 9, .9), T, { r: 9, base: [.16 + hov * .16, .10, .34 + hov * .3, .62], mat: [.05, 1.3, .4, 1], half: [14.5, 13.5], kind: 9, glow: tint(c, .45 + hov * .7), ...more });
        put('redo', arrow, mul(T, move(0, 0, 2.4)), { base: INK, mat: [.2, .5, .2, 0], glow: tint(it.late ? [1, .4, .45] : [.75, .55, 1], .9 + hov * .5), kind: 8, heat: .8, ...more });
      }
      scorch(it.el, it.burn); stick(it.el, it.x - W2, lay, M, 1, Math.min(text, clamp(it.fade, 0, 1)) * (gone === 1 ? 1 : .3));
    }
  }
  /** The round arrow, made of short straight pieces, because every piece has to be convex. */
  function arrow() {
    const at = (deg, r) => [Math.cos(deg * Math.PI / 180) * r, Math.sin(deg * Math.PI / 180) * r], R = 6.2, parts = [], [x, y] = at(-72, R), [tx, ty] = at(18, 1), [nx, ny] = at(-72, 1);
    for (let d = -8; d < 280; d += 24) parts.push(solid(round([at(d - 1, R - 1.15), at(d - 1, R + 1.15), at(d + 25, R + 1.15), at(d + 25, R - 1.15)], .3, 1), 2.4, .7, 2));
    parts.push(solid(round([[x + tx * 5.2, y + ty * 5.2], [x + nx * 4 - tx, y + ny * 4 - ty], [x - nx * 4 - tx, y - ny * 4 - ty]], .6, 2), 2.4, .7, 2));
    return join(...parts);
  }
  // While it flies in, a slab may leave the frame of the list
  const z = (clip, it) => (Math.abs(it.oy) > 6 || it.z > 60 ? undefined : clip);

  // ---- What is held in the air, and the four corners to drop it into ----
  let hold = null;
  const split = { v: 0 };
  function drawCorners(dt) {
    spring(split, 'v', hold && !hold.burn ? 1 : 0, dt, 300, 26);
    const v = clamp(split.v, 0, 1);
    [...$('corners').children].forEach((el, i) => {
      if (v < .02) { if (el.style.visibility !== 'hidden') el.style.visibility = 'hidden'; return; }
      const p = at.corners[i], s = el.push ||= { hot: 0 }, side = i % 2 ? 1 : -1, end = i > 1 ? 1 : -1, c = el.dataset.pile === 'hour' ? [1, .16, .62] : VIOLET;
      spring(s, 'hot', hold && el.classList.contains('over') ? 1 : 0, dt, 300, 18);
      // They swing in from the corners of the screen. The one under your finger comes closer.
      const z = 40 + s.hot * 30, k = (EYE - z) / EYE, off = (1 - v) * 90, M = all(cam, move((p.x - W2 + side * off) * k, (p.y - H2 + end * off) * k, z), rotX(end * (1 - v) * 40), rotY(side * (1 - v) * -40), grow(k * (1 + s.hot * .04)));
      shadow(all(cam, move(p.x - W2 + 10, p.y - H2 + 26, -50)), p.w * .96, p.h * .96, .6 * v);
      put(...slab(p.w, p.h, 3.6, 24, 1.2), M, { r: 24, base: [.10 + s.hot * .20, .07 + s.hot * .04, .22 + s.hot * .44, .50 + s.hot * .25], mat: GLASS.mat, half: [p.w / 2, p.h / 2], kind: 9, glow: tint(c, .34 + s.hot * .9), heat: s.hot * .12, clip: [-1e6, 1e6, 1, v], see: true });
      stick(el, p.x - W2, p.y - H2, M, 3, v);
    });
  }
  function drawHeld(dt) {
    if (!hold) return;
    const far = 130, w = hold.el.offsetWidth, h = hold.el.offsetHeight, k = (EYE - far) / EYE;
    const x = clamp(hold.x - W2, -W2 + w / 2 + 6, W2 - w / 2 - 6) * k, y = Math.max(hold.y - 34 - hold.sm * 34, h * .5 + 6) * k - H2 * k; spring(hold, 'sm', hold.small, dt, 260, 24);
    if (hold.px == null) { hold.px = x; hold.py = y; hold.pz = 20; hold.rz = 0; }
    const lag = x - hold.px, drop = y - hold.py; spring(hold, 'px', x, dt, 420, 30); spring(hold, 'py', y, dt, 420, 30); spring(hold, 'pz', far, dt, 200, 16); spring(hold, 'rz', clamp(lag * .28, -16, 16), dt, 200, 14);
    const M = all(move(hold.px, hold.py, hold.pz), rotX(clamp(-drop * .5, -30, 30) + 6), rotY(clamp(lag * .6, -34, 34)), rotZ(hold.rz), grow(1 - .26 * hold.sm));
    if (!hold.burn) shadow(all(cam, move(hold.px + 20, hold.py + 74, -40)), w, h, .6);
    put(...slab(w, h, 4, 16, 1.2), mul(M, move(0, 0, -3)), { r: 16, base: [.15, .09, .33, .85], mat: GLASS.mat, half: [w / 2, h / 2], kind: 9, glow: hold.burn ? tint(EMBER, .9) : tint(VIOLET, .95), rip: hold.burn ? [hold.burn, 0, 0, 9] : undefined, see: true });
    scorch(hold.el, hold.burn || 0); stick(hold.el, w / 2 - W2, h / 2 - H2, M, 0);
  }

  // ---- The walkie-talkie ----
  const air = { v: 0, kick: 0, sway: 0, dial: 0, ptt: 0, undo: 0, log: 0, scrub: 0, drop: 0 };
  function drawRadio(t, dt, dim) {
    const r = at.radio, l = at.lcd, k = at.talk, live = document.body.classList.contains('talking'), text = clamp(1 - gloom.v * 1.3, 0, 1);
    spring(air, 'v', live ? 1 : 0, dt, 160, 20); spring(air, 'kick', 0, dt, 260, 15); spring(air, 'sway', 0, dt, 190, 6); spring(air, 'dial', live ? 140 : 0, dt, 60, 9); spring(air, 'scrub', hold && !hold.burn ? 1 : 0, dt, 200, 22); spring(air, 'drop', $('talk').classList.contains('over') ? 1 : 0, dt, 260, 18);
    const near1 = !hold && !gloom.v && near(k); spring(air, 'ptt', live ? -13 : near1 ? 4 : 0, dt, 900, 36);
    const buzzing = live && !calm.matches ? Math.sin(t / 23) * .6 : 0, M = all(cam, move(r.x - W2 + buzzing, r.y - H2, 6 + air.v * 14 + air.kick), rotX(-5 + look.y * 2)), a = r.w / 2, b = r.h / 2, to = (p) => [p.x - r.x, p.y - r.y];
    // The body goes on far below the edge of the screen, so you hold only the upper half of a whole device
    const [lx, ly] = to(l), more = innerHeight + 130 - r.y - b, low = more / 2, seam = ly + l.h / 2 + 5, first = at.foot.y + at.foot.h / 2 - r.y + 10, deep = 11 * Math.ceil((b + more - 24 - first) / 22), wide = 11 * Math.floor((a - 26) / 11);
    shadow(all(cam, move(r.x - W2 + 6, r.y - H2 + 14 + low, -60)), r.w + 24, r.h + 16 + more, .8 * dim);
    // The antenna, a stub in rubber with a steel foot, and the two dials
    const up = (x, len, y = 0, lean = 0) => all(M, move(x, -b), rotZ(lean), move(0, -len / 2 + 4 - y, -24), rotX(90));
    put('ant', () => solid(disc(8.5, 22), 46, 4, 4), up(-a + 38, 46, 10, air.sway), { base: [.045, .04, .062, 1], mat: [.42, 1.2, .15, 0], kind: 5, dim }); put('foot', () => solid(disc(12.5, 24), 15, 2.5, 3), up(-a + 38, 15), { ...METAL, dim });
    for (const [x, turn] of [[a - 42, air.dial], [a - 84, -air.dial * .6]]) { const D = mul(up(x, 19), rotZ(turn + 20)); put('dial', () => solid(cog(15, 16), 19, 3, 3), D, { ...METAL, base: [.07, .06, .10, 1], dim }); put('mark', () => solid(round(rect(3, 9), 1, 2), 3, 1, 2), mul(D, move(0, -9, 9.5)), { base: INK, mat: [.2, .4, .2, 0], glow: tint(VIOLET, .9), kind: 8, heat: .5, dim }); }
    put(...block(r.w, r.h + more, 34, 22, 4), mul(M, move(0, low, -17)), { base: [.052, .046, .078, 1], mat: [.40, 1.25, .28, 0], half: [a, b + low], kind: 2, heat: air.v, spot: [seam - low, first + deep - low, wide, deep], dim });
    // Ribs to hold it by
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) put('rib', () => solid(round(rect(5, 10), 2, 3), 12, 2, 3), all(M, move(s * (a - .5), ly - 20 + i * 14, -24)), { ...METAL, base: [.03, .027, .045, 1], dim });
    // The screen, sunk behind a steel frame
    put(...block(l.w + 8, l.h + 8, 4, 8, 1), all(M, move(lx, ly, 1)), { ...METAL, base: [.05, .045, .075, 1], dim });
    put(...block(l.w, l.h, 3, 5, 1), all(M, move(lx, ly, 3.4)), { base: INK, mat: [.05, 1.1, .1, 0], half: [l.w / 2, l.h / 2], kind: 3, heat: air.v, dim }); glowAt(all(M, move(lx, ly, 8)), l.w * .62, l.h * .8, VIOLET, (.07 + air.v * .12) * dim);
    stick($('lcd'), l.x - W2, l.y - H2, mul(M, move(lx, ly)), 6, text);
    // The keys for undo and the log. Undo is dark and lies flat while there is nothing to take back.
    for (const id of ['undo', 'log']) {
      const el = $(id), g = at[id], off = el.disabled ? 1 : 0, lit = el.getAttribute('aria-pressed') === 'true' ? 1 : 0; spring(air, id, off ? -3 : el.matches(':active') ? -7 : !gloom.v && near(g) ? 3 : 0, dt, 900, 36);
      const [gx, gy] = to(g), Q = all(M, move(gx, gy, 5 + air[id])); put(...slab(g.w, g.h, 4, 11, 1.2), Q, { r: 11, base: [.12 + lit * .16 - off * .07, .075 + lit * .04 - off * .04, .24 + lit * .36 - off * .15, .85], mat: [.05, 1.3 - off * .5, .4 - off * .25, 1 - off * .6], half: [g.w / 2, g.h / 2], kind: 9, glow: tint(VIOLET, .34 + lit * .7 - off * .28), heat: lit * .3, dim }); stick(el, g.x - W2, g.y - H2, Q, 2.5, text);
    }
    // The lamp: red on air
    const lamp = [a - 126, -b, -14], c = live ? RED : [.30, .14, .62], beat = live ? .8 + .4 * Math.sin(t / 130) : .55; put('lamp', () => solid(disc(4.5, 16), 9, 3.5, 4), all(M, move(...lamp), rotX(90)), { base: INK, mat: [.1, 1, .1, 0], glow: tint(c, beat), kind: 8, heat: 1, dim }); if (live) glowAt(all(M, move(...lamp)), 46, 46, RED, .8 * beat);
    if ($('talk').hidden) return;
    const [kx, ky] = to(k), color = [mix(VIOLET[0], RED[0], air.scrub), mix(VIOLET[1], RED[1], air.scrub), mix(VIOLET[2], RED[2], air.scrub)], K = all(M, move(kx, ky, 9 + air.ptt * .6 + air.drop * 8));
    put(...block(k.w + 9, k.h + 9, 3, 18, 1), all(M, move(kx, ky, -.3)), { base: [.008, .007, .014, 1], mat: [.5, .5, .1, 0], glow: tint(color, air.v * .5), dim });
    put(...block(k.w, k.h, 8, 15, 1.4), K, { r: 13, base: [mix(.11, .34, air.v), .065, mix(.24, .70, air.v), 1], mat: [.05, 1.3, .4, 1], half: [k.w / 2, k.h / 2], kind: 9, glow: tint(color, .50 + (near1 ? .3 : 0) + air.v * .5 + air.drop), heat: air.v * .45 + air.drop * .5, dim });
    // Grip ridges left and right of the word
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) put(`ridge${k.h | 0}`, () => solid(round(rect(2.4, k.h - 32), 1.2, 3), 2.4, 1, 2), mul(K, move(s * (k.w / 2 - 22 - i * 9), 0, 3.6)), { base: [.05, .04, .09, 1], mat: [.3, 1.6, .2, 0], glow: tint(color, .08 + air.v * .7), dim });
    glowAt(mul(K, move(0, 0, 14)), k.w * .62, k.h * 1.5, color, (air.v * .55 + air.drop * .5) * dim);
    if (live) for (const o of [0, .5]) { const q = (t / 1100 + o) % 1; glowAt(all(M, move(-a + 38, -b - 54, -24)), 14 + q * 120, 14 + q * 120, VIOLET, (1 - q) ** 2 * .9, 3); }
    stick($('talk'), k.x - W2, k.y - H2, K, 4.5, text);
  }

  // ---- The panel on top: a readout like on a terminal. The words are plain text, and only the coin is an object. ----
  const numbers = { late: false }, purse = { v: null, hot: 0, turn: 0, goal: 0 }, chain = { n: 1, share: 0 };
  /** Writes into the readout. [mark] lights up what is new for a moment, like a selected line. */
  function write(id, text, mark) {
    const el = $(id).lastElementChild; if (el.textContent === text) return; const first = !el.textContent; el.textContent = text;
    if (mark && !first && !calm.matches && !el.getAnimations().length) el.animate([{ background: '#b7a6e6', color: '#120a26' }, { background: '#b7a6e600' }], { duration: 480, easing: 'steps(5)' });
  }
  function drawHead(dt, dim) {
    const o = at.open, c = at.clock, g = at.gear, p = at.head, m = at.score, q = at.combo, M = all(cam, move(0, 0, nod.z), rotX(3)), glow = clamp(1 - gloom.v * 1.3, 0, 1), tone = numbers.late ? RED : VIOLET;
    spring(nod, 'z', 0, dt, 240, 13);
    // One pane carries it all
    shadow(all(M, move(p.x - W2 + 8, p.y - H2 + 22, -60)), p.w * .98, p.h * .9, .7 * dim);
    put(...slab(p.w, p.h, 3.4, 18, 1.1), all(M, move(p.x - W2, p.y - H2, 1)), { ...GLASS, r: 18, half: [p.w / 2, p.h / 2], kind: 9, spot: [18, 1, chain.n > 1 ? chain.share : 0, 1], glow: tint(tone, .12 + purse.hot * .22), see: true, dim });
    for (const [id, a] of [['open', o], ['clock', c], ['score', m], ['combo', q], ['gear', g]]) if (a.w) stick($(id), a.x - W2, a.y - H2, mul(M, move(a.x - W2, a.y - H2)), 2, glow);
    // The radar: a dark dish in a steel ring. Its beam and its dots are in the page.
    { const R = all(M, move(o.x - W2, o.y - H2)), r = o.w / 2; put('dish', () => solid(disc(r - 1, 48), 5, 1, 2), R, { base: [.022, .014, .050, 1], mat: [.12, 1, .3, 0], glow: tint(tone, .05), dim }); put('dishRim', () => tube(ring(r - .5, 56), 2.6, 2, true, 10), R, { ...METAL, glow: tint(tone, .10), dim }); glowAt(mul(R, move(0, 0, 3)), r * 1.5, r * 1.5, tone, .16 * glow); }
    // The hush money. Its coin turns over for each one that arrives.
    purse.hot *= Math.exp(-4 * dt); if (purse.hot < .01) purse.hot = 0; else moving = true;
    const sy = m.y - H2, left = m.x - m.w / 2 - W2, near = 1 - 20 / EYE; // it floats in front of the glass, but lines up with its number
    spring(purse, 'turn', purse.goal, dt, 70, 12); glowAt(all(M, move(left + 19, sy, 3)), 44 + purse.hot * 20, 44 + purse.hot * 20, AMBER, (.14 + purse.hot * .5) * glow);
    // It blinks now and then and follows your finger. It never falls asleep with its eye shut.
    const now = performance.now(), beat = calm.matches || now - seen > AWAKE - 500 ? 1 : now % 4300 / 240 % 2, lid = beat < 1 && now % 4300 < 740 ? Math.max(.16, Math.abs(Math.cos(beat * Math.PI))) : 1;
    for (const [key, shape, C, how] of coin(all(M, move((left + 19) * near, sy * near, 20), rotX(look.y * -20 - 14), rotY(purse.turn + look.x * 42 + 10), grow(18 / 49 * (1 + purse.hot * .3))), lid, look, 1 + purse.hot * .45)) put(key, shape, C, { ...how, dim: glow });
  }

  // ---- A burst of light behind a win ----
  const blaze = { v: 0, x: 0, y: 0, big: 0, c: ICE };
  function drawBlaze(t, dt) {
    if (!blaze.v) return;
    blaze.v = Math.max(0, blaze.v - dt / (blaze.big ? 1.3 : .7)); moving = true;
    const k = blaze.v ** 1.6, r = (blaze.big ? 620 : 250) * (1.25 - blaze.v * .45), M = all(move(blaze.x - W2, blaze.y - H2, -20), rotZ(t / 45));
    lights.push({ M, w: r, h: r, color: [...blaze.c, k * .75], kind: 1 }); glowAt(M, r * .8, r * .8, blaze.c, k * .5);
  }

  // ---- The stamp ----
  const seal = { z: 900, rz: 0, fade: 0, on: 0 };
  function drawStamp() {
    if (!seal.fade) return;
    const el = $('stamp'), w = el.offsetWidth, h = el.offsetHeight, x = 0, y = innerHeight * -.08, M = all(move(x, y, seal.z), rotX(10), rotY(look.x * 14 - 6), rotZ(seal.rz));
    put(...slab(w, h, 6, 18, 1.4), mul(M, move(0, 0, -4)), { r: 18, base: [.10, .05, .24, 1], mat: [.12, 1.6, .9, 1], half: [w / 2, h / 2], kind: 9, glow: tint(VIOLET, 1.3), dim: seal.fade });
    glowAt(all(M, move(0, 0, -30)), w * .8, h * 1.8, VIOLET, seal.fade * .6); stick(el, w / 2 - W2, h / 2 - H2, M, 1, seal.fade);
  }

  // ---- One frame ----
  let odd = false, pacing = { n: 0, sum: 0, was: 0, off: false };
  /** A phone that cannot keep up gets fewer pixels. When that does not help, something else holds the frames back, and the sharp picture returns. */
  function pace(dt) {
    const p = pacing; if (p.off) return;
    p.n++; p.sum += dt; if (p.n < 50) return;
    const mean = p.sum / p.n; p.n = p.sum = 0;
    if (p.was && mean > p.was * .85) { G.ease(false); p.off = true; return; }
    p.was = 0; if (mean > .025 && G.ease()) p.was = mean;
  }
  function frame(t, dt) {
    if (!G) return false;
    frame.dt = dt; moving = false;
    if (dirty) measure();
    if (!filmed) filmCoin();
    const idle = t - seen, awake = idle < AWAKE && !calm.matches, drift = idle > 2500 && awake;
    if (drift) { const f = Math.min(1, (idle - 2500) / 1500) * Math.min(1, (AWAKE - idle) / 2500); target.x = Math.sin(t / 1100) * .6 * f; target.y = Math.sin(t / 1500) * .45 * f; } else if (calm.matches) target.x = target.y = 0;
    tweens = tweens.filter((w) => { w.k = Math.min(1, w.k + dt * 1000 * hurry / w.ms); const k = w.ease(w.k); for (const n in w.to) w.o[n] = mix(w.from[n], w.to[n], k); if (w.k < 1) return true; w.done(); return false; });
    const ease = 1 - Math.exp(-(drift ? 2 : 8) * dt); look.x += (target.x - look.x) * ease; look.y += (target.y - look.y) * ease;
    // With nobody touching it, half the frames are enough
    odd = !odd; if (drift && odd && !busy) return true;
    const j = Stage.jolt; if (j) Stage.jolt = j < .03 ? 0 : j * Math.exp(-9 * dt);
    const kick = () => (Math.random() - .5) * j * 26;
    cam = all(move(kick(), kick(), j * 10), rotX(look.y * 2.2), rotY(look.x * 4), rotZ((Math.random() - .5) * j * 1.6));
    bodies = []; glass = []; under = []; lights = [];
    const dim = 1 - gloom.v * .86;
    veil = clamp(1 - split.v * 1.5, 0, 1); drawHead(dt, dim); drawList(dt, dim); drawSecret(t, dt); veil = 1; drawBlaze(t, dt);
    drawRadio(t, dt, dim); drawCorners(dt); drawHeld(dt); drawStamp();
    // The background stirs faster while you talk or an envelope opens, and turns red when something is late
    Object.assign(sky, { speed: 1 + air.v * 2.2 + gloom.v * 5 + blaze.v * (blaze.big ? 9 : 3), dim: 1 - gloom.v * .55, red: numbers.late ? 1 : 0, x: look.x * .05, y: look.y * .05 });
    G.draw({ time: t / 1000 % 1000, bodies, glass, under, lights });
    pace(dt);
    const still = Math.hypot(target.x - look.x, target.y - look.y) < .004;
    return moving || busy || tweens.length > 0 || j > 0 || !still || awake || !!hold || !!grab || document.body.classList.contains('talking');
  }
  Stage.add(frame); feel();

  const ODDS = '#%&$@/\\<>*+=01XK', noise = (text) => text.replace(/\S/g, () => ODDS[Math.floor(Math.random() * ODDS.length)]);
  /** The words come out of noise, letter by letter. */
  function decode(el, text, ms = 620) {
    if (calm.matches) { el.textContent = text; return Promise.resolve(); }
    const from = performance.now(), whole = [...text];
    el.setAttribute('aria-label', text);
    return new Promise((done) => {
      const id = setInterval(() => {
        const n = Math.min(1, (performance.now() - from) * hurry / ms) * whole.length;
        el.textContent = whole.map((c, i) => (i < n || c === ' ' ? c : noise(c))).join('');
        if (n >= whole.length) { clearInterval(id); el.removeAttribute('aria-label'); done(); }
      }, 34);
    });
  }
  const page = (parts) => { const c = make('div', 'card3', ...parts); changed(); return c; };

  root.Holo = {
    tap() {}, busy: () => busy, changed,
    /** How many objectives are open, whether one is late, and what is left of the day. */
    numbers(n, late, ms) {
      numbers.late = late; app.firstElementChild.classList.toggle('late', late);
      write('open', String(Math.min(99, n)), true);
      // One dot for each, at most twelve. Each waits until the beam, which starts at the top, has come round to it.
      const dish = $('dish'), dots = Math.min(12, n);
      if (dish.childElementCount - 1 !== dots) dish.replaceChildren(dish.firstElementChild, ...Array.from({ length: dots }, (_, i) => {
        const dot = make('b'), turn = (i * .382 + .11) % 1, far = [39, 31, 43, 35][i % 4]; dot.style.left = `${50 + Math.sin(turn * 2 * Math.PI) * far}%`; dot.style.top = `${50 - Math.cos(turn * 2 * Math.PI) * far}%`;
        dot.style.animationDelay = `${-(1 - turn) * 3.6}s`; return dot;
      }));
      // Dots that came later run in step with the beam again
      for (const a of dish.getAnimations({ subtree: true })) a.startTime = 0;
      root.Holo.clock(ms); changed();
    },
    /** The time left. It is only text, so a new second does not wake the scene. */
    clock(ms) {
      const s = Math.max(0, Math.floor(ms / 1000));
      write('clock', 'T-' + [s / 3600, s / 60 % 60, s % 60].map((v) => String(Math.floor(v)).padStart(2, '0')).join(':'));
    },
    /** All points. [hot] lets the coin flare, when some arrive. */
    score(v, hot = 0) {
      if (purse.v === v) return;
      if (hot) purse.goal += 180;
      if (String(purse.v).length !== String(v).length) changed();
      purse.v = v; write('score', Math.min(999999999, v).toLocaleString('en-US'), hot > 0);
      if (!calm.matches) purse.hot = Math.max(purse.hot, hot); Stage.wake();
    },
    /** The multiplier of the next objective, and how many milliseconds of its hour are left. The scale on the glass shows them too. */
    combo(n, ms) {
      const s = Math.ceil(ms / 1000), share = ms / 36e5, two = (v) => String(Math.floor(v)).padStart(2, '0');
      write('combo', n > 1 ? `x${n} ${two(s / 60)}:${two(s % 60)}` : '', n !== chain.n);
      if (n !== chain.n || Math.abs(share - chain.share) > .01) { chain.share = share; chain.n = n; Stage.wake(); }
    },
    /** A hit at a point of the screen: the rows give way one after the other, the numbers and the walkie-talkie jump, the background ripples. */
    shock(x, y, power = 1) {
      sky.hit(x, y, power); if (calm.matches || !G) return;
      const top = at.desk.y - at.desk.h / 2 - list.scrollTop;
      for (const [id, { y: own }] of rows) {
        const d = top + own - y, k = power * Math.exp(-Math.abs(d) / 300); if (Math.abs(d) < 12 || k < .06) continue;
        setTimeout(() => { const it = rows.get(id); if (!it) return; it.vz = (it.vz || 0) - 820 * k; it.vrx = (it.vrx || 0) + Math.sign(d) * 460 * k; it.hot = Math.max(it.hot, .7 * k); stir(); }, Math.abs(d) * .8);
      }
      setTimeout(() => { nod.vz = (nod.vz || 0) - 420 * power; stir(); }, Math.max(0, y - at.head.y) * .4);
      setTimeout(() => { air.vkick = (air.vkick || 0) - 330 * power; air.vsway = (air.vsway || 0) + 260 * power; air.vdial = (air.vdial || 0) + 700 * power; stir(); }, Math.max(0, at.radio.y - y) * .4);
    },
    /** Light bursts out behind a point of the screen. */
    blaze(x, y, big, pink) { if (!calm.matches) { Object.assign(blaze, { v: 1, x, y, big, c: pink ? HOT : ICE }); stir(); } },
    top() { scroll = 0; pull = slide = 0; stir(); },
    /** Brings a row into view. */
    reveal(id) { measure(); const it = rows.get(id); if (!it) return; const top = it.y - it.h / 2 - 44, end = it.y + it.h / 2 + 34 - list.clientHeight; if (scroll > top) pull = top - scroll; else if (scroll < end) pull = end - scroll; stir(); },
    hold(id, el, x, y) { hold = { id, el, x, y, sm: 0, small: 0 }; stir(); },
    /** Over a corner it shrinks and lifts off the finger, so the lines under it can be read. */
    small(on) { if (hold) { hold.small = on ? 1 : 0; stir(); } },
    /** A tap makes a row give way and flash. */
    nudge(id) { const it = rows.get(id); if (it && !calm.matches) { it.vz = -420; it.hot = Math.max(it.hot, .55); stir(); } },
    moveTo(x, y) { if (hold) { hold.x = x; hold.y = y; } },
    drop() { hold = null; Stage.wake(); },
    /** Pulls a row to the right by [d], 0 lets it spring back. */
    swipe(id, d) { const it = rows.get(id); if (it) { it.pull = d; stir(); } },
    /** Burns a row, or what is held. */
    async burn(id) {
      const it = hold?.id === id ? hold : rows.get(id); if (!it || !G || calm.matches) { if (it === hold) hold = null; return; }
      if (it === hold) { const w = it.el.offsetWidth, h = it.el.offsetHeight, k = (EYE - (it.pz || 0)) / EYE, x = it.px == null ? it.x : W2 + it.px / k, y = it.py == null ? it.y : H2 + it.py / k; Fx.burn(x - w / 2, y - h / 2, w, h, BURN); }
      else Fx.burn(it.x - it.w / 2, at.desk.y - at.desk.h / 2 + it.y - list.scrollTop - it.h / 2, it.w, it.h, BURN);
      hurry = 1; it.burn = .001; stir(); await go(it, { burn: 1 }, BURN, 'line'); if (it === hold) hold = null; Stage.wake();
    },
    /** The sealed envelope, or the golden one. [left] says how long the orders last. */
    sealed(left, gold = false) { Object.assign(env, SHUT, { there: true, gold }); card.there = false; cardEl = null; envEl = make('div', 'env', make('p', 'print', make('b', '', gold ? 'Golden Objective' : 'Secret Objective'), left)); box.replaceChildren(envEl); changed(); },
    /** The card with the mission on it. */
    card(parts, done, gold = false) { Object.assign(card, ZERO, { there: true, done, gold, text: 1 }); env.there = false; envEl = null; cardEl = page(parts); box.replaceChildren(cardEl); },
    flare(v = 1) { card.flare = v; Stage.wake(); },
    twirl(turns = 1) { if (calm.matches) return; spin = goal = 0; yaw = -360 * turns; Sound.whoosh(); Stage.wake(); },
    async stamp(text, hit) {
      const el = $('stamp'), mine = ++seal.on; el.textContent = text; el.hidden = false;
      if (calm.matches) Object.assign(seal, { z: 60, rz: -7, fade: 1 });
      else { Object.assign(seal, { z: 700, rz: -34, fade: 1 }); hurry = 1; await go(seal, { z: 70, rz: -7 }, 210, 'in'); if (mine === seal.on) go(seal, { z: 110 }, 260, 'over'); }
      hit(); await new Promise((d) => setTimeout(d, 1250)); if (mine !== seal.on) return;
      await go(seal, { fade: 0, z: 240 }, 260, 'in'); if (mine === seal.on) { seal.fade = 0; el.hidden = true; }
    },
    /** The envelope comes to you, stands up, is torn open at the end and gives up its mission. A tap makes it quicker. */
    async open(parts, words, text, buzz) {
      if (busy) return;
      if (calm.matches || !G) { Sound.tear(); buzz(40); return; }
      busy = true; hurry = 1; yaw = spin = goal = 0; app.classList.add('cine');
      // Until it lands, nobody can read it
      cardEl = page(parts); cardEl.classList.add('secretive'); cardEl.style.visibility = 'hidden'; words.textContent = noise(text); box.append(cardEl); measure();
      const hiss = setInterval(() => { words.textContent = noise(text); }, 70);
      // Upright it may fill the height of the screen, the card later the width
      const { w, h } = at.secret, far = 230, k = (EYE - far) / EYE, tall = Math.min(innerWidth * .62 / h, innerHeight * .62 / w, 2) * k, flat = Math.min(1.45, innerWidth * .92 / w) * k;
      // A point of the upright envelope on the screen
      const spot = (x, y) => [W2 + (at.secret.x + group.x - W2 - y * group.s) / k, H2 + (at.secret.y + group.y - H2 + (env.x + x) * group.s) / k];
      go(gloom, { v: 1 }, 420);
      // It flies up, turns over and stands upright
      Sound.whoosh(); buzz(20); go(env, { gap: 7 }, 900); go(group, { ry: 360 }, 900, 'both'); go(group, { rz: -16 }, 260).then(() => go(group, { rz: 90 }, 640, 'over'));
      await go(group, { x: W2 - at.secret.x, y: H2 - at.secret.y, z: far, s: tall }, 900, 'over'); group.ry = 0; Sound.thump(); buzz(25);
      // Something inside wants out
      Sound.charge(.45 / hurry); buzz([14, 80, 20, 60, 30, 40, 40]); go(env, { heat: .7 }, 480, 'in'); await go(env, { shiver: .8 }, 480, 'in'); env.shiver = 0;
      // The end is torn off from left to right: a notch first, then all of it
      const cut = TEAR - (w - 6) / 2, tip = setInterval(() => { const [x, y] = spot(cut, (h / 2 - 3) * (1 - 2 * env.rip)); Fx.sparks(x, y, 5, .45); Fx.chips(x, y, 4, env.gold ? '#d9972b' : '#6a3ac8', .8); }, 32);
      Sound.tear(); buzz(30); await go(env, { rip: .24 }, 130); await wait(120); Sound.tear(); buzz([30, 20, 40, 20, 60]); await go(env, { rip: 1 }, 380, 'in'); clearInterval(tip);
      const [x, y] = spot(cut, 0); Sound.boom(); buzz(90); Fx.shake(1.4); Fx.ring(x, y, 420); Fx.ring(x, y, 230, '#fff'); Fx.sparks(x, y, 54, 1.1); Fx.foil(x, y, 36);
      $('flash').animate([{ opacity: .7 }, { opacity: 0 }], 320); go(env, { fly: 1 }, 900, 'line'); go(env, { beam: 1, heat: .25 }, 160); await wait(140);
      // The mission slides out of the open end while the envelope sinks
      Sound.rise(); Object.assign(card, ZERO, { there: true, tucked: true, done: false, gold: env.gold, text: 1, s: .93, z: 4.8 });
      go(env, { x: w * .7 }, 680, 'both'); await go(card, { x: -w * .3 }, 680, 'both'); card.tucked = false;
      go(env, { x: w * 2.1, z: -160, rz: 24, ry: 50, beam: 0, heat: 0 }, 560, 'in').then(() => { env.there = false; envEl?.remove(); envEl = null; });
      // It turns level, comes close and lands
      Sound.whoosh(); go(card, { rz: -90, x: 0, s: flat / tall }, 760, 'both'); go(card, { ry: 360 }, 760, 'both'); await go(card, { z: 150 }, 400); await go(card, { z: 0 }, 360, 'in');
      Object.assign(card, { rz: 0, ry: 0, s: 1 }); Object.assign(group, { rz: 0, s: flat });
      Sound.slam(); buzz(70); card.flare = 1; Fx.shake(1.1); Fx.ring(W2, H2, 360); Fx.sparks(W2, H2, 36, .9); Fx.foil(W2, H2, 28, .8);
      clearInterval(hiss); cardEl.classList.remove('secretive'); words.textContent = text; measure(); Sound.type(2); await decode(words, text); await wait(900);
      go(gloom, { v: 0 }, 420); app.classList.remove('cine'); await go(group, { x: 0, y: 0, z: 0, s: 1 }, 480, 'both');
      Sound.thump(); buzz(25); Fx.shake(.4); env.there = false; envEl?.remove(); envEl = null; busy = false; stir();
    },
  };
})(window);
