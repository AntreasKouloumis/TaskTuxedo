// The stage: one frame loop for everything that moves, and the sparks, coins, glass, foil and paper that fly.
// The loop stops as soon as nothing moves, so an open page costs nothing.
(function (root) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), canvas = document.getElementById('fx'), g = canvas.getContext('2d');
  const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a);

  // ---- The loop ----
  const acts = [];
  let running = 0, last = 0, stop = 0;
  function frame(t) {
    const dt = Math.min(.04, (t - last) / 1000 || .016) * (t < stop ? .04 : 1); last = t;
    let busy = false;
    for (const act of acts) if (act(t, dt)) busy = true;
    running = busy && !document.hidden ? requestAnimationFrame(frame) : 0;
  }
  function wake() { if (!running && !document.hidden) { last = performance.now(); running = requestAnimationFrame(frame); } }
  document.addEventListener('visibilitychange', wake);
  root.Stage = { calm, add(act) { acts.push(act); }, wake, jolt: 0, asleep: () => !running };

  // ---- What flies ----
  const MOST = 320;
  let parts = [], W = 0, H = 0;
  function size() {
    const r = Math.min(devicePixelRatio || 1, 1.5);
    W = innerWidth; H = innerHeight; canvas.width = W * r; canvas.height = H * r; g.setTransform(r, 0, 0, r, 0, 0);
  }
  addEventListener('resize', () => { if (parts.length) size(); });
  function add(p) {
    if (!parts.length) { size(); canvas.style.display = 'block'; }
    if (parts.length >= MOST) parts.shift();
    parts.push({ age: 0, vx: 0, vy: 0, turn: 0, spin: 0, ...p }); wake();
  }
  /** A soft round spot, painted once. */
  function spot(...stops) { const c = document.createElement('canvas'), q = c.getContext('2d'), r = q.createRadialGradient(32, 32, 0, 32, 32, 32); c.width = c.height = 64; stops.forEach((s, i) => r.addColorStop(i / (stops.length - 1), s)); q.fillStyle = r; q.fillRect(0, 0, 64, 64); return c; }
  const FLAME = spot('rgb(255 236 170)', 'rgb(255 140 40 / .75)', 'rgb(230 40 40 / .28)', 'rgb(160 10 60 / 0)'), SMOKE = spot('rgb(40 30 58)', 'rgb(30 22 46 / .5)', 'rgb(20 14 32 / 0)');
  const FOIL = Array.from({ length: 24 }, (_, i) => `hsl(${238 + (i % 8) * 6} ${70 + i % 3 * 10}% ${26 + (i % 5) * 11}%)`);
  /** The hat and glasses, also pressed into the wax and the back of the envelope. */
  const hat = document.createElement('canvas'); hat.width = hat.height = 256;
  { const q = hat.getContext('2d'); q.fillStyle = q.strokeStyle = '#fff'; q.scale(256 / 48, 256 / 48); q.translate(0, 4); q.fill(new Path2D('M14 16c1-9 3-13 6-13 2 0 3 1.5 4 1.5S26 3 28 3c3 0 5 4 6 13 6 1 10 2.500 10 4.500C44 23.500 35 26 24 26S4 23.500 4 20.500C4 18.500 8 17 14 16Z')); for (const x of [16, 32]) { q.beginPath(); q.arc(x, 32, 5.5, 0, 7); q.fill(); } q.lineWidth = 2.5; q.stroke(new Path2D('M21.500 31.500h5')); }
  // ---- Hush money. holo.js films the coin once while it turns, because drawing every coin in 3D would be slow. ----
  let film = null;
  const HALO = spot('rgb(255 190 80 / .7)', 'rgb(255 140 40 / .2)', 'rgb(255 110 20 / 0)');
  /** A coin with radius [s]. Both sides are the same, so half a turn is the whole film. */
  function coin(x, y, s, turn, roll = 0, show = 1) {
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = .75 * show; g.drawImage(HALO, x - s * 2.3, y - s * 2.3, s * 4.6, s * 4.6);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = show;
    if (!film) { g.fillStyle = '#f7b13c'; g.beginPath(); g.ellipse(x, y, s * Math.max(.15, Math.abs(Math.cos(turn))), s, roll, 0, TAU); g.fill(); return; }
    const { img, cols, n, cell, r } = film, k = turn / Math.PI, i = Math.floor((k - Math.floor(k)) * n) % n, w = cell * s / r;
    g.save(); g.translate(x, y); g.rotate(roll); g.drawImage(img, i % cols * cell, Math.floor(i / cols) * cell, cell, cell, -w / 2, -w / 2, w, w); g.restore();
  }
  /** Words with their glow, blurred once. */
  function words(text, size, color) {
    const r = Math.min(devicePixelRatio || 1, 2), font = `700 ${size}px Bahnschrift, "Roboto Condensed", sans-serif-condensed, sans-serif`, c = document.createElement('canvas'), q = c.getContext('2d'); q.font = font;
    const w = q.measureText(text).width + size * 1.6, h = size * 2.4; c.width = w * r; c.height = h * r; q.scale(r, r); q.font = font; q.textAlign = 'center'; q.textBaseline = 'middle'; q.lineJoin = 'round';
    q.shadowColor = '#05030c'; q.shadowBlur = size * .25 * r; q.fillStyle = color; q.fillText(text, w / 2, h / 2); q.shadowColor = color; for (const b of [.6, .3]) { q.shadowBlur = size * b * r; q.fillText(text, w / 2, h / 2); } q.shadowBlur = 0; q.fillStyle = '#fff'; q.globalAlpha = .82; q.fillText(text, w / 2, h / 2);
    return { img: c, w, h };
  }
  Stage.add((t, dt) => {
    if (!parts.length) return false;
    g.clearRect(0, 0, W, H);
    for (const p of parts) {
      p.age += dt;
      if (p.age < 0) continue;
      const k = p.age / p.life, drag = Math.exp(-(p.drag || 1.6) * dt);
      p.vx *= drag; p.vy = p.vy * drag + (p.fall ?? 900) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.turn += p.spin * dt;
      if (p.kind === 'spark') {
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.max(0, 1 - k); g.strokeStyle = p.color; g.lineWidth = p.size; g.lineCap = 'round';
        g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * .028, p.y - p.vy * .028); g.stroke();
      } else if (p.kind === 'ring') {
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.max(0, 1 - k) ** 2; g.strokeStyle = p.color; g.lineWidth = 1 + 16 * Math.max(0, 1 - k);
        g.beginPath(); g.arc(p.x, p.y, p.size * (1 - (1 - Math.min(1, k)) ** 3), 0, TAU); g.stroke();
      } else if (p.kind === 'text') {
        // It slams in large, stands for a moment and rises
        const s = 1 + 1.3 * Math.exp(-p.age * 17) + .12 * k;
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = Math.min(1, p.age * 14) * Math.min(1, (1 - k) * 3.2 * (k < 1)); g.drawImage(p.img, p.x - p.w * s / 2, p.y - p.h * s / 2 - 46 * k * k, p.w * s, p.h * s);
      } else if (p.kind === 'fly') {
        // Thrown out, then pulled into the score, faster and faster
        const a = Math.min(1, k), m = a < .42 ? 0 : ((a - .42) / .58) ** 2.4, o = 1 - (1 - Math.min(1, a / .5)) ** 3, was = [p.x, p.y];
        p.x = (p.ox + (p.sx - p.ox) * o) * (1 - m) + p.to[0] * m; p.y = (p.oy + (p.sy - p.oy) * o) * (1 - m) + p.to[1] * m;
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = .55; g.strokeStyle = '#ffb648'; g.lineCap = 'round'; g.lineWidth = p.size * .14; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - (p.x - was[0]) * 3, p.y - (p.y - was[1]) * 3); g.stroke();
        const pop = a < .14 ? .2 + a / .14 * 1.05 : 1.25 - Math.min(1, (a - .14) / .14) * .25;
        coin(p.x, p.y, p.size * pop * (1 - .3 * m), p.age * p.whirl + p.lean, p.roll);
        if (k >= 1) p.land();
      } else if (p.kind === 'coin') {
        // Falls, bounces on the walkie-talkie and tips over its edge
        if (p.y > p.floor && p.vy > 0 && p.hops-- > 0) { p.y = p.floor; p.vy *= -rnd(.38, .56); p.vx = p.vx * .7 + rnd(-70, 70); p.spin *= .7; p.clink(); }
        coin(p.x, p.y, p.size, p.turn, p.roll, Math.min(1, (1 - k) * 4) * (k < 1));
      } else if (p.kind === 'bolt') {
        // Lightning takes a new way every few frames
        if (p.age > p.fresh) { p.fresh = p.age + .045; const n = 11, dx = p.to[0] - p.x, dy = p.to[1] - p.y, l = Math.hypot(dx, dy) || 1; p.path = Array.from({ length: n + 1 }, (_, i) => { const o = i % n ? rnd(-1, 1) * l * .075 : 0; return [p.x + dx * i / n - dy / l * o, p.y + dy * i / n + dx / l * o]; }); }
        g.globalCompositeOperation = 'lighter'; g.lineJoin = 'round'; g.beginPath(); p.path.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        for (const [w, c, a] of [[9, p.color, .28], [3.5, p.color, .8], [1.3, '#fff', 1]]) { g.lineWidth = w * p.size; g.strokeStyle = c; g.globalAlpha = Math.max(0, 1 - k) * a; g.stroke(); }
      } else if (p.kind === 'shard') {
        const flip = Math.cos(p.turn * 1.3 + p.lean), lit = Math.abs(flip) > .9;
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, (1 - k) * 2.5) * (k < 1); g.save(); g.translate(p.x, p.y); g.rotate(p.turn); g.scale(1, Math.max(.1, Math.abs(flip)));
        g.beginPath(); for (const [x, y] of p.shape) g.lineTo(x, y); g.closePath(); g.fillStyle = lit ? 'rgb(214 200 255 / .75)' : 'rgb(112 74 230 / .34)'; g.fill(); g.lineWidth = 1; g.strokeStyle = 'rgb(205 188 255 / .9)'; g.stroke(); g.restore();
      } else if (p.kind === 'puff') {
        const r = p.size * (1 + p.grows * k);
        g.globalCompositeOperation = p.lit ? 'lighter' : 'source-over'; g.globalAlpha = Math.max(0, 1 - k) * p.dim; g.drawImage(p.img, p.x - r / 2, p.y - r * (p.lit ? .9 : .5), r, r * (p.lit ? 1.4 : 1));
      } else {
        // Foil and paper turn over as they fall, and catch the light when they face it
        const flip = Math.cos(p.turn * 1.7 + p.lean);
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = Math.min(1, (1 - k) * 3) * (k < 1 ? 1 : 0);
        g.save(); g.translate(p.x, p.y); g.rotate(p.turn * .6); g.scale(1, Math.max(.08, Math.abs(flip)));
        g.fillStyle = p.foil && Math.abs(flip) > .93 ? '#fff' : p.color; g.fillRect(-p.size / 2, -p.size * .3, p.size, p.size * .6);
        g.restore();
      }
    }
    parts = parts.filter((p) => p.age < p.life && p.y < H + 80);
    if (!parts.length) { g.clearRect(0, 0, W, H); canvas.style.display = 'none'; }
    return parts.length > 0;
  });
  const few = (n) => (calm.matches ? 0 : n);
  const middle = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  root.Fx = {
    middle,
    sparks(x, y, n, power = 1, colors = ['#fff', '#d9c2ff', '#a66bff', '#7ff0ff']) {
      for (let i = 0; i < few(n); i++) { const a = rnd(0, TAU), v = rnd(120, 950) * power; add({ kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, life: rnd(.35, .95), size: rnd(1.2, 3.2), color: colors[i % colors.length] }); }
    },
    foil(x, y, n, power = 1) {
      for (let i = 0; i < few(n); i++) { const a = rnd(-Math.PI, 0), v = rnd(250, 1100) * power; add({ kind: 'foil', foil: true, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 2.2, fall: 620, life: rnd(1.3, 2.6), size: rnd(6, 13), spin: rnd(-9, 9), lean: rnd(0, TAU), color: FOIL[i % FOIL.length] }); }
    },
    chips(x, y, n, color, power = 1) {
      for (let i = 0; i < few(n); i++) { const a = rnd(0, TAU), v = rnd(60, 480) * power; add({ kind: 'chip', x: x + rnd(-6, 6), y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 140, fall: 1300, life: rnd(.4, .9), size: rnd(3, 9), spin: rnd(-14, 14), lean: rnd(0, TAU), color }); }
    },
    /** Glass breaks along a box, away from the point x, y where it was hit. */
    glass(x, y, box, n) {
      for (let i = 0; i < few(n); i++) {
        const px = box.left + box.width * (i + Math.random()) / n, py = box.top + rnd(0, box.height), a = Math.atan2(py - y, px - x) + rnd(-.5, .5), v = rnd(140, 620), r = rnd(5, 17), m = Math.random() < .6 ? 3 : 4, o = rnd(0, TAU);
        add({ kind: 'shard', x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v - rnd(80, 420), drag: 1.1, fall: 1250, life: rnd(.7, 1.4), spin: rnd(-9, 9), lean: rnd(0, TAU), shape: Array.from({ length: m }, (_, j) => { const w = o + (j + rnd(-.25, .25)) / m * TAU, d = r * rnd(.6, 1.2); return [Math.cos(w) * d, Math.sin(w) * d]; }) });
      }
    },
    bolt(x, y, to, size = 1, color = '#58a8ff') { if (few(1)) add({ kind: 'bolt', fall: 0, x, y, to, size, color, fresh: -1, path: [], life: .42 }); },
    /** Coins fall from the top of the screen and bounce at the height [floor]. */
    rain(n, floor, clink) { for (let i = 0; i < few(n); i++) add({ kind: 'coin', x: rnd(20, innerWidth - 20), y: -20, age: -rnd(0, .9), vx: rnd(-60, 60), vy: rnd(60, 380), drag: .12, fall: 1500, life: rnd(1.9, 2.7), size: rnd(12, 21), roll: rnd(-.6, .6), spin: rnd(-10, 10), turn: rnd(0, TAU), floor: floor + rnd(-6, 10), hops: 2, clink }); },
    /** Everything stands still for a moment, right when it hits. */
    stop(ms) { if (!calm.matches) stop = performance.now() + ms; },
    hat,
    /** The coin on film: a picture with [n] steps of half a turn. */
    film(x) { film = x; },
    ring(x, y, size, color = '#b98cff') { if (few(1)) add({ kind: 'ring', x, y, fall: 0, life: .7, size, color }); },
    /** Fire runs over a box from right to left: flames at its front, embers that rise, a little smoke. */
    burn(x, y, w, h, ms = 900) {
      for (let i = 0; i < few(78); i++) {
        const k = i / 78, at = { x: x + w * (1 - k) + rnd(-8, 8), y: y + rnd(0, h), age: -k * ms / 1000 };
        if (i % 13 === 0) add({ kind: 'puff', img: SMOKE, ...at, vx: rnd(-14, 14), vy: rnd(-70, -40), fall: -30, life: rnd(1, 1.6), size: rnd(34, 58), grows: 1.2, dim: .30 });
        add({ kind: 'puff', img: FLAME, lit: true, ...at, y: y + h * rnd(.35, 1), vx: rnd(-18, 18), vy: rnd(-90, -30), fall: -160, life: rnd(.28, .55), size: rnd(18, 38), grows: -.7, dim: .8 });
        if (i % 3) add({ kind: 'spark', ...at, vx: rnd(-80, 80), vy: rnd(-230, -60), fall: rnd(-160, 40), drag: 1.1, life: rnd(.5, 1.3), size: rnd(1, 2.4), color: ['#fff0c0', '#ffb347', '#ff6a1f', '#ff3d6e'][i % 4] });
      }
    },
    /** Words made of light. */
    text(x, y, text, size, color = '#4db2ff') { if (!few(1)) return; const w = words(text, size, color); add({ kind: 'text', fall: 0, life: 1.25, ...w, x: Math.max(w.w / 2 - size * .4, Math.min(innerWidth - w.w / 2 + size * .4, x)), y }); },
    /** Coins burst out and fly into the score. [land] hears about each one. */
    fly(x, y, to, n, land) {
      if (!few(1)) { land(n - 1, n); return; }
      for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = rnd(50, 170); add({ kind: 'fly', fall: 0, x, y, ox: x, oy: y, sx: Math.max(16, Math.min(innerWidth - 16, x + Math.cos(a) * v)), sy: y + Math.sin(a) * v * .8 - 20, to, age: -i * .035, life: rnd(.95, 1.2), size: rnd(13, 21), roll: rnd(-.5, .5), whirl: rnd(5, 10), lean: rnd(0, TAU), land: () => land(i, n) }); }
    },
    /** The ground jumps. */
    shake(power = 1) {
      if (!calm.matches) { root.Stage.jolt = Math.max(root.Stage.jolt, power); wake(); }
    },
  };
})(window);
