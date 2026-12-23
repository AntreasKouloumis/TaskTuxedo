// Every sound is generated here. No samples, so nothing to license.
(function (root) {
  let ctx, out, noise, on = true;
  function ready() {
    if (!on) return false;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      out = ctx.createGain(); out.gain.value = .6; out.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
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
  const play = (sound) => (...x) => { if (ready()) sound(...x); };
  root.Sound = {
    setOn(v) { on = v; if (!v && ctx) ctx.suspend(); },
    isOn: () => on,
    // Before the microphone opens this stays very short, so it is not heard as speech
    key: play(() => { hiss(0, .5, .05, 2400, 2); tone(0, 1250, .1, .04, 1250, 'square'); }),
    over: play(() => { hiss(0, .5, .13, 1800); tone(.05, 900, .08, .07, 900, 'square'); }),
    type: play((n) => { for (let i = 0; i < Math.min(n, 5) * 5; i++) hiss(i * .03, .35, .02, 2600 + Math.random() * 1500, 3); }),
    cut: play(() => { hiss(0, .5, .13, 1100, .7); tone(.12, 150, .8, .16, 48); hiss(.12, .7, .05, 500); }),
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
