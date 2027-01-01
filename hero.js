// The Agent: a big head in a tuxedo, what it can wear, and which achievements there are. No page here, so Node can test it.
(function (root) {
  const L = root.Logic, done = (s) => s.tasks.filter((t) => t.done && !t.gone).length;
  // `m` names a material of Doll and its colours. A thing without a price is won with a streak or an achievement.
  const items = [
    { id: 'fedora', slot: 'hat', name: 'Black Fedora', shape: 'fedora', m: ['cloth', '#2f2848'], band: ['shiny', '#8a4df0'] },
    { id: 'nightcap', slot: 'hat', name: 'Nightcap', badge: 'awake', shape: 'cap', m: ['stripes', '#6d5bd0', '#e9e2ff', .35] },
    { id: 'top', slot: 'hat', name: 'Top Hat', price: 250, shape: 'top', m: ['cloth', '#332c4c'], band: ['shiny', '#e23b5a'] },
    { id: 'purple', slot: 'hat', name: 'Purple Fedora', price: 800, tier: 'rare', shape: 'fedora', m: ['cloth', '#6b2fd0'], band: ['gold'] },
    { id: 'steel', slot: 'hat', name: 'Bulletproof Bowler', badge: 'action', tier: 'epic', shape: 'bowler', m: ['metal', '#aeb8c6'], band: ['matt', '#1b1826'] },
    { id: 'gold', slot: 'hat', name: 'Golden Fedora', price: 2400, tier: 'epic', shape: 'fedora', m: ['gold'], band: ['shiny', '#1b1428'] },
    { id: 'round', slot: 'eyes', name: 'Black Shades', shape: 'way', m: ['shiny', '#0d0a16'], rim: ['shiny', '#1a1526'] },
    { id: 'hearts', slot: 'eyes', name: 'Heart Shades', price: 250, shape: 'hearts', m: ['shiny', '#ff3f86'], rim: ['gold'] },
    { id: 'three', slot: 'eyes', name: '3D Glasses', price: 800, tier: 'rare', shape: 'square', m: ['lit', '#ff2f45', .6], other: ['lit', '#19c8ff', .6], rim: ['matt', '#f5f2ff'] },
    { id: 'mirror', slot: 'eyes', name: 'Mirror Shades', badge: 'wanted', tier: 'rare', shape: 'square', m: ['lit', '#bcd4ff', .45], rim: ['metal'] },
    { id: 'laser', slot: 'eyes', name: 'Laser Visor', price: 2400, tier: 'epic', shape: 'visor', m: ['light', '#ff2347', 1.8], rim: ['shiny', '#15121d'] },
    { id: 'xray', slot: 'eyes', name: 'X-Ray Glasses', streak: 365, tier: 'epic', shape: 'spiral', m: ['light', '#54ffb0', 1.5], rim: ['gold'] },
    { id: 'black', slot: 'suit', name: 'Black Tuxedo', m: ['cloth', '#2f2848'], lapel: ['shiny', '#120e1e'], bow: ['shiny', '#120e1e'], legs: ['cloth', '#1f1a30'] },
    { id: 'bow', slot: 'suit', name: 'Purple Bow Tie', streak: 10, tier: 'rare', legs: ['cloth', '#1f1a30'], m: ['cloth', '#2f2848'], lapel: ['shiny', '#5b2fb0'], bow: ['lit', '#a05cff', .5] },
    { id: 'white', slot: 'suit', name: 'White Dinner Jacket', price: 250, m: ['cloth', '#f1ede4'], lapel: ['shiny', '#fffaf0'], bow: ['shiny', '#15121c'], legs: ['cloth', '#1c1826'] },
    { id: 'half', slot: 'suit', name: 'Half and Half', badge: 'double', tier: 'rare', m: ['cloth', '#332c4c'], other: ['cloth', '#f4f0e8'], lapel: ['shiny', '#8a4df0'], bow: ['shiny', '#e23b5a'] },
    { id: 'velvet', slot: 'suit', name: 'Red Velvet', price: 800, tier: 'rare', m: ['cloth', '#a3132f'], lapel: ['shiny', '#1a0a10'], bow: ['gold'], legs: ['cloth', '#1c1826'] },
    { id: 'galaxy', slot: 'suit', name: 'Starry Tuxedo', price: 2400, tier: 'epic', m: ['dots', '#1b1a5a', '#ffe9a8'], lapel: ['lit', '#6f7bff', .4], bow: ['gold'] },
    { id: 'invisible', slot: 'suit', name: 'Invisible Suit', streak: 1000, tier: 'epic', m: ['glass', '#cfd8ff', .14], lapel: ['glass', '#ffffff', .3], bow: ['lit', '#b98bff', .7], clear: true },
    { id: 'field', slot: 'radio', name: 'Field Radio', shape: 'radio', m: ['matt', '#2d2938'], light: '#a66bff' },
    { id: 'banana', slot: 'radio', name: 'Banana', price: 250, shape: 'banana', m: ['matt', '#ffd23f'] },
    { id: 'brick', slot: 'radio', name: 'Brick Phone', price: 800, tier: 'rare', shape: 'brick', m: ['matt', '#cfc7b4'], light: '#8dff6a' },
    { id: 'snooze', slot: 'radio', name: 'Stolen SNOOZE Radio', badge: 'zero', tier: 'epic', shape: 'radio', m: ['shiny', '#8c98a4'], light: '#ff4040' },
    { id: 'golden', slot: 'radio', name: 'Golden Walkie-Talkie', streak: 100, tier: 'epic', shape: 'radio', m: ['gold'], light: '#ff5ab4' },
    { id: 'dish', slot: 'radio', name: 'Satellite Dish', price: 2400, tier: 'epic', shape: 'dish', m: ['metal', '#e6ecf5'], light: '#58b4ff', view: { at: [.66, .55], zoom: 1.7 } },
  ];
  const pair = (s) => { const secret = new Set(), gold = new Set(); for (const t of s.tasks) if (t.done && !t.gone && t.secret) (t.gold ? gold : secret).add(L.dayKey(t.done)); return [...gold].some((d) => secret.has(d)); };
  const badges = [
    { id: 'awake', name: 'Sleeper Awake', how: 'Finish your first objective.', pay: 20, test: (s) => done(s) >= 1 },
    { id: 'zero', name: 'Zero Chance', how: 'Push the Status Quo to 0% in one day.', pay: 100, test: (s, c) => c.daily.of(c.today).quo <= 0 || Object.values(s.game.days).some((v) => v >= 101) },
    { id: 'double', name: 'Double Agent', how: 'Finish the Secret and the Golden one in one day.', pay: 100, test: pair },
    { id: 'wanted', name: 'Most Wanted', how: 'Finish 100 objectives.', pay: 200, test: (s) => done(s) >= 100 },
    { id: 'action', name: 'Man of Action', how: 'Earn 1,000 actions.', pay: 300, test: (s) => L.points(s) >= 1000 },
  ];

  function figure(D, { hat, eyes, suit, radio }, { win = 0, sad = 0 }) {
    const { M, all, move, rotX, rotY, rotZ, grow } = D, mat = (m) => M[m[0]](...m.slice(1)), breath = Math.sin(D.t * 2), hop = win * Math.abs(Math.sin(D.t * 7)) * .16, black = M.shiny('#17131f'), white = M.cloth('#f6f2ff'), cloth = mat(suit.m), side = (s) => (s > 0 && suit.other ? mat(suit.other) : cloth), legs = suit.legs ? mat(suit.legs) : null, skin = M.skin('#eeb08a', '#dd7a5c'), hair = M.shiny('#1b1620', '#3a2f48');
    // A radar for a floor
    D.turn([0, -1.38, 0], [[0, .08], [.82, .08], [.88, .04], [.86, -.06], [.74, -.1], [0, -.1]], M.shiny('#1a1230')); for (const r of [.8, .52]) D.ring([0, -1.295, 0], r, .012, M.light('#8a4df0', 1.4)); { const a = D.calm ? .6 : D.t * 1.7; D.rod([[0, -1.29, 0], [Math.cos(a) * .78, -1.29, Math.sin(a) * .78]], .013, M.light('#e0ccff', 1.8)); }
    D.group(move(0, hop, 0), () => {
      // Short legs in sharp trousers, and shoes that shine
      D.pair((s) => { D.clay('trousers', (c) => c.blend(.05, c.limb(.16, -.48, 0, .185, .20, -.84, .02, .135), c.limb(.20, -.84, .02, .135, .21, -1.10, .03, .145)), legs || side(s), grow(s, 1, 1)); D.clay('shoe', (c) => c.blend(.02, c.cut(.015, c.blend(.06, c.egg(.255, -1.16, .20, .125, .085, .24, [0, 14, 0]), c.egg(.215, -1.12, -.02, .135, .11, .15)), c.block(0, -1.40, 0, 1, .185, 1, .01)), c.block(.225, -1.205, -.06, .11, .025, .09, .02, [0, 14, 0])), suit.clear ? M.glass('#cfd8ff', .2) : black, grow(s, 1, 1)); });
      D.group(all(move(0, breath * .012 - sad * .05, 0), rotX(sad * 9)), () => {
        // The jacket: two halves, broad above and narrow below
        const coat = (c) => c.cut(.018, c.blend(.07, c.egg(0, .07, -.01, .50, .27, .28), c.egg(0, -.18, .0, .385, .30, .25), c.egg(.46, .15, -.02, .185, .155, .18), c.limb(.10, -.30, .01, .245, .145, -.55, .02, .235)), c.block(-1, 0, 0, .995, 2, 2, .001), c.egg(0, .14, .40, .155, .44, .22), c.egg(0, -.80, .32, .11, .30, .3), c.block(0, -1.67, 0, 2, 1, 2, .01));
        D.pair((s) => D.clay('jacket', coat, side(s), grow(s, 1, 1)));
        if (!suit.clear) D.clay('shirt', (c) => c.blend(.1, c.egg(0, .06, .05, .30, .36, .235), c.egg(0, .24, .06, .22, .12, .20)), white);
        D.pair((s) => D.clay('lapel', (c) => c.patch(coat(c), .026, c.block(.225, .150, .5, .092, .115, .5, .012, [0, 0, -16]), c.block(.128, -.075, .5, .060, .20, .5, .012, [0, 0, -24])), mat(suit.lapel), grow(s, 1, 1), .026));
        if (!suit.clear) { for (const y of [.06, -.06]) D.ball([0, y, .295], [.022, .022, .014], black); D.ball([.012, -.27, .285], [.032, .032, .02], M.gold()); D.clay('square', (c) => c.blend(.01, c.limb(.285, .035, .27, .026, .275, .115, .285, .008), c.limb(.325, .035, .255, .026, .345, .105, .262, .008), c.limb(.30, .03, .27, .03, .315, .09, .285, .012)), M.cloth('#ffffff'), grow(1), .022); }
        D.group(all(move(0, .215, .33), rotZ(Math.sin(D.t * 3) * win * 20), rotX(-14)), () => { D.pair((s) => D.clay('bow', (c) => c.blend(.03, c.egg(.115, 0, 0, .075, .085, .05), c.egg(.06, 0, 0, .06, .045, .04)), mat(suit.bow), grow(s, 1, 1), .026)); D.ball([0, 0, .03], [.045, .05, .035], mat(suit.bow)); });
        // One hand is a pistol. The other one holds the gadget, the wrong way up
        const sleeve = (s, [a, b]) => D.clay('sleeve' + s + a, (c) => c.blend(.07, c.limb(s * .50, .12, 0, .16, ...a, .13), c.limb(...a, .125, ...b, .125)), side(s)), cuff = (p, turn) => { D.ring(p, .105, .035, suit.clear ? M.glass('#ffffff', .35) : white, turn); D.ball(p, [.1, .1, .1], suit.clear ? M.glass('#ffffff', .2) : white); };
        if (win < .25) { sleeve(-1, [[-.78, -.24, .06], [-.45, -.17, .38]]); cuff([-.395, -.155, .405], all(rotZ(-82), rotX(14))); D.fist([-.215, -.13, .435], -1, skin, all(rotZ(-80), rotX(4)), .92); }
        // A win makes him tip his hat
        else { sleeve(-1, [[-.90, .18, .12], [-.66, .56, .30]]); cuff([-.635, .61, .315], all(rotZ(-26), rotX(20))); D.fist([-.57, .745 + win * .03, .35], -1, skin, all(rotZ(-24), rotX(10)), .92); }
        const up = win * .12 - sad * .2; D.group(move(0, up, 0), () => { sleeve(1, [[.78, -.22, .10], [.70, .04, .38]]); cuff([.69, .06, .40], all(rotZ(8), rotX(40))); D.fist([.69, .20, .46], 1, skin, rotX(-16), .98);
          D.group(all(move(.69, .20, .50), rotX(-10), all(rotZ(-9), grow(1.22)), move(0, radio.shape === 'banana' ? -.06 : .02, .0)), () => {
          const lamp = radio.light && M.light(radio.light, 1.3 + Math.max(0, Math.sin(D.t * 5)) * .8);
          if (radio.shape === 'banana') { D.rod([[-.02, -.2, 0], [.06, .02, 0], [.05, .24, 0], [-.04, .42, 0]], .075, mat(radio.m)); D.ball([-.055, .47, 0], [.03, .05, .03], M.matt('#6a4a1a')); D.ball([-.03, -.25, 0], .045, M.matt('#6a4a1a')); return; }
          const w = radio.shape === 'brick' ? .24 : .22, h = radio.shape === 'brick' ? .52 : .42; D.box([0, .12, 0], [w, h, .13], mat(radio.m), grow(1), .04, .025); D.box([0, .24, .066], [w * .68, .1, .015], lamp, grow(1), .015, .005); for (let i = 0; i < 3; i++) D.box([0, .17 - i * .03, .067], [w * .6, .016, .012], black, grow(1), .006, .003);
          if (radio.shape === 'dish') { D.rod([[0, .3, 0], [0, .46, 0]], .02, M.metal()); D.group(all(move(0, .52, 0), rotY(D.calm ? 20 : Math.sin(D.t * 1.3) * 60), rotX(58)), () => { D.turn([0, 0, 0], [[0, 0], [.16, .05], [.25, .15], [.235, .16], [.14, .07], [0, .025]], mat(radio.m)); D.rod([[0, .02, 0], [0, .2, 0]], .012, M.metal()); D.ball([0, .22, 0], .03, lamp); }); }
          else { D.rod([[-w * .3, .32, 0], [-w * .3, radio.shape === 'brick' ? .62 : .56, 0]], .02, black); D.ball([-w * .3, radio.shape === 'brick' ? .64 : .58, 0], .034, lamp); D.ball([w * .28, .34, 0], [.03, .04, .03], black); }
          }); });
      });
      // Every hair in place, and one brow that knows better
      D.group(all(move(0, .56 + breath * .014 - sad * .08, .05), rotX(sad * 14 - win * 6), rotZ(-3 + Math.sin(D.t * .8) * 2), rotY(Math.sin(D.t * .6) * 5)), () => {
        D.face('agent', skin, { jaw: .285, chin: .145, long: .035, nose: .066, brow: .046, ears: 1.05, cheeks: .10, more: (c) => [c.both(c.egg(.045, -.385, .275, .055, .050, .050))] });
        const cool = win < .2 && sad < .3; D.pair((s) => D.eye([s * .155, .045, .33], s, { r: .080, iris: '#3b6fd0', mad: .35 - sad, skin, shut: win > .2 && s < 0 }));
        D.brows(hair, { mad: .55 - sad * 1.4, thick: .036, lift: [.02, .075 - sad * .07], at: [.16, .165], z: .352 });
        if (cool) D.rod([[-.085, -.222, .342], [-.02, -.226, .362], [.055, -.208, .356], [.115, -.172, .325]], .0165, M.matt('#5a2018')); else D.mouth([.01, -.215, .345], { wide: .11, smile: sad > .3 ? -.7 : .8, open: win > .2 ? .7 : 0 });
        D.clay('slick', (c) => c.blend(.03, c.cut(.02, c.egg(0, .12, -.06, .435, .395, .41), c.egg(0, -.10, .30, .375, .40, .36), c.egg(0, -.40, -.1, .5, .30, .5)), c.both(c.block(.392, .03, .05, .030, .12, .055, .025, [0, 0, 4]))), hair, grow(1), .034);
        D.group(all(move(0, .032, .345), rotX(2)), () => {
          const rim = mat(eyes.rim); D.rod([[-.07, .02, .13], [0, .04, .155], [.07, .02, .13]], .016, rim); D.pair((s) => D.rod([[s * .27, .02, .07], [s * .40, .05, -.10], [s * .43, .06, -.34]], .015, rim));
          if (eyes.shape === 'visor') { D.group(move(0, .045, -.315), () => { const band = (c, high, tall) => c.patch(c.egg(0, .05, .0, .415, .42, .405), high, c.block(0, .045, .32, .5, tall, .36, .03)); D.clay('visor', (c) => band(c, .045, .095), rim, grow(1), .03); D.clay('slit', (c) => band(c, .062, .038), M.matt('#3a0610'), grow(1), .026); const a = (D.calm ? .12 : Math.sin(D.t * 2.6) * .62); D.ball([Math.sin(a) * .46, .045, Math.cos(a) * .45], [.10, .034, .03], mat(eyes.m), rotY(a * 57.3)); }); return; }
          D.group(grow(1), () => {
        D.pair((s) => D.group(all(move(s * .165, 0, .09), rotY(s * 12)), () => {
          const glass = mat(s > 0 && eyes.other ? eyes.other : eyes.m);
          if (eyes.shape === 'square') { D.box([0, 0, 0], [.27, .2, .04], rim, grow(1), .05, .015); D.box([0, 0, .015], [.22, .15, .04], glass, grow(1), .035, .015); }
          else if (eyes.shape === 'hearts') D.clay('heart', (c) => c.blend(.012, c.limb(-.062, .035, 0, .070, 0, -.10, 0, .012), c.limb(.062, .035, 0, .070, 0, -.10, 0, .012)), glass, grow(1.25, 1.3, .7), .018);
          else if (eyes.shape === 'way') { const shape = (c, g, z) => c.cut(.012, c.block(0, -.005, z, .128 - g, .092 - g, .020, .055 - g * .5), c.block(0, .175 - g, z, 1, .09, 1, .01, [0, 0, 5])); D.clay('frame', (c) => c.cut(.006, shape(c, 0, 0), c.block(0, -.008, .03, .100, .066, .022, .045)), rim, grow(s * 1.08, 1.08, 1.3), .022); D.clay('lens', (c) => c.egg(0, -.008, -.02, .106, .074, .040), glass, grow(s * 1.08, 1.08, 1.3), .024); D.box([-.045, .022, .030], [.060, .014, .004], M.light('#cdbcff', .9), rotZ(28), .006, .002); D.box([-.012, .012, .030], [.040, .010, .004], M.light('#cdbcff', .7), rotZ(28), .004, .002); }
          else { D.ball([0, 0, 0], [.13, .13, .03], eyes.shape === 'spiral' ? M.matt('#0d1f1a') : glass); D.ring([0, 0, 0], .13, .02, rim, rotX(90)); if (eyes.shape === 'spiral') for (const r of [.085, .045]) D.ring([0, 0, .03], r, .011, glass, rotX(90)); }
        }));
          });
        });
        D.group(all(move(.01, .30 + win * .14 * (1 + Math.sin(D.t * 7)), -.045), rotZ(-9 - win * 10 * Math.sin(D.t * 7)), rotX(hat.shape === 'fedora' ? -7 : -12), grow(1.24)), () => {
        const h = mat(hat.m), band = hat.band && mat(hat.band);
        if (hat.shape === 'fedora') { D.sheet('snapbrim', (u, v) => { const a = u * Math.PI * 2, w = v * Math.PI * 2, r = .415 + .125 * Math.cos(w), x = Math.cos(a) * r * .97, z = Math.sin(a) * r * 1.02 + .02; return [x, .024 * Math.sin(w) + (z > 0 ? -z * z * .30 : z * z * .20) + x * x * .26, z, 0, 0]; }, h, grow(1), 72, 16);
          D.clay('crown', (c) => c.cut(.035, c.blend(.05, c.egg(0, .10, 0, .318, .30, .365), c.block(0, .07, 0, .285, .10, .33, .09)), c.block(0, -.52, 0, 1, .5, 1, .01), c.egg(0, .46, -.02, .075, .17, .34, [-5, 0, 0]), c.both(c.egg(.245, .36, .285, .11, .21, .15, [0, 0, 12]))), h, grow(1), .030); D.clay('band', (c) => c.patch(c.blend(.05, c.egg(0, .10, 0, .318, .30, .365), c.block(0, .07, 0, .285, .10, .33, .09)), .014, c.block(0, .075, 0, 1, .042, 1, .008)), band, grow(1), .028); }
        if (hat.shape === 'top') { D.turn([0, 0, 0], [[0, .02], [.3, .02], [.44, .01], [.47, .05], [.44, -.02], [0, -.02]], h); D.turn([0, 0, 0], [[.28, 0], [.27, .2], [.3, .44], [.28, .46], [0, .46]], h); D.ring([0, .055, 0], .285, .035, band); }
        if (hat.shape === 'bowler') { D.turn([0, 0, 0], [[0, .02], [.28, .02], [.42, .015], [.45, .06], [.41, -.015], [0, -.02]], h); D.turn([0, .02, 0], [[.31, 0], [.31, .1], [.26, .22], [.15, .3], [0, .32]], h); D.ring([0, .06, 0], .315, .03, band); for (const a of [.4, 1.5, 2.4]) D.ball([Math.cos(a) * .29, .17, Math.sin(a) * .29], .035, M.matt('#3b4048')); }
        if (hat.shape === 'cap') { D.ring([0, .02, 0], .3, .06, M.matt('#ffffff')); D.ball([0, .1, 0], [.3, .22, .3], h); D.rod([[0, .22, 0], [.16, .4, 0], [.38, .34, .04], [.46, .16, .06]], .1, h); D.ball([.47, .08, .06], .09, M.matt('#ffffff')); }
        });
      });
    });
  }
  root.Hero = {
    name: 'The Agent', color: '#a66bff', ink: '#12071f', night: '#0b0716', low: '#3a1a86', coin: 'actions', goal: 'Status Quo below 50%, or everything due today done.', view: { at: [0, .03], zoom: .9 }, small: { zoom: 1.95, at: [0, .66] },
    slots: [{ id: 'hat', name: 'Hats', view: { at: [0, .86], zoom: 1.9 } }, { id: 'eyes', name: 'Glasses', view: { at: [0, .56], zoom: 2.5 } }, { id: 'suit', name: 'Tuxedos', view: { at: [0, -.1], zoom: 1.35 } }, { id: 'radio', name: 'Radios', view: { at: [.66, .44], zoom: 2.0 } }],
    items, badges, earned: L.points, daily: L.daily, figure, freeze: { name: 'Alibi', a: 'an', price: 60, how: 'SNOOZE cannot prove you were gone.' },
    heat: { name: 'Surveillance Map', colors: ['#3b1f78', '#6a35c9', '#9a5cff', '#d9baff'], miss: '#1a0508' },
    day(s, day, q) { const n = L.dayOf(s, day).done, { quo } = L.daily(s).of(day), end = `Status Quo ${Math.round(quo)}%`; return q.kind === 'miss' && !n ? 'no activity on record' : `${end}, ${n} finished`; },
  };
})(globalThis);
if (typeof module !== 'undefined') module.exports = globalThis.Hero;
