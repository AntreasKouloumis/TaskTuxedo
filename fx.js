// The stage: one frame loop for everything that moves, and the sparks, foil and paper that fly.
// The loop stops as soon as nothing moves, so an open page costs nothing.
(function (root) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), canvas = document.getElementById('fx'), g = canvas.getContext('2d');
  const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a);

  // ---- The loop ----
  const acts = [];
  let running = 0, last = 0;
  function frame(t) {
    const dt = Math.min(.04, (t - last) / 1000 || .016); last = t;
    let busy = false;
    for (const act of acts) if (act(t, dt)) busy = true;
    running = busy && !document.hidden ? requestAnimationFrame(frame) : 0;
  }
  function wake() { if (!running && !document.hidden) { last = performance.now(); running = requestAnimationFrame(frame); } }
  document.addEventListener('visibilitychange', wake);
  root.Stage = { calm, add(act) { acts.push(act); }, wake, jolt: 0, asleep: () => !running };

  // ---- What flies ----
  const MOST = 240;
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
    /** The ground jumps. */
    shake(power = 1) {
      if (!calm.matches) { root.Stage.jolt = Math.max(root.Stage.jolt, power); wake(); }
    },
  };
})(window);
