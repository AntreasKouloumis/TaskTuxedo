// Every sound and the music are generated here. No samples, so nothing to license.
(function (root) {
  let ctx, out, noise, on = true, spoke = 0;
  function ready() {
    if (!on) return false;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      out = ctx.createGain(); out.gain.value = .6;
      const limit = ctx.createDynamicsCompressor(); limit.threshold.value = -10; limit.ratio.value = 12; limit.attack.value = .002; out.connect(limit).connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      band();
    }
    spoke = ctx.currentTime; if (ctx.state === 'suspended') ctx.resume();
    return true;
  }
  function env(at, peak, decay) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(peak, at); g.gain.exponentialRampToValueAtTime(.0001, at + decay);
    g.connect(out); return g;
  }
  function hiss(wait, peak, decay, freq, q = 1) {
    const at = ctx.currentTime + wait, s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
    s.buffer = noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    s.connect(f).connect(env(at, peak, decay)); s.start(at, Math.random() * .5, decay);
  }
  function tone(wait, freq, peak, decay, to = freq, type = 'sine', grow) {
    const at = ctx.currentTime + wait, o = ctx.createOscillator();
    o.type = type; o.frequency.setValueAtTime(freq, at); o.frequency.exponentialRampToValueAtTime(to, at + decay);
    if (grow) { const g = ctx.createGain(); g.gain.setValueAtTime(.001, at); g.gain.exponentialRampToValueAtTime(peak, at + decay * .95); g.gain.linearRampToValueAtTime(0, at + decay); o.connect(g).connect(out); } else o.connect(env(at, peak, decay));
    o.start(at); o.stop(at + decay);
  }
  // Air rushing past. With [grow] it gets louder until it stops.
  function sweep(wait, peak, long, from, to, grow) {
    const at = ctx.currentTime + wait, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(from, at); f.frequency.exponentialRampToValueAtTime(to, at + long);
    g.gain.setValueAtTime(.001, at); g.gain.exponentialRampToValueAtTime(peak, at + long * (grow ? .95 : .4)); g.gain.exponentialRampToValueAtTime(.001, at + long);
    s.connect(f).connect(g).connect(out); s.start(at); s.stop(at + long);
  }
  const shimmer = (wait, n) => { for (let i = 0; i < n; i++) { const f = 1568 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19][i % 9] / 12); tone(wait + i * .045, f, .06, .5, f); } };
  const note = (n, base = 262) => base * 2 ** (Math.floor(n / 5) + [0, 2, 4, 7, 9][n % 5] / 12);
  const bell = (wait, f, peak) => { tone(wait, f, peak, .9, f, 'triangle'); tone(wait, f * 2.76, peak * .3, .35); };

  // ---- The music: a slow stakeout in A minor. It is composed while it plays, so it never repeats exactly. ----
  // Like HabitHell's it has a grinding drone, a heartbeat and a clock. On top come a creeping bass, a vibraphone in an echo, and now and then a message in Morse code.
  const STEP = 60 / 88 / 4, A = 55, semi = (n, base = A) => base * 2 ** (n / 12);
  // Eight bars: the bass note and the chord above it, in semitones from A
  const BARS = [[0, [0, 3, 7]], [0, [0, 3, 6]], [-4, [0, 3, 8]], [-5, [-1, 5, 8]], [0, [0, 3, 7]], [1, [1, 5, 8]], [5, [0, 5, 8]], [-5, [-1, 2, 7]]];
  // What the vibraphone may play over each pair of bars: the step, and semitones from the A in the middle
  const TUNES = [
    [[[4, 7], [7, 6], [10, 7], [16, 3], [22, 2]], [[2, 0], [5, 3], [8, 7], [14, 11], [20, 8]]],
    [[[4, 0], [8, 3], [11, 2], [18, -1], [26, 5]], [[6, 8], [10, 7], [16, 5], [22, 2]]],
    [[[4, 7], [10, 12], [13, 11], [20, 8], [26, 5]], [[2, 3], [6, 2], [10, 0], [18, 1], [24, 5]]],
    [[[2, 8], [6, 7], [10, 5], [18, 2], [24, -1]], [[4, 5], [7, 8], [12, 12], [20, 11]]],
  ];
  const MORSE = ['.-- .- -.- . / ..- .--.', '- .-. ..- ... - / -. --- / --- -. .', '--. --- / -.. .- .-. -.-'];
  let bed, bus, drone, low, tension = 0, music = true, muted = false, step = 0, next = 0, tune = null;
  const wanted = () => on && music && !muted && !document.hidden;
  function band() {
    const wire = (type, f, k, to) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; g.gain.value = k; o.connect(g).connect(to); o.start(); };
    bed = ctx.createGain(); bed.gain.value = 0; bed.connect(out);
    low = ctx.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 240; low.Q.value = 3; drone = ctx.createGain(); drone.gain.value = .09; low.connect(drone).connect(bed);
    for (const [f, k] of [[55, .5], [55.5, .5], [110, .22], [164.8, .12], [174.6, .09]]) wire('sawtooth', f, k, low);
    wire('sine', .07, 90, low.frequency);
    // The vibraphone trembles and comes back as an echo, three steps later
    bus = ctx.createGain(); bus.gain.value = .75; wire('sine', 5.2, .25, bus.gain); bus.connect(bed);
    const echo = ctx.createDelay(1), back = ctx.createGain(), dull = ctx.createBiquadFilter(); echo.delayTime.value = STEP * 3; back.gain.value = .42; dull.type = 'lowpass'; dull.frequency.value = 1500; bus.connect(echo); echo.connect(dull).connect(back); back.connect(echo); back.connect(bed);
    setInterval(pump, 100); fade(1.6, .6);
  }
  /** The music comes back over [long] seconds, after [wait] of silence. When it is not wanted, it goes at once. */
  function fade(long, wait = 0) {
    if (!ctx) return;
    const g = bed.gain, t = ctx.currentTime; g.cancelScheduledValues(t);
    if (!wanted()) { g.setTargetAtTime(0, t, .012); return; }
    if (wait) { g.setValueAtTime(0, t); g.setValueAtTime(0, t + wait); } else g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(1.3, t + wait + long);
  }
  function sing(type, f, at, peak, rise, fall, to, end = f) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, at); if (end !== f) o.frequency.exponentialRampToValueAtTime(end, at + rise + fall * .6);
    g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(peak, at + rise); g.gain.exponentialRampToValueAtTime(.0001, at + rise + fall); o.connect(g).connect(to); o.start(at); o.stop(at + rise + fall + .02);
  }
  function dust(at, peak, fall, freq, q) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(peak, at); g.gain.exponentialRampToValueAtTime(.0001, at + fall); s.connect(f).connect(g).connect(bed); s.start(at, Math.random() * .5); s.stop(at + fall + .02); }
  /** A string, damped with the palm. */
  function pluck(f, at, peak, fall = .3) { const cut = ctx.createBiquadFilter(); cut.type = 'lowpass'; cut.Q.value = 5; cut.frequency.setValueAtTime(1300, at); cut.frequency.exponentialRampToValueAtTime(190, at + fall * .7); cut.connect(bed); sing('sawtooth', f, at, peak, .004, fall, cut); sing('triangle', f * 2, at, peak * .5, .004, fall * .8, bed); }
  function morse(at) {
    const dot = .062; let t = at;
    for (const c of MORSE[Math.floor(Math.random() * MORSE.length)]) { if (c === ' ') t += dot * 2; else if (c === '/') t += dot * 2; else { const long = c === '-' ? dot * 3 : dot; sing('sine', 1175, t, .020, .004, long * 1.3, bus); t += long + dot; } }
    dust(at, .02, t - at + .4, 1200, 1.5);
  }
  function bar(n, at) {
    const i = n % 16, b = Math.floor(n / 16), [root, chord] = BARS[b % 8], part = Math.floor(b / 8) % 4, tense = tension > .5, rest = part === 3 && !tense, t = at + (n % 2 ? STEP * .16 : 0), dice = Math.random();
    // The heartbeat has the same gap as HabitHell's
    if (i === 0 || (tense && i === 8)) for (const [d, k] of [[0, 1], [.17, .6]]) sing('sine', 98, at + d, (.34 + tension * .3) * k, .004, .17, bed, 42);
    if (i % (tense ? 2 : 4) === 0) dust(at, (i % 8 ? .05 : .075) + tension * .05, .024, i % 8 ? 3300 : 4300, 4);
    if (i === 0) for (const c of chord) for (const off of [-.6, .6]) sing('triangle', semi(c, 220) + off, at, part ? .016 : .010, 1.1, STEP * 16 - .4, bed);
    if (!rest || b % 8 > 3) {
      const after = BARS[(b + 1) % 8][0], line = { 0: root, 3: root, 6: root + 7, 10: root, 11: root + 12, 14: after + (after > root ? -1 : 1) }[i];
      if (line != null && !(i === 11 && dice < .5) && !(rest && i > 3)) pluck(semi(line), t, i ? .15 : .20);
    }
    if (rest) { if (i === 8 && (b % 8 === 1 || b % 8 === 5)) morse(at); return; }
    // Four steps down on tiptoe
    if (part && b % 4 === 1) { const down = { 8: 3, 10: 2, 12: 1, 14: 0 }[i]; if (down != null) pluck(semi(down, 220), t, .07, .16); }
    if (part && (i === 4 || i === 12)) dust(at, .045, .11, 6200, .8); else if (part > 1 && i % 4 === 3 && dice < .4) dust(t, .02, .05, 6800, 1);
    if (i === 0 && b % 2 === 0) { const all = TUNES[b % 8 / 2]; tune = dice < .22 && b ? null : all[Math.floor(Math.random() * all.length)]; }
    const hit = tune?.find(([k]) => k === n % 32); if (hit && dice > .1) { const f = semi(hit[1], 440); sing('sine', f, t, .085, .005, 1.7, bus); sing('sine', f * 3.98, t, .016, .003, .35, bus); }
  }
  /** Writes the next moment of the music. Out of sight, everything rests. */
  function pump() {
    if (ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (!wanted()) { next = 0; if (document.hidden && now - spoke > 3) ctx.suspend(); return; }
    low.frequency.setTargetAtTime(240 + tension * tension * 520, now, .8); drone.gain.setTargetAtTime(.09 + tension * .06, now, .8);
    if (next < now) next = now + .06;
    for (; next < now + .4; next += STEP) bar(step++, next);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) root.Sound.start(); fade(1.6, .6); });

  const play = (sound) => (...x) => { if (ready()) sound(...x); };
  root.Sound = {
    setOn(v) { on = v; if (!v && ctx) ctx.suspend(); else root.Sound.start(); },
    isOn: () => on,
    /** The music may begin. A browser allows that only after the first touch. */
    start() { if (music && !document.hidden) ready(); },
    setMusic(v) { if (v === music) return; music = v; root.Sound.start(); fade(1.2); },
    hasMusic: () => music,
    /** Silent while the microphone is open. */
    mute(v) { if (v === muted) return; muted = v; fade(1.2, .3); },
    /** From 0, nothing to fear, to 1, something is late. */
    mood(v) { tension = v; },
    // Before the microphone opens this stays very short, so it is not heard as speech
    key: play(() => { hiss(0, .5, .05, 2400, 2); tone(0, 1250, .1, .04, 1250, 'square'); }),
    over: play(() => { hiss(0, .5, .13, 1800); tone(.05, 900, .08, .07, 900, 'square'); }),
    type: play((n) => { for (let i = 0; i < Math.min(n, 5) * 5; i++) hiss(i * .03, .35, .02, 2600 + Math.random() * 1500, 3); }),
    cut: play(() => { hiss(0, .5, .13, 1100, .7); tone(.12, 150, .8, .16, 48); hiss(.12, .7, .05, 500); }),
    // The first of two taps
    arm: play(() => { tone(0, 520, .08, .07, 830, 'triangle'); hiss(0, .2, .02, 3800, 3); }),
    // The music stops for a moment. Then the bar lands: glass, something deep, and a chord that climbs with the multiplier. A critical runs up a whole scale.
    hit: play((step, crit) => {
      fade(1.4, crit > 1 ? 1.5 : .7);
      tone(0, 62, .55, .8, 26); for (let i = 0; i < 9 + step * 3; i++) { const f = 2300 + Math.random() * 4600; tone(.01 + Math.random() ** 2 * .34, f, .02 + Math.random() * .04, .08 + Math.random() * .22, f); }
      tone(0, 165, 1, .5, 36); tone(0, 320, .28, .12, 90, 'triangle'); hiss(0, .7, .16, 1200, .6); hiss(0, .3, .05, 5200, .8);
      [0, 2, 4].forEach((k, i) => bell(.06 + i * .07, note(step + k), .15));
      if (crit > 1) { const n = { 2: 6, 5: 11, 20: 20 }[crit]; tone(.3, 120, .9, .8, 28); hiss(.3, .8, .2, 900, .5); for (let i = 0; i < n; i++) bell(.3 + i * .05, note(step + i, 523), .10); shimmer(.35, Math.min(9, n)); }
    }),
    // Coins: thin metal, each one a little higher
    coin: play((i) => { const f = note(i % 12, 1046); tone(0, f, .05, .16, f, 'triangle'); tone(0, f * 2.41, .022, .09); }),
    clink: play(() => { const f = 2600 + Math.random() * 1500; tone(0, f, .035, .14); tone(0, f * 1.52, .02, .08); }),
    cash: play(() => { hiss(0, .4, .04, 2600, 2); hiss(.07, .5, .05, 1900, 2); [1568, 2093, 3136].forEach((f, i) => tone(.1 + i * .035, f, .07, .6, f)); }),
    zap: play((n) => { for (let i = 0; i < 4 + n * 2; i++) { hiss(i * .026, .32, .03, 1800 + Math.random() * 5200, 2); tone(i * .026, 90 + Math.random() * 700, .06, .03, 60, 'sawtooth'); } }),
    stamp: play(() => { tone(.1, 120, 1, .4, 34); hiss(.1, 1, .12, 420, .6); [523, 784, 1047].forEach((f, i) => tone(.3 + i * .09, f, .13, .5, f, 'triangle')); }),
    tear: play(() => { for (let i = 0; i < 9; i++) hiss(i * .028, .55, .05, 1500 + i * 330, 1.2); }),
    burn: play(() => { sweep(0, .7, 1, 1300, 260); tone(0, 95, .5, .5, 40); for (let i = 0; i < 26; i++) hiss(.04 + Math.random() * .95, .15 + Math.random() * .4, .02 + Math.random() * .03, 1800 + Math.random() * 4200, 5); }),
    whoosh: play(() => { sweep(0, .5, .42, 300, 2600); }),
    // A low hum that climbs until something gives
    charge: play((s) => { tone(0, 46, .5, s + .15, 190, 'sawtooth', true); tone(0, 180, .12, s + .1, 1500, 'triangle', true); sweep(0, .35, s + .1, 200, 4200, true); for (let i = 0; i < 14; i++) hiss(s * (i / 14) ** .6, .3, .03, 900 + i * 260, 4); }),
    boom: play(() => { tone(0, 150, 1.1, .75, 28); tone(0, 74, .7, .5, 30, 'triangle'); hiss(0, 1, .3, 700, .5); hiss(0, .8, .06, 4200, .8); for (let i = 0; i < 9; i++) hiss(.03 + i * .035, .3, .05, 2500 + Math.random() * 3000, 5); shimmer(.1, 7); }),
    rise: play(() => { sweep(0, .4, .5, 500, 5200, true); [392, 523, 659, 784, 988].forEach((f, i) => tone(i * .07, f, .12, .6, f, 'triangle')); }),
    slam: play(() => { tone(0, 130, 1.1, .4, 32); hiss(0, .9, .1, 480, .6); [262, 392, 523, 784].forEach((f) => tone(.03, f, .1, 1.3, f, 'triangle')); shimmer(.06, 9); }),
    thump: play(() => { tone(0, 120, .6, .16, 42); hiss(0, .35, .05, 700); }),
    no: play(() => { tone(0, 220, .2, .16, 150, 'square'); }),
  };
})(globalThis);
