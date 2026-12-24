// A small 3D renderer. One unit is one CSS pixel at depth 0, and the camera sits EYE pixels in front of the page,
// so a mesh and the text on it get the same matrix and stay glued together.
(function (root) {
  const EYE = 820;
  // ---- Matrices, column by column like in CSS. x runs right, y down, z toward you. ----
  const mul = (a, b) => {
    const o = new Array(16);
    for (let c = 0; c < 16; c += 4) for (let r = 0; r < 4; r++) o[c + r] = a[r] * b[c] + a[r + 4] * b[c + 1] + a[r + 8] * b[c + 2] + a[r + 12] * b[c + 3];
    return o;
  };
  const move = (x, y, z = 0) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
  const grow = (x, y = x, z = x) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];
  const D = Math.PI / 180;
  const rotX = (a) => { const c = Math.cos(a * D), s = Math.sin(a * D); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; };
  const rotY = (a) => { const c = Math.cos(a * D), s = Math.sin(a * D); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; };
  const rotZ = (a) => { const c = Math.cos(a * D), s = Math.sin(a * D); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; };
  const all = (...m) => m.reduce(mul);

  // ---- Shapes ----
  /** A convex outline with round corners, as points that know which way is out. */
  function round(corners, radius, steps = 5) {
    const n = corners.length, out = [];
    corners.forEach((b, i) => {
      const a = corners[(i + n - 1) % n], c = corners[(i + 1) % n], r = Math.max(.01, b[2] ?? radius);
      const ua = [a[0] - b[0], a[1] - b[1]], uc = [c[0] - b[0], c[1] - b[1]], la = Math.hypot(...ua), lc = Math.hypot(...uc);
      ua[0] /= la; ua[1] /= la; uc[0] /= lc; uc[1] /= lc;
      const half = Math.acos(Math.max(-1, Math.min(1, ua[0] * uc[0] + ua[1] * uc[1]))) / 2, t = r / Math.tan(half), far = r / Math.sin(half);
      const mid = [ua[0] + uc[0], ua[1] + uc[1]], lm = Math.hypot(...mid), o = [b[0] + mid[0] / lm * far, b[1] + mid[1] / lm * far];
      let from = Math.atan2(b[1] + ua[1] * t - o[1], b[0] + ua[0] * t - o[0]), turn = Math.atan2(b[1] + uc[1] * t - o[1], b[0] + uc[0] * t - o[0]) - from;
      while (turn > Math.PI) turn -= 2 * Math.PI; while (turn < -Math.PI) turn += 2 * Math.PI;
      for (let k = 0; k <= steps; k++) { const w = from + turn * k / steps; out.push([o[0] + Math.cos(w) * r, o[1] + Math.sin(w) * r, Math.cos(w), Math.sin(w)]); }
    });
    return out;
  }
  const rect = (w, h) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
  const cut = (w, h, c, d = c) => [[-w / 2 + c, -h / 2], [w / 2 - c, -h / 2], [w / 2, -h / 2 + c], [w / 2, h / 2 - d], [w / 2 - d, h / 2], [-w / 2 + d, h / 2], [-w / 2, h / 2 - d], [-w / 2, -h / 2 + c]];
  const disc = (r, n = 28) => Array.from({ length: n }, (_, i) => { const a = i / n * 2 * Math.PI; return [Math.cos(a) * r, Math.sin(a) * r, Math.cos(a), Math.sin(a)]; });
  /** Adds triangles to a mesh and turns each one so that it faces the way its normals point. */
  const sew = (v, idx) => (a, b, c) => {
    const P = (i) => [v[i * 6], v[i * 6 + 1], v[i * 6 + 2]], A = P(a), B = P(b), C = P(c), e = B.map((x, i) => x - A[i]), f = C.map((x, i) => x - A[i]);
    const g = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    const s = [a, b, c].reduce((t, i) => t + v[i * 6 + 3] * g[0] + v[i * 6 + 4] * g[1] + v[i * 6 + 5] * g[2], 0);
    if (s >= 0) idx.push(a, b, c); else idx.push(a, c, b);
  };
  /** A round tube along points [x, y] at height z. An open one gets round ends. */
  function tube(path, r, z = 0, closed = false, K = 12) {
    const v = [], idx = [], face = sew(v, idx), n = path.length, rings = [];
    path.forEach(([x, y], i) => {
      const a = path[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = path[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      const end = closed ? 0 : i === 0 ? -1 : i === n - 1 ? 1 : 0, caps = end ? [1, .92, .7, .38, 0].map((c) => [c, end * Math.sqrt(1 - c * c)]) : [[1, 0]];
      for (const [c, s] of end < 0 ? caps.reverse() : caps) rings.push({ x, y, t, c, s });
    });
    for (const { x, y, t, c, s } of rings) for (let k = 0; k < K; k++) { const w = k / K * 2 * Math.PI, m = [-t[1] * Math.cos(w) * c + t[0] * s, t[0] * Math.cos(w) * c + t[1] * s, Math.sin(w) * c]; v.push(x + m[0] * r, y + m[1] * r, z + m[2] * r, ...m); }
    for (let i = 0; i < rings.length - (closed ? 0 : 1); i++) for (let k = 0; k < K; k++) { const j = (i + 1) % rings.length, a = i * K + k, b = i * K + (k + 1) % K, c = j * K + k, d = j * K + (k + 1) % K; face(a, b, c); face(b, d, c); }
    return { v: new Float32Array(v), i: new Uint16Array(idx) };
  }
  /** A cut stone: flat faces from an outline up to a point above its middle. */
  function gem(ring, z, high) {
    const v = [], idx = [], face = sew(v, idx);
    ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length], e = [a[0], a[1], -high], f = [b[0], b[1], -high], c = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...c) * Math.sign(c[2]) || 1, m = c.map((x) => x / l), at = v.length / 6; for (const p of [[0, 0, z + high], [...a, z], [...b, z]]) v.push(...p, ...m); face(at, at + 1, at + 2); });
    return { v: new Float32Array(v), i: new Uint16Array(idx) };
  }
  /** An outline with thickness and a rounded edge all around. */
  function solid(ring, depth, bevel, K = 4) {
    const v = [], idx = [], m = ring.length, rows = [];
    for (let k = 0; k <= K; k++) { const a = k / K * Math.PI / 2; rows.push([bevel * (1 - Math.sin(a)), depth / 2 - bevel + bevel * Math.cos(a), Math.sin(a), Math.cos(a)]); }
    for (let k = K; k >= 0; k--) { const [i, z, s, c] = rows[k]; rows.push([i, -z, s, -c]); }
    for (const [inset, z, s, c] of rows) for (const p of ring) v.push(p[0] - p[2] * inset, p[1] - p[3] * inset, z, p[2] * s, p[3] * s, c);
    const face = sew(v, idx);
    for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < m; i++) { const a = r * m + i, b = r * m + (i + 1) % m; face(a, b, a + m); face(b, b + m, a + m); }
    for (const [r, z, nz] of [[0, depth / 2, 1], [rows.length - 1, -depth / 2, -1]]) { const c = v.length / 6; v.push(0, 0, 0, 0, 0, nz); let x = 0, y = 0; for (const p of ring) { x += p[0]; y += p[1]; } v[c * 6] = x / m; v[c * 6 + 1] = y / m; v[c * 6 + 2] = z; for (let i = 0; i < m; i++) face(c, r * m + i, r * m + (i + 1) % m); }
    return { v: new Float32Array(v), i: new Uint16Array(idx) };
  }

  const join = (...list) => {
    const v = [], i = []; let n = 0;
    for (const s of list) { for (const x of s.v) v.push(x); for (const k of s.i) i.push(k + n); n += s.v.length / 6; }
    return { v: new Float32Array(v), i: new Uint16Array(i) };
  };
  /** A cogwheel. */
  const cog = (r, teeth) => { const o = []; for (let i = 0; i < teeth; i++) for (const [k, f] of [[-.30, .78], [-.19, 1], [.19, 1], [.30, .78]]) { const a = (i + k) / teeth * 2 * Math.PI; o.push([Math.cos(a) * r * f, Math.sin(a) * r * f, Math.cos(a), Math.sin(a)]); } return o; };

  // ---- Materials ----
  const VERT = `attribute vec3 p, n; uniform mat4 M; uniform vec2 view; uniform float eye; varying vec3 vN, vW, vL, vF;
void main() { vec4 w = M * vec4(p, 1.); vW = w.xyz; vL = p; vF = n; vN = mat3(M[0].xyz, M[1].xyz, M[2].xyz) * n; float d = eye - w.z;
  gl_Position = vec4(w.x * eye / view.x, -w.y * eye / view.y, (d * (6000. + 40.) - 2. * 6000. * 40.) / (6000. - 40.), d); }`;
  // The room: black with a long tilted window of cold light, a lamp overhead, and a violet and a pink strip at the sides.
  const FRAG = `precision highp float;
varying vec3 vN, vW, vL, vF;
uniform vec4 base, mat, clip, spot, rip; uniform vec3 glow; uniform vec2 half_; uniform float eye, kind, heat, dim, time, ratio, gild; uniform sampler2D emblem;
float soft(float x, float s) { return 1. - smoothstep(-s, s, x); }
float hash(vec2 p) { p = fract(p * vec2(.1031, .1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
vec3 room(vec3 d, float r) {
  float up = -d.y, s = mix(.012, .42, r); vec2 p = d.xy / max(d.z, .12); float a = p.x * .80 + p.y * .60, front = step(0., d.z);
  vec3 c = mix(vec3(.006, .005, .014), vec3(.060, .045, .115), smoothstep(-.5, 1., up));
  c += front * vec3(.80, .78, 1.) * (1. - .55 * r) * (1.15 * soft(abs(a - .15) - .060, s) + .55 * soft(abs(a - .275) - .012, s) + .25 * soft(abs(a + .42) - .09, s));
  c += front * vec3(.70, .58, 1.) * 2.4 * exp(-pow((p.y + 1.30) / (.26 + s), 2.)) * soft(abs(p.x - .35) - .8, .7);
  c += vec3(.32, .20, 1.) * 2.4 * soft(abs(p.x - 1.7) - .34, s + .05) * front + vec3(.85, .16, .75) * 1.5 * soft(abs(p.x + 1.8) - .28, s + .05) * front;
  c += vec3(.20, .11, .50) * smoothstep(.35, 1., d.y) * .8;
  return c;
}
void main() {
  vec3 N = normalize(vN), V = normalize(vec3(0., 0., eye) - vW); vec2 q = vL.xy, uv = q / half_; float front = smoothstep(.72, .96, vF.z), rough = mat.x;
  // A tear: only what lies on one side of a ragged line is left. rip holds the direction across it, how far off it is, and the side with how far it has run.
  float torn = 0., fire = 0., soot = 0.;
  if (rip.w > 8.) {
    // On fire, from the right end to the left. rip.x is how far it has burned.
    vec2 g = q * .11, c = floor(g), f = smoothstep(0., 1., fract(g)); float n = mix(mix(hash(c), hash(c + vec2(1., 0.)), f.x), mix(hash(c + vec2(0., 1.)), hash(c + 1.), f.x), f.y) * .7 + .3 * hash(floor(q * .55));
    float d = (.5 - .5 * uv.x) * .84 + n * .16 + .04 - rip.x * 1.1;
    if (d < 0.) discard;
    fire = smoothstep(.075, .0, d); soot = smoothstep(.24, .03, d);
  } else if (rip.w != 0.) {
    float along = dot(q, vec2(-rip.y, rip.x)), e = dot(q, rip.xy) + rip.z + 1.6 * sin(along * .55) + 1.1 * sin(along * 1.7 + 1.) + .8 * sin(along * 3.1);
    if (e * rip.w < 0.) discard;
    torn = smoothstep(2.8, .6, abs(e)) * front * step(half_.y * (3. - 2. * abs(rip.w)), along);
  }
  float ribs = 1.;
  if (kind == 6. || kind == 2.) N = normalize(N + (vec3(hash(floor(q * 1.6)), hash(floor(q * 1.6) + 9.), .5) - .5) * .10);
  if (kind == 5.) { float w = sin(vL.z * 1.25); N = normalize(N + vec3(0., -.55 * w, .25 * w)); ribs = .75 + .25 * w; }
  float nv = max(dot(N, V), 0.); vec3 R = reflect(-V, N);
  float F = .07 + .93 * pow(1. - nv, 4.);
  float lamp = max(dot(N, normalize(vec3(-.35, -.75, .62))), 0.);
  vec3 body = base.rgb * ribs, light = room(R, rough) * F * mat.y, own = glow;
  // Dark film: violet, blue and a breath of pink, only where the light runs over it
  float ph = dot(q, vec2(.0052, .0034)) + R.x * 1.9 + R.y * 1.4; float sw = .5 + .5 * sin(ph * 6.2832), run = R.x / max(R.z, .2) * .8 + R.y / max(R.z, .2) * .6;
  vec3 film = mix(vec3(.26, .10, .82), mix(vec3(.10, .30, .88), vec3(.62, .14, .74), smoothstep(.72, 1., sin(ph * 4.1 + 1.) * .5 + .5)), sw * .75);
  // Gilded: the same foil in gold
  film = mix(film, mix(vec3(.95, .50, .06), vec3(1., .80, .38), sw), gild); light *= mix(vec3(1.), vec3(1.25, .86, .42), gild); vec3 edge = mix(vec3(.61, .49, 1.), vec3(1., .74, .30), gild);
  float hot = exp(-pow((run - .10) * 3.1, 2.)) + .5 * exp(-pow((run + .36) * 4.5, 2.));
  light += film * mat.z * (.16 * hot + .9 * pow(1. - nv, 2.5)) * (.35 + .65 * F * 4.);
  if (kind == 1. || kind == 7.) {
    // Engraved waves
    vec2 o = kind == 1. ? mat2(cos(spot.x), sin(spot.x), -sin(spot.x), cos(spot.x)) * q : q;
    float w = sin((o.y + 6. * sin(o.x * .023 + .7) + 2.5 * sin(o.x * .061)) * 1.25), e = smoothstep(.45, 1., w) * front;
    light += film * e * mat.z * (.05 + .55 * hot); body *= 1. - .3 * e;
    vec2 g = floor(q * .42); float a = hash(g), b = hash(g + 17.);
    light += (film + .35) * front * mat.z * pow(max(0., cos(6.2832 * a + run * (7. + 9. * b))), 50.) * step(.88, b) * (1. - smoothstep(.1, .5, length(fract(q * .42) - .5))) * 1.2;
    if (kind == 7.) { float k = texture2D(emblem, uv * vec2(1., -1.) * half_ / 74. * .5 + .5).a * step(length(uv * half_), 74.) * step(vF.z, 0.); own += mix(vec3(.42, .22, 1.), vec3(1., .62, .16), gild) * k; }
  }
  if (kind == 2.) {
    // The shell of the radio. spot.x is the seam under its screen, the rest the drilled speaker below the talk key.
    vec2 c = vec2(q.x, q.y - spot.y), k = fract(c / 11.) - .5; float hole = (1. - smoothstep(.26, .34, length(k))) * soft(max(abs(c.x) - spot.z, abs(c.y) - spot.w), 1.) * front;
    body *= 1. - .96 * hole; light *= 1. - .95 * hole; own += vec3(.25, .10, .60) * hole * heat * .35;
    float line = spot.x; float seam = smoothstep(1.6, .4, abs(q.y - line)) * front; body *= 1. - .7 * seam;
    float screw = 0.; vec2 sc = vec2(abs(q.x) - half_.x + 17., q.y - line - 15.); float sd = length(sc); screw = smoothstep(6., 5., sd) * front; body = mix(body, vec3(.10, .10, .13), screw); body *= 1. - .8 * screw * smoothstep(1.2, .6, abs(sc.x + sc.y));
  }
  if (kind == 3.) {
    // The screen: scan lines, and the voice as a wave
    float l = .72 + .28 * sin(q.y * 2.1); own = vec3(.055, .024, .135) * l * (1.25 - .5 * dot(uv, uv));
    float amp = heat * (4. + 5. * sin(q.x * .05 + time * 9.)) * (1. - uv.x * uv.x), y = amp * sin(q.x * .16 + time * 21.) * sin(q.x * .043 - time * 6.);
    own += vec3(.62, .36, 1.) * heat * (smoothstep(2.6, .4, abs(q.y - half_.y * .66 - y)) + .30 * smoothstep(13., 0., abs(q.y - half_.y * .66 - y))); own *= front;
  }
  if (kind == 4.) { float k = texture2D(emblem, uv * vec2(1., -1.) * .62 + .5).a * front; float ring = smoothstep(.035, .0, abs(length(uv) - .80)) * front; body *= 1. - .62 * max(k, ring); light *= 1. - .5 * k; }
  if (kind == 10.) {
    // Gold: from dark brown over gold to cream, with a sharp glint and a breath of violet at the edges. base.r makes a part brighter or darker.
    vec3 E = vec3(0., 0., 1.); float side = abs(vF.z) < .5 && length(q) > half_.x ? .5 + .5 * sin(atan(q.y, q.x) * 60.) : 1., shade = 1.;
    if (spot.x > 0.) {
      // The face of the coin is a little domed. The sign and the rim throw a soft shadow on it. spot.y is how far the eye is open.
      float flat_ = smoothstep(.9, 1., abs(vF.z)); N = normalize(N + vec3(uv, 0.) * .42 * flat_);
      vec2 p = vec2(vF.z < 0. ? -q.x : q.x, q.y); p = mat2(.9744, -.2250, .2250, .9744) * p; vec2 c = p - vec2(1.6, 2.6);
      float hill = 13.5 * spot.y * (1. - c.x * c.x / 729.), lid = abs(abs(c.y) - max(hill, 0.)) / sqrt(1. + pow(c.x * spot.y / 27., 2.)) + 40. * step(30., abs(c.x));
      float bars = length(vec2(abs(c.x) - 7.5, max(abs(abs(c.y) - 21.) - 6., 0.))), rim = 43. - length(q - vec2(1.6, 2.6));
      shade = 1. - flat_ * max(.62 * smoothstep(9., 3., min(lid, bars)), .55 * smoothstep(9., 2., rim)); shade *= 1. - .30 * flat_ * step(abs(c.y), hill) * step(abs(c.x), 27.);
    }
    float k = clamp(.30 + .56 * dot(N, vec3(-.42, -.74, .52)) + .10 * N.z + base.r, 0., 1.) * 3., nz = max(N.z, 0.);
    vec3 gold = mix(mix(mix(vec3(.26, .09, .01), vec3(.80, .44, .06), min(k, 1.)), vec3(1., .78, .30), clamp(k - 1., 0., 1.)), vec3(1.15, 1.08, .92), clamp(k - 2., 0., 1.)) * mix(vec3(.42, .20, .10), vec3(1.), shade);
    float glint = pow(max(dot(N, normalize(vec3(-.42, -.74, 1.52))), 0.), 46.);
    body = vec3(0.); light = room(reflect(-E, N), .10) * (spot.x > 0. ? .10 : .30) + vec3(.46, .20, 1.) * pow(1. - nz, 3.) * .55; own = (gold * mix(.55, 1., side) + vec3(1., .95, .80) * glint * 1.3) * glow;
  }
  if (kind == 8.) { own = mix(glow * (.55 + .6 * nv), vec3(1., .93, 1.) * max(glow.r, max(glow.g, glow.b)), pow(nv, 9.) * .62 * clamp(heat, 0., 1.)); }
  if (kind == 9.) {
    // A thin pane: clear, one crisp bright line along the cut edge, and sharp reflections that slide as you move
    vec2 k = abs(q) - half_ + spot.x; float in_ = spot.x - length(max(k, 0.)) - min(max(k.x, k.y), 0.), lie = q.y / half_.y;
    float line = smoothstep(2.1, 1.1, in_), top = .5 - .5 * lie;
    light += (mix(film, vec3(.80, .74, 1.), .55) * line * (.30 + .75 * top * top + .5 * hot) + film * .05 + vec3(.50, .42, .95) * .09 * smoothstep(.1, -1., lie)) * front * mat.w;
    float cutx = q.x + q.y * .85 + V.x * 330. + half_.x * .42; light += vec3(.62, .56, 1.) * front * mat.w * (.085 * smoothstep(0., 1.2, cutx) * smoothstep(58., 56.8, cutx) + .055 * smoothstep(66., 67.2, cutx) * smoothstep(82., 80.8, cutx));
    if (spot.y > 0.) {
      // A chart lies under the readout: fine lines, a cross where the big ones meet, and a scale along the lower edge. spot.z is how much of the scale is lit.
      vec2 g = abs(fract(q / 12. + .5) - .5) * 12., b = abs(fract(q / 48. + .5) - .5) * 48.; float clear = smoothstep(3., 9., in_) * front;
      float up = half_.y - q.y, tick = smoothstep(.9, .3, abs(fract(q.x / 6. + .5) - .5) * 6.) * step(up, b.x < 3. ? 10. : 6.5) * step(2.6, up) * step(abs(q.x), half_.x - 18.);
      light += vec3(.42, .36, .78) * clear * (.055 * smoothstep(.9, .2, min(g.x, g.y)) + .34 * smoothstep(.9, .3, min(b.x, b.y)) * step(max(b.x, b.y), 3.5));
      light += mix(vec3(.30, .26, .52), vec3(.78, .60, 1.), step(q.x + half_.x - 18., spot.z * (2. * half_.x - 36.))) * tick * front * .75;
    }
    own = glow * (line * .85 + .16 * smoothstep(16., 0., in_) + heat * .8 + (1. - front) * .8);
  }
  // The cut edge of a fold
  if (kind == 1. || kind == 7.) {
    light += edge * (1. - front) * spot.z * (.75 + .6 * smoothstep(.2, -.9, N.y));
    if (spot.w > 1.5) { vec2 k = abs(q) - half_ + spot.w; float in_ = spot.w - length(max(k, 0.)) - min(max(k.x, k.y), 0.); light += edge * smoothstep(2.1, 1.1, in_) * front * spot.z * (.55 - .30 * q.y / half_.y); }
  }
  light += vec3(.42, .34, .85) * (1. - front) * smoothstep(.0, .9, -N.y) * mat.y * .30 * smoothstep(0., .35, vF.z + .2);
  own += vec3(.85, .72, 1.) * torn;
  body *= 1. - soot; light *= 1. - .9 * soot; own = own * (1. - soot) + mix(vec3(1.5, .34, .05), vec3(2.2, 1.5, .7), fire * fire) * fire + vec3(.55, .09, .02) * soot * (1. - fire);
  float a = clamp(base.a + dot(light, vec3(.34)) + dot(own, vec3(.3)), 0., 1.);
  vec3 col = body * (.22 + .95 * lamp) * base.a + light + own;
  col = col / (1. + max(max(col.r, col.g), col.b) * .22);
  float y = gl_FragCoord.y / ratio, keep = smoothstep(clip.x, clip.x + clip.z, y) * (1. - smoothstep(clip.y - clip.z, clip.y, y)) * clip.w;
  gl_FragColor = vec4(col * dim, a) * keep;
}`;
  // Light without a body: glows, rays and shadows
  const VERT2 = `attribute vec3 p; uniform mat4 M; uniform vec2 view; uniform float eye; varying vec2 u; void main() { u = p.xy; vec4 w = M * vec4(p, 1.); float d = eye - w.z; gl_Position = vec4(w.x * eye / view.x, -w.y * eye / view.y, (d * 6040. - 480000.) / 5960., d); }`;
  const FRAG2 = `precision highp float; varying vec2 u; uniform vec4 color, clip; uniform float kind, time, ratio; uniform vec2 half_;
void main() { float a = 0., r = length(u);
  if (kind == 0.) a = pow(max(0., 1. - r), 2.4);
  if (kind == 1.) { float t = atan(u.y, u.x); a = (pow(.5 + .5 * sin(t * 11. + time * .5), 3.) + .6 * pow(.5 + .5 * sin(t * 17. - time * .7), 5.)) * smoothstep(1., .1, r) * smoothstep(.02, .3, r); }
  if (kind == 2.) { vec2 d = abs(u) * half_ - half_ + 38.; a = pow(1. - smoothstep(0., 38., length(max(d, 0.))), 1.4); }
  if (kind == 3.) a = smoothstep(.06, 0., abs(r - .9)) + .25 * smoothstep(.9, .3, r) * step(r, .9);
  float y = gl_FragCoord.y / ratio; a *= smoothstep(clip.x, clip.x + clip.z, y) * (1. - smoothstep(clip.y - clip.z, clip.y, y)) * clip.w;
  gl_FragColor = kind == 2. ? vec4(color.rgb * a, a * color.a) : vec4(color.rgb * a * color.a, 0.); }`;
  const FLAT = 'attribute vec3 p; void main() { gl_Position = vec4(p.xy, 0., 1.); }';
  // The background: dark paint, slowly stirred around the middle
  const PAINT = `precision highp float; uniform vec2 size, shift; uniform vec4 wave; uniform float time, dim, red;
void main() {
  vec2 p = (gl_FragCoord.xy - .5 * size) / length(size) * 2. + shift; float r = length(p);
  // A hit sends a ring through the paint
  vec2 off = p - wave.xy; float far = length(off), ring = exp(-pow((far - wave.z) * 5., 2.)) * wave.w; p += off / max(far, .001) * ring * .28;
  float a = 2.1 * exp(-r * 1.5) + r * .9 + time * .045, c = cos(a), s = sin(a);
  p = mat2(c, s, -s, c) * p * 3.1;
  for (int i = 0; i < 4; i++) { float k = float(i); p += .62 * vec2(sin(p.y * (1.15 + .22 * k) + time * (.21 + .03 * k) + k * 1.7), cos(p.x * (1.05 + .25 * k) - time * (.17 + .04 * k) + k)); }
  float v = .5 + .5 * sin(p.x * .95 + p.y * .75), w = .5 + .5 * sin(p.y * 1.1 - p.x * .55 + 1.3);
  vec3 deep = vec3(.030, .016, .078), mid = mix(vec3(.150, .062, .370), vec3(.20, .018, .050), red), high = mix(vec3(.27, .11, .62), vec3(.42, .05, .11), red), cold = mix(vec3(.050, .085, .330), vec3(.13, .02, .09), red);
  vec3 col = mix(deep, mid, smoothstep(.22, .68, v)); col = mix(col, cold, smoothstep(.55, .95, w) * .75);
  // Where two paints meet, a thin bright rim
  col += high * (.55 * smoothstep(.11, 0., abs(v - .70)) * (.35 + .65 * w) + .20 * smoothstep(.80, 1., v));
  col += high * ring * .8; col *= (1. - .42 * r * r * .6) * dim;
  float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453); gl_FragColor = vec4(col + (n - .5) / 170., 1.);
}`;

  root.G3 = { EYE, mul, move, grow, rotX, rotY, rotZ, all, round, rect, cut, disc, cog, solid, tube, gem, join };
