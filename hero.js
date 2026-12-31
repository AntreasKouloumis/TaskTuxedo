// The Agent: a suit with nobody visible inside, what it can wear, and which achievements there are. No page here, so Node can test it.
(function (root) {
  const L = root.Logic, done = (s) => s.tasks.filter((t) => t.done && !t.gone).length;
  // `m` names a material of Doll and its colours. A thing without a price is won with a streak or an achievement.
  const items = [
    { id: 'fedora', slot: 'hat', name: 'Black Fedora', shape: 'fedora', m: ['cloth', '#23202e'], band: ['shiny', '#8a4df0'] },
    { id: 'nightcap', slot: 'hat', name: 'Nightcap', badge: 'awake', shape: 'cap', m: ['stripes', '#6d5bd0', '#e9e2ff', .35] },
    { id: 'top', slot: 'hat', name: 'Top Hat', price: 250, shape: 'top', m: ['cloth', '#1c1826'], band: ['shiny', '#e23b5a'] },
    { id: 'purple', slot: 'hat', name: 'Purple Fedora', price: 800, tier: 'rare', shape: 'fedora', m: ['cloth', '#6b2fd0'], band: ['gold'] },
    { id: 'steel', slot: 'hat', name: 'Bulletproof Bowler', badge: 'action', tier: 'epic', shape: 'bowler', m: ['metal', '#aeb8c6'], band: ['matt', '#1b1826'] },
    { id: 'gold', slot: 'hat', name: 'Golden Fedora', price: 2400, tier: 'epic', shape: 'fedora', m: ['gold'], band: ['shiny', '#1b1428'] },
    { id: 'round', slot: 'eyes', name: 'Round Shades', shape: 'round', m: ['shiny', '#0c0a12'], rim: ['metal'] },
    { id: 'hearts', slot: 'eyes', name: 'Heart Shades', price: 250, shape: 'hearts', m: ['shiny', '#ff3f86'], rim: ['gold'] },
    { id: 'three', slot: 'eyes', name: '3D Glasses', price: 800, tier: 'rare', shape: 'square', m: ['lit', '#ff2f45', .6], other: ['lit', '#19c8ff', .6], rim: ['matt', '#f5f2ff'] },
    { id: 'mirror', slot: 'eyes', name: 'Mirror Shades', badge: 'wanted', tier: 'rare', shape: 'square', m: ['lit', '#bcd4ff', .45], rim: ['metal'] },
    { id: 'laser', slot: 'eyes', name: 'Laser Visor', price: 2400, tier: 'epic', shape: 'visor', m: ['light', '#ff2347', 1.8], rim: ['shiny', '#15121d'] },
    { id: 'xray', slot: 'eyes', name: 'X-Ray Glasses', streak: 365, tier: 'epic', shape: 'spiral', m: ['light', '#54ffb0', 1.5], rim: ['gold'] },
    { id: 'black', slot: 'suit', name: 'Black Tuxedo', m: ['cloth', '#262233'], lapel: ['shiny', '#14111c'], bow: ['shiny', '#17131f'] },
    { id: 'bow', slot: 'suit', name: 'Purple Bow Tie', streak: 10, tier: 'rare', m: ['cloth', '#262233'], lapel: ['shiny', '#5b2fb0'], bow: ['lit', '#a05cff', .5] },
    { id: 'white', slot: 'suit', name: 'White Dinner Jacket', price: 250, m: ['cloth', '#f1ede4'], lapel: ['shiny', '#fffaf0'], bow: ['shiny', '#15121c'], legs: ['cloth', '#1c1826'] },
    { id: 'half', slot: 'suit', name: 'Half and Half', badge: 'double', tier: 'rare', m: ['cloth', '#211d2c'], other: ['cloth', '#f4f0e8'], lapel: ['shiny', '#8a4df0'], bow: ['shiny', '#e23b5a'] },
    { id: 'velvet', slot: 'suit', name: 'Red Velvet', price: 800, tier: 'rare', m: ['cloth', '#a3132f'], lapel: ['shiny', '#1a0a10'], bow: ['gold'], legs: ['cloth', '#1c1826'] },
    { id: 'galaxy', slot: 'suit', name: 'Starry Tuxedo', price: 2400, tier: 'epic', m: ['dots', '#1b1a5a', '#ffe9a8'], lapel: ['lit', '#6f7bff', .4], bow: ['gold'] },
    { id: 'invisible', slot: 'suit', name: 'Invisible Suit', streak: 1000, tier: 'epic', m: ['glass', '#cfd8ff', .14], lapel: ['glass', '#ffffff', .3], bow: ['lit', '#b98bff', .7], clear: true },
    { id: 'field', slot: 'radio', name: 'Field Radio', shape: 'radio', m: ['matt', '#2d2938'], light: '#a66bff' },
    { id: 'banana', slot: 'radio', name: 'Banana', price: 250, shape: 'banana', m: ['matt', '#ffd23f'] },
    { id: 'brick', slot: 'radio', name: 'Brick Phone', price: 800, tier: 'rare', shape: 'brick', m: ['matt', '#cfc7b4'], light: '#8dff6a' },
    { id: 'snooze', slot: 'radio', name: 'Stolen SNOOZE Radio', badge: 'zero', tier: 'epic', shape: 'radio', m: ['shiny', '#8c98a4'], light: '#ff4040' },
    { id: 'golden', slot: 'radio', name: 'Golden Walkie-Talkie', streak: 100, tier: 'epic', shape: 'radio', m: ['gold'], light: '#ff5ab4' },
    { id: 'dish', slot: 'radio', name: 'Satellite Dish', price: 2400, tier: 'epic', shape: 'dish', m: ['metal', '#e6ecf5'], light: '#58b4ff' },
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
    const { M, all, move, rotX, rotY, rotZ, grow } = D, mat = (m) => M[m[0]](...m.slice(1)), breath = Math.sin(D.t * 2), hop = win * Math.abs(Math.sin(D.t * 7)) * .16, black = M.shiny('#131019'), white = M.matt('#f6f2ff'), cloth = mat(suit.m), side = (s) => (s > 0 && suit.other ? mat(suit.other) : cloth), legs = suit.legs ? mat(suit.legs) : null;
    // A radar for a floor
    D.turn([0, -1.38, 0], [[0, .08], [.82, .08], [.88, .04], [.86, -.06], [.74, -.1], [0, -.1]], M.shiny('#1a1230')); for (const r of [.8, .52]) D.ring([0, -1.295, 0], r, .012, M.light('#8a4df0', 1.4)); { const a = D.calm ? .6 : D.t * 1.7; D.rod([[0, -1.29, 0], [Math.cos(a) * .78, -1.29, Math.sin(a) * .78]], .013, M.light('#e0ccff', 1.8)); }
    D.group(move(0, hop, 0), () => {
      D.pair((s) => { D.rod([[s * .17, -.42, 0], [s * .19, -.8, .02], [s * .2, -1.16, 0]], .145, legs || side(s)); D.ball([s * .21, -1.21, .1], [.15, .09, .24], suit.clear ? M.glass('#cfd8ff', .2) : black); });
      D.group(all(move(0, breath * .012 - sad * .05, 0), rotX(sad * 9)), () => {
        // Jacket: two halves that meet at the buttons
        D.pair((s) => { D.ball([s * .17, .0, 0], [.29, .5, .29], side(s)); D.ball([s * .2, -.38, 0], [.26, .26, .27], side(s)); D.ball([s * .34, .26, 0], [.2, .18, .19], side(s)); });
        if (!suit.clear) { D.ball([0, .2, .17], [.15, .27, .155], white); D.pair((s) => D.rod([[s * .15, .42, .2], [s * .17, .2, .28], [s * .05, -.06, .305]], .042, mat(suit.lapel))); D.ball([0, .14, .325], [.02, .02, .015], black); D.ball([0, .02, .325], [.02, .02, .015], black); D.ball([.01, -.16, .315], [.028, .028, .02], M.gold()); } else D.pair((s) => D.rod([[s * .15, .42, .2], [s * .17, .2, .28], [s * .05, -.06, .305]], .03, mat(suit.lapel)));
        D.ring([0, .47, .0], .17, .05, suit.clear ? M.glass('#ffffff', .35) : white, rotX(8)); if (!suit.clear) D.ball([0, .45, 0], [.15, .03, .15], M.matt('#0b0910'));
        D.group(all(move(0, .4, .24), rotZ(Math.sin(D.t * 3) * win * 20)), () => { D.pair((s) => D.ball([s * .11, 0, 0], [.105, .078, .045], mat(suit.bow), rotZ(s * 10))); D.ball([0, 0, .02], .045, mat(suit.bow)); });
        // One hand on the hip, the other holds the radio
        D.rod([[-.42, .24, 0], [-.7, -.06, .04], [-.44, -.3, .18]], .11, side(-1)); D.ball([-.4, -.33, .22], .11, white);
        const up = win * .28 - sad * .2, hand = [.66, .2 + up, .26]; D.rod([[.42, .24, 0], [.68, -.08 + up * .4, .1], [.67, .12 + up, .24]], .11, side(1)); D.ball(hand, .115, white);
        D.group(all(move(hand[0], hand[1] + .1, hand[2] + .05), rotZ(-10), rotY(-16)), () => {
          const lamp = radio.light && M.light(radio.light, 1.3 + Math.max(0, Math.sin(D.t * 5)) * .8);
          if (radio.shape === 'banana') { D.rod([[-.02, -.2, 0], [.06, .02, 0], [.05, .24, 0], [-.04, .42, 0]], .075, mat(radio.m)); D.ball([-.055, .47, 0], [.03, .05, .03], M.matt('#6a4a1a')); D.ball([-.03, -.25, 0], .045, M.matt('#6a4a1a')); return; }
          const w = radio.shape === 'brick' ? .24 : .22, h = radio.shape === 'brick' ? .52 : .42; D.box([0, .12, 0], [w, h, .13], mat(radio.m), grow(1), .04, .025); D.box([0, .24, .066], [w * .68, .1, .015], lamp, grow(1), .015, .005); for (let i = 0; i < 3; i++) D.box([0, .11 - i * .045, .067], [w * .6, .016, .012], black, grow(1), .006, .003);
          if (radio.shape === 'dish') { D.rod([[0, .3, 0], [0, .46, 0]], .02, M.metal()); D.group(all(move(0, .52, 0), rotY(D.calm ? 20 : Math.sin(D.t * 1.3) * 60), rotX(58)), () => { D.turn([0, 0, 0], [[0, 0], [.16, .05], [.25, .15], [.235, .16], [.14, .07], [0, .025]], mat(radio.m)); D.rod([[0, .02, 0], [0, .2, 0]], .012, M.metal()); D.ball([0, .22, 0], .03, lamp); }); }
          else { D.rod([[-w * .3, .32, 0], [-w * .3, radio.shape === 'brick' ? .62 : .56, 0]], .02, black); D.ball([-w * .3, radio.shape === 'brick' ? .64 : .58, 0], .034, lamp); D.ball([w * .28, .34, 0], [.03, .04, .03], black); }
        });
      });
      // Nobody is here. Only the glasses and the hat, which hang in the air
      const lift = breath * .018 - sad * .1;
      D.group(all(move(0, .76 + lift, .2), rotX(sad * 14)), () => {
        const rim = mat(eyes.rim); D.rod([[-.07, .02, .1], [0, .035, .12], [.07, .02, .1]], .016, rim); D.pair((s) => D.rod([[s * .28, .02, .06], [s * .31, .03, -.1], [s * .29, -.02, -.32]], .015, rim));
        if (eyes.shape === 'visor') { D.ball([0, 0, .02], [.33, .085, .13], rim); D.ball([(D.calm ? 0 : Math.sin(D.t * 2.6)) * .2, 0, .115], [.09, .04, .045], mat(eyes.m)); return; }
        D.pair((s) => D.group(all(move(s * .165, 0, .09), rotY(s * 12)), () => {
          const glass = mat(s > 0 && eyes.other ? eyes.other : eyes.m);
          if (eyes.shape === 'square') { D.box([0, 0, 0], [.27, .2, .04], rim, grow(1), .05, .015); D.box([0, 0, .015], [.22, .15, .04], glass, grow(1), .035, .015); }
          else if (eyes.shape === 'hearts') { D.pair((k) => D.ball([k * .055, .035, 0], [.085, .08, .035], glass)); D.cone([0, .03, 0], .125, .17, glass, all(rotX(180), grow(1, 1, .28))); }
          else { D.ball([0, 0, 0], [.13, .13, .03], eyes.shape === 'spiral' ? M.matt('#0d1f1a') : glass); D.ring([0, 0, 0], .13, .02, rim, rotX(90)); if (eyes.shape === 'spiral') for (const r of [.085, .045]) D.ring([0, 0, .03], r, .011, glass, rotX(90)); }
        }));
      });
      D.group(all(move(0, 1.0 + lift * 1.3 + win * .12 * (1 + Math.sin(D.t * 7)), 0), rotZ(-7 - win * 12 * Math.sin(D.t * 7)), rotX(sad * 20 - 5)), () => {
        const h = mat(hat.m), band = hat.band && mat(hat.band);
        if (hat.shape === 'fedora') { D.turn([0, 0, 0], [[0, .02], [.3, .02], [.47, .0], [.5, .03], [.47, -.015], [.3, -.02], [0, -.02]], h); D.turn([0, 0, 0], [[.31, 0], [.31, .1], [.28, .27], [.22, .335], [.1, .3], [0, .28]], h, grow(1), false, 1.12); D.ring([0, .055, 0], .315, .032, band, grow(1, 1, 1.12)); }
        if (hat.shape === 'top') { D.turn([0, 0, 0], [[0, .02], [.3, .02], [.44, .01], [.47, .05], [.44, -.02], [0, -.02]], h); D.turn([0, 0, 0], [[.28, 0], [.27, .2], [.3, .44], [.28, .46], [0, .46]], h); D.ring([0, .055, 0], .285, .035, band); }
        if (hat.shape === 'bowler') { D.turn([0, 0, 0], [[0, .02], [.28, .02], [.42, .015], [.45, .06], [.41, -.015], [0, -.02]], h); D.turn([0, .02, 0], [[.31, 0], [.31, .1], [.26, .22], [.15, .3], [0, .32]], h); D.ring([0, .06, 0], .315, .03, band); for (const a of [.4, 1.5, 2.4]) D.ball([Math.cos(a) * .29, .17, Math.sin(a) * .29], .035, M.matt('#3b4048')); }
        if (hat.shape === 'cap') { D.ring([0, .02, 0], .3, .06, M.matt('#ffffff')); D.ball([0, .1, 0], [.3, .22, .3], h); D.rod([[0, .22, 0], [.16, .4, 0], [.38, .34, .04], [.46, .16, .06]], .1, h); D.ball([.47, .08, .06], .09, M.matt('#ffffff')); }
      });
    });
  }
  root.Hero = {
    name: 'The Agent', color: '#a66bff', ink: '#12071f', night: '#0b0716', low: '#3a1a86', coin: 'actions', goal: 'Status Quo below 50%, or everything due today done.', view: { at: [0, .03], zoom: .9 }, small: { zoom: 2.2, at: [0, .84] },
    slots: [{ id: 'hat', name: 'Hats', view: { at: [0, 1.05], zoom: 2.3 } }, { id: 'eyes', name: 'Glasses', view: { at: [0, .78], zoom: 2.9 } }, { id: 'suit', name: 'Tuxedos', view: { at: [0, -.1], zoom: 1.35 } }, { id: 'radio', name: 'Radios', view: { at: [.66, .42], zoom: 2.7 } }],
    items, badges, earned: L.points, daily: L.daily, figure, freeze: { name: 'Alibi', a: 'an', price: 60, how: 'SNOOZE cannot prove you were gone.' },
    heat: { name: 'Surveillance Map', colors: ['#3b1f78', '#6a35c9', '#9a5cff', '#d9baff'], miss: '#1a0508' },
    day(s, day, q) { const n = L.dayOf(s, day).done, { quo } = L.daily(s).of(day), end = `Status Quo ${Math.round(quo)}%`; return q.kind === 'miss' && !n ? 'no activity on record' : `${end}, ${n} finished`; },
  };
})(globalThis);
if (typeof module !== 'undefined') module.exports = globalThis.Hero;