/** The background has a small canvas of its own and 25 frames a second, so the objects in front can rest while it moves. */
  G3.sky = function (canvas, calm) {
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' }), mood = { speed: 1, dim: 1, red: 0, x: 0, y: 0, hit() {} }, now = { speed: 1, dim: 1, red: 0, x: 0, y: 0 };
    if (!gl) return mood;
    const hits = { x: 0, y: 0, k: 0, age: 9 };
    let at, time = Math.random() * 400, last = 0, timer = 0;
    function setup() {
      const p = gl.createProgram();
      for (const [kind, text] of [[gl.VERTEX_SHADER, FLAT], [gl.FRAGMENT_SHADER, PAINT]]) { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
      gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); gl.useProgram(p); at = Object.fromEntries(['size', 'shift', 'time', 'dim', 'red', 'wave'].map((n) => [n, gl.getUniformLocation(p, n)]));
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    }
    function paint(t) {
      timer = 0; const dt = Math.min(.1, (t - last) / 1000 || 0); last = t;
      const w = Math.round(innerWidth * .6), h = Math.round(innerHeight * .6); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      for (const k in now) now[k] += (mood[k] - now[k]) * (1 - Math.exp(-(k === 'dim' ? 7 : 2.5) * dt));
      time += dt * now.speed; const v = hits; v.age += dt; const strong = v.k * Math.exp(-v.age * 1.9), wide = Math.hypot(innerWidth, innerHeight) / 2;
      if (!gl.isContextLost()) { gl.viewport(0, 0, w, h); gl.uniform2f(at.size, w, h); gl.uniform2f(at.shift, now.x, now.y); gl.uniform1f(at.time, time); gl.uniform1f(at.dim, now.dim); gl.uniform1f(at.red, now.red); gl.uniform4f(at.wave, (v.x - innerWidth / 2) / wide + now.x, (innerHeight / 2 - v.y) / wide + now.y, v.age * 1.5, strong > .01 ? strong : 0); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      if (!calm.matches) next();
    }
    const next = () => { if (!timer && !document.hidden) timer = setTimeout(() => requestAnimationFrame(paint), 32); };
    setup(); requestAnimationFrame(paint);
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault()); canvas.addEventListener('webglcontextrestored', setup);
    document.addEventListener('visibilitychange', next); addEventListener('resize', next);
    /** Something hit the glass at a point of the screen. */
    mood.hit = (x, y, k) => { if (!calm.matches) Object.assign(hits, { x, y, k, age: 0 }); };
    return mood;
  };
    G3.open = function (canvas, hat) {
    const gl = canvas.getContext('webgl', { alpha: true, antialias: true, powerPreference: 'low-power' });
    if (!gl) return null;
    let solidP, glowP, quad, tex, meshes, ready, W = 0, H = 0, ratio = 1, most = 2, before = 2;
    function program(vs, fs, names) {
      const p = gl.createProgram();
      for (const [kind, text] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
      gl.bindAttribLocation(p, 0, 'p'); gl.bindAttribLocation(p, 1, 'n'); gl.linkProgram(p);
      return { p, ...Object.fromEntries(names.split(' ').map((n) => [n, gl.getUniformLocation(p, n)])) };
    }
    function setup() {
      solidP = program(VERT, FRAG, 'M view eye base mat clip glow half_ kind heat dim time ratio emblem spot rip gild'); glowP = program(VERT2, FRAG2, 'M view eye color clip kind time ratio half_');
      quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), gl.STATIC_DRAW);
      meshes = new Map(); gl.enableVertexAttribArray(0); gl.frontFace(gl.CW); gl.depthFunc(gl.LEQUAL); W = 0;
      tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, hat); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE);
      ready = true;
    }
    setup();
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); ready = false; }); canvas.addEventListener('webglcontextrestored', () => { setup(); Stage.wake(); });
    const flat = (p) => { gl.useProgram(p.p); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.disableVertexAttribArray(1); };
    function size() {
      const r = Math.min(devicePixelRatio || 1, most);
      if (W === innerWidth && H === innerHeight && ratio === r) return;
      W = innerWidth; H = innerHeight; ratio = r; canvas.width = Math.round(W * r); canvas.height = Math.round(H * r);
    }
    const FULL = [-1e6, 1e6, 1, 1], NO_RIP = [0, 0, 0, 0];
    return {
      gl, size,
      /** Fewer pixels when the phone cannot keep up. */
ease(less = true) { const now = Math.min(most, devicePixelRatio || 1); if (!less) { most = before; return true; } if (now <= 1) return false; before = most; most = Math.max(1, now * .7); return true; },
      mesh(key, make) {
        let m = meshes.get(key);
        if (!m) {
          if (meshes.size > 160) { for (const o of meshes.values()) { gl.deleteBuffer(o.v); gl.deleteBuffer(o.i); } meshes.clear(); }
          const s = make(); m = { v: gl.createBuffer(), i: gl.createBuffer(), n: s.i.length };
          gl.bindBuffer(gl.ARRAY_BUFFER, m.v); gl.bufferData(gl.ARRAY_BUFFER, s.v, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, s.i, gl.STATIC_DRAW); meshes.set(key, m);
        }
        return m;
      },
      draw({ time, bodies, glass, under, lights }) {
        if (!ready || gl.isContextLost()) return;
        size(); gl.viewport(0, 0, canvas.width, canvas.height); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.activeTexture(gl.TEXTURE0);
        const shine = (list) => {
          if (!list.length) return;
          flat(glowP); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.uniform2f(glowP.view, W / 2, H / 2); gl.uniform1f(glowP.eye, EYE); gl.uniform1f(glowP.time, time); gl.uniform1f(glowP.ratio, ratio);
          for (const q of list) { gl.uniformMatrix4fv(glowP.M, false, mul(q.M, grow(q.w, q.h, 1))); gl.uniform4fv(glowP.color, q.color); gl.uniform4fv(glowP.clip, q.clip || FULL); gl.uniform1f(glowP.kind, q.kind || 0); gl.uniform2f(glowP.half_, q.w, q.h); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
          gl.depthMask(true);
        };
        shine(under);
        gl.useProgram(solidP.p); gl.enableVertexAttribArray(1); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(solidP.emblem, 0);
        gl.uniform2f(solidP.view, W / 2, H / 2); gl.uniform1f(solidP.eye, EYE); gl.uniform1f(solidP.time, time); gl.uniform1f(solidP.ratio, ratio); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        glass.sort((a, b) => a.z - b.z);
        for (const b of [...bodies, ...glass]) {
          gl.bindBuffer(gl.ARRAY_BUFFER, b.mesh.v); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.mesh.i);
          gl.uniformMatrix4fv(solidP.M, false, b.M); gl.uniform4fv(solidP.base, b.base); gl.uniform4fv(solidP.mat, b.mat); gl.uniform4fv(solidP.clip, b.clip || FULL); gl.uniform3fv(solidP.glow, b.glow || [0, 0, 0]);
          gl.uniform2f(solidP.half_, b.half[0], b.half[1]); gl.uniform1f(solidP.kind, b.kind || 0); gl.uniform4fv(solidP.spot, b.spot || [0, 0, 0, 1]); gl.uniform4fv(solidP.rip, b.rip || NO_RIP); gl.uniform1f(solidP.heat, b.heat || 0); gl.uniform1f(solidP.dim, b.dim ?? 1); gl.uniform1f(solidP.gild, b.gild || 0);
          gl.drawElements(gl.TRIANGLES, b.mesh.n, gl.UNSIGNED_SHORT, 0);
        }
        gl.disable(gl.DEPTH_TEST); shine(lights);
      },
    };
  };
})(window);
