/* Everything that floats, bounces and smiles. One unit is about a twelfth of the bouquet. */
const $ = id => document.getElementById(id), TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, smooth = t => (t = clamp(t)) * t * (3 - 2 * t);
const glide = t => (t = clamp(t)) < .5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2, any = (a, b) => a + Math.random() * (b - a), pick = list => list[Math.floor(Math.random() * list.length)];
const seconds = () => performance.now() / 1000, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const CANDY = ['#ff2f8b', '#ffb000', '#ffe14d', '#1fc8d6', '#2f7bff', '#8a4bff', '#ff5a36', '#3ddc84', '#ffffff'].map(linear);
const SUN = (() => { const n = 1 / Math.hypot(-.42, .62, .66); return [-.42 * n, .62 * n, .66 * n]; })();

let stage = null;
try { stage = createStage($('stage')); } catch (error) { console.error(error); }

/* ---- pieces: every balloon in the show is made once, then only moved ---- */
const pieces = [], NOWHERE = new Array(12).fill(0), M = new Array(12).fill(0);
function piece(shape, inner, outer, kind = 1, form = [0, 0, 0, -1], near = 0, both = false) { const p = { shape, inner, outer, kind, form, near, both }; pieces.push(p); return p; }
const show = (p, m, air, mood) => stage && stage.move(p, m, air, mood), hide = p => show(p, NOWHERE, 0);

/* a balloon at `at` that looks towards (nx, ny, 1), rolled by `turn` */
function facing(at, turn, nx, ny, sx, sy, sz, out = M) {
  const l = 1 / Math.hypot(nx, ny, 1), zx = nx * l, zy = ny * l, zz = l, k = 1 / Math.hypot(zz, zx), xx = zz * k, xz = -zx * k;
  const yx = zy * xz, yy = zz * xx - zx * xz, yz = -zy * xx, c = Math.cos(turn), s = Math.sin(turn);
  out[0] = (xx * c + yx * s) * sx; out[1] = yy * s * sx; out[2] = (xz * c + yz * s) * sx;
  out[3] = (-xx * s + yx * c) * sy; out[4] = yy * c * sy; out[5] = (-xz * s + yz * c) * sy;
  out[6] = zx * sz; out[7] = zy * sz; out[8] = zz * sz; out[9] = at[0]; out[10] = at[1]; out[11] = at[2];
  return out;
}
/* a petal on a flower: around the middle by a, `out` from it, `up` above it, leaning towards you */
function petal(h, a, out, up, lean, wide, long) {
  const c = Math.cos(a), s = Math.sin(a), cl = Math.cos(lean), sl = Math.sin(lean);
  for (let i = 0; i < 3; i++) {
    const x = h[i] * c + h[3 + i] * s, y = -h[i] * s + h[3 + i] * c, z = h[6 + i];
    M[i] = x * wide; M[3 + i] = (y * cl + z * sl) * long; M[6 + i] = -y * sl + z * cl; M[9 + i] = h[9 + i] + y * out + z * up;
  }
  return M;
}

/* ---- bodies: anything on a spring. o is how far it is from home, r how far it is turned, g how big it has grown, q how squashed ---- */
const body = (at, more) => ({ at, o: [0, 0, 0], v: [0, 0, 0], r: [0, 0, 0], w: [0, 0, 0], g: 0, gv: 0, goal: 0, q: 0, qv: 0, laugh: 0, blink: any(1, 5), ...more });
function spring(b, dt) {
  for (let k = 0; k < 3; k++) {
    b.v[k] += (-85 * b.o[k] - 5.2 * b.v[k]) * dt; b.o[k] += b.v[k] * dt;
    b.w[k] += (-95 * b.r[k] - 5.6 * b.w[k]) * dt; b.r[k] += b.w[k] * dt;
  }
  b.gv += ((b.goal - b.g) * 150 - 9.5 * b.gv) * dt; b.g = Math.max(0, b.g + b.gv * dt);
  b.qv += (-190 * b.q - 8 * b.qv) * dt; b.q += b.qv * dt;
}
function shove(b, x, y, z, spin = 0) { b.v[0] += x; b.v[1] += y; b.v[2] += z; b.w[0] += any(-1, 1) * spin; b.w[1] += any(-1, 1) * spin; b.w[2] += any(-1, 1) * spin; }

/* ---- the numbers ---- */
const NUMBERS = [
  ['two', [-2.5, 2.95, 0], [-7.5, 0, 0], 2.05, '#ff1f7d', '#ff86ba'], ['disc', [2.35, 2.7, 0], [-2.7, -.2, 0], 1.2, '#ff9500', '#ffd23f'],
  ['two', [-2.5, -2.75, 0], [2.4, 0, 0], 2.05, '#00a9bd', '#5ff5e2'], ['six', [2.45, -2.75, 0], [7.5, 0, 0], 2.05, '#6a2cff', '#bf98ff'], ['seven', [2.45, -2.75, 0], [7.5, 0, 0], 2.05, '#ff9d00', '#ffd928'],
].map(([shape, tall, wide, size, a, b]) => body(tall.slice(), { shape, tall, wide, size, tone: b, p: piece(shape, a, b, 1, undefined, 0, true), air: 1, gone: 0 }));
const [, , , six, seven] = NUMBERS;
seven.air = 0;

/* ---- the bouquet ---- */
const heads = PARTY.flowers.map((f, i) => body(f.at, {
  i, name: f.name, size: f.size, turn: f.turn, stem: 0, tone: f.tone, light: f.parts[0][8], face: f.parts.some(p => p[10] === 2 || p[10] === 3), read: false, look: [0, 0],
  parts: f.parts.map(([shape, a, out, up, lean, wide, long, plump, inner, outer, kind, cx, cy, shade]) => ({ a, out, up, lean, wide, long, plump, both: shape === 'tulip' || lean > .3, p: piece(shape, inner, outer, kind, [cx * long, cy * long, shade, i], f.at[2] + up * f.size) })),
}));
const [hx, hy, hz, heartSize] = PARTY.heart, [tieX, tieY] = PARTY.tie;
const heart = body([hx, hy, hz], { size: heartSize, p: piece('heart', '#e0001d', '#ff2b45', 1, [0, 0, 0, heads.length], 9, true), front: 0, tone: '#ff2b45' });
const leaves = PARTY.leaves.map(([x, y, z, a, long, inner, outer]) => body([x, y, z], { a, long, p: piece('leaf', inner, outer, 4, [-.2 * long, -.1 * long, .5, -1]) }));
const bow = body([tieX, tieY, .9], {});
bow.parts = [1, -1].flatMap(s => [[piece('loop', '#d90f66', '#ff69ad', 1, [-.3, -.1, .6, -1]), -s * 1.32, .05, .05, .1, 1.8, 1.72, 1.9], [piece('tail', '#d90f66', '#ff69ad', 1, [-.3, -.1, .6, -1]), Math.PI - s * .42, .05, -.15, -.05, 1.9, 1.8, 1.5]])
  .concat([[piece('disc', '#e5176f', '#ff7db8', 1), 0, 0, .35, 0, .44, .44, 1.05]]);
const pearls = PARTY.pearls.map(([x, y, z, r, tone]) => body([x, y, z], { r0: r, tone, p: piece('disc', tone, '#ffffff', 0, [0, 0, .2, -1]) }));

/* ---- her name, and the word on the heart ---- */
const NAME_AT = [0, 7.05, .4], NAME_SIZE = 1.32;
const name = [['fr', [PLACE.fr[0] + .05, PLACE.fr[1]], '#ff9400', '#ffd91f', 1], ['h', [PLACE.h[0] - .13, PLACE.h[1]], '#ff9400', '#ffd91f', 1], ['heart', [PLACE.dot[0] + .05, PLACE.dot[1] + .1], '#e0001d', '#ff2b45', .37]]
  .map(([shape, [x, y], a, b, k]) => body([NAME_AT[0] + (x - 1.86) * NAME_SIZE, NAME_AT[1] + y * NAME_SIZE, NAME_AT[2]], { size: k * NAME_SIZE, p: piece(shape, a, b, 1, undefined, 1, true), string: shape !== 'heart' }));
const loveWord = PLACE.love.map(([shape, x, y]) => body([(x - 1.95) * .405, (y - .56) * .405 + .1, .64], { p: piece(shape, '#ffa800', '#ffe97a', 1, undefined, 10) }));

if (stage) stage.build(pieces);

/* ---- confetti: from, how many, how fast, options ---- */
function confetti(at, count, speed, { colours = CANDY, shapes = [0, 0, 1, 2], size = [.09, .2], up = 0, life = [2.2, 4.2], heavy = [1.4, 3.2], cone = null, when = 0 } = {}) {
  if (!stage || calm) return;
  const now = clock, out = [];
  for (let i = 0; i < count; i++) {
    const a = cone ? cone[0] + any(-1, 1) * cone[1] : any(0, TAU), v = speed * Math.sqrt(any(.06, 1));
    out.push([at[0], at[1], at[2] + any(.2, 1.2), now + when + any(0, .05), Math.cos(a) * v, Math.sin(a) * v + up, any(-.4, 1) * v * .5, any(...size), ...pick(colours), pick(shapes), any(-9, 9), Math.random(), any(...life), any(...heavy)]);
  }
  stage.throwBits(out);
}

/* ---- moving everything ---- */
const world = { lift: -17, tilt: [0, 0], aim: [0, 0], back: 0, dance: 0 };
let clock = 0;
const lean = (x, y, z) => {                                    // the whole bouquet turns a little towards the finger
  const [tx, ty] = world.tilt, away = world.back, s = 1 - .16 * away;
  return [(x + z * tx) * s, (y + 1 + z * ty) * s - 1 + world.lift, (z - x * tx - y * ty) * s - 9 * away];
};
const roots = (h, t) => {                                       // a point on a stem: from below the bow, through it, up to the flower
  const [x, y, z] = h.at, bx = -x * .16, by = tieY - 1.9, cx = (tieX - .608 * bx - .048 * x) / .343, cy = (tieY - .608 * by - .048 * y) / .343, s = 1 - t;
  return { from: [bx, by, -.1], bend: [cx, cy, z * .4 - .4], tip: [s * s * bx + 2 * s * t * cx + t * t * x, s * s * by + 2 * s * t * cy + t * t * y, z * t] };
};
const GREEN = linear('#2bb263'), WHITE = [1, 1, 1];

function move(now, dt, pointer) {
  clock = now;
  const beat = beatNow(), cords = [], balls = [];
  for (let k = 0; k < 2; k++) world.tilt[k] = mix(world.tilt[k], world.aim[k], 1 - Math.exp(-dt * 4));
  world.dance = mix(world.dance, beat === null || calm ? 0 : 1, 1 - Math.exp(-dt * 3));
  const [tx, ty] = world.tilt, steps = Math.ceil(dt / .009), d = dt / steps;
  for (let i = 0; i < steps; i++) for (const list of [NUMBERS, heads, leaves, pearls, name, loveWord, [heart, bow]]) for (const b of list) spring(b, d);
  const hop = i => world.dance * .15 * Math.abs(Math.sin(Math.PI * ((beat || 0) + (i % 2) * .5))) + (calm ? 0 : .05 * Math.sin(now * 1.2 + i * 1.7)), swing = i => (world.dance * .075 * Math.sin(Math.PI * (beat || 0) + i * 1.3)) + (calm ? 0 : .02 * Math.sin(now * .9 + i));

  NUMBERS.forEach((b, i) => {
    if (b.g < .01) return hide(b.p);
    const drift = calm ? 0 : 1, x = b.at[0] + b.o[0] + drift * .08 * Math.sin(now * .9 + i * 2), y = b.at[1] + b.o[1] + drift * .13 * Math.sin(now * 1.25 + i * 1.4), full = b.air, s = b.size * b.g * (.8 + .2 * full);
    show(b.p, facing([x, y, b.at[2] + b.o[2]], b.r[2] + drift * .05 * Math.sin(now * .8 + i) + (1 - full) * .22, tx + b.r[1] + .1 * Math.sin(now * .7 + i), ty + b.r[0], s * (1 + b.q * .2), s * (1 - b.q * .2), s), .1 + 1.45 * full);
    if (b !== six || !b.gone) cords.push([x, y - s * .9, -.3, .035, x * .8 + Math.sin(now + i) * .3, y - 5, -.4, .25, x * .55, y - 17, -.4, 1, ...WHITE, .3]);
  });

  heads.forEach((h, i) => {
    const grown = h.g, stem = h.stem, root = roots(h, stem);
    if (stem > .02 && world.lift > -16) {
      const a = lean(...root.from), b = lean(...root.bend), top = lean(h.at[0] + h.o[0] * .8, h.at[1] + h.o[1] * .8 + hop(i), h.at[2] - .45 * h.size);
      cords.push([...a, .115, ...b, 0, ...top, stem, ...GREEN, .5]);
    }
    if (stem < .02) { h.parts.forEach(p => hide(p.p)); balls.push(0, 0, -99, .001); return; }
    const y = stem > .99 ? hop(i) : 0, at = lean(root.tip[0] + h.o[0], root.tip[1] + h.o[1] + y, root.tip[2] + h.o[2]);
    const bud = .2 + .8 * grown, s = h.size * bud * smooth(stem * 3), flat = 1 + h.q * .2;
    h.spot = at; h.wide = s;
    const m = facing(at, h.turn + swing(i) + h.r[2], h.at[0] * .07 + tx + h.r[1], h.at[1] * .055 + ty + h.r[0], s * flat, s * flat, s * (1 - h.q * .35), h.m = h.m || new Array(12));
    balls.push(at[0], at[1], at[2], s * .86);
    let mood = null;
    if (h.face) {
      if (now > h.blink + .13) h.blink = now + any(1.6, 5);
      const to = pointer ? [clamp((pointer[0] - at[0]) / 5, -1, 1), clamp((pointer[1] - at[1]) / 5, -1, 1)] : [.6 * Math.sin(now * .5 + i * 2), .35 * Math.sin(now * .37 + i)];
      for (let k = 0; k < 2; k++) h.look[k] = mix(h.look[k], to[k], 1 - Math.exp(-dt * 7));
      mood = [h.look[0], h.look[1], now < h.laugh ? 1 : 0, grown < .5 || (now > h.blink && now < h.blink + .13) ? 1 : 0];
    }
    const shut = clamp(1 - grown) * 1.25, flap = -h.q * .22;
    for (const p of h.parts) p.p.both = p.both || grown < .97, show(p.p, petal(m, p.a, p.out * (.4 + .6 * clamp(grown, 0, 1.2)), p.up, p.lean + (p.out || p.lean ? shut + flap : 0), p.wide, p.long), p.plump * (.2 + .8 * clamp(grown, 0, 1.15)), mood);
  });

  { // the heart, in the bouquet or right in front of her
    const f = smooth(heart.front), pulse = 1 + .05 * Math.max(0, Math.sin(now * 6.6)) * (heart.eager || 0) + .035 * f * Math.max(0, Math.sin(now * 6.6));
    const home = lean(heart.at[0] + heart.o[0], heart.at[1] + heart.o[1] + hop(5), heart.at[2] + heart.o[2]), near = heart.near || home, at = home.map((v, k) => mix(v, near[k], f));
    const s = mix(heart.size, heart.big || heart.size, f) * heart.g * pulse; heart.spot = at; heart.wide = s;
    const m = facing(at, swing(3) * (1 - f) + heart.r[2] * .6, (tx + heart.r[1]) * (1 - .4 * f), (ty + heart.r[0]) * (1 - .4 * f), s * (1 + heart.q * .16), s * (1 + heart.q * .1), s * (1 - heart.q * .3), heart.m = heart.m || new Array(12));
    if (heart.g < .01) hide(heart.p); else show(heart.p, m, 1.5);
    balls.push(...(f < .3 && heart.g > .1 ? [at[0], at[1], at[2], s * .78] : [0, 0, -99, .001]));
    for (const l of loveWord) {
      if (l.g < .01) { hide(l.p); continue; }
      const k = .405 * l.g, [x, y, z] = [l.at[0] + l.o[0], l.at[1] + l.o[1], l.at[2] + l.o[2]];
      for (let i = 0; i < 3; i++) { M[i] = m[i] * k; M[3 + i] = m[3 + i] * k; M[6 + i] = m[6 + i] * k; M[9 + i] = m[9 + i] + m[i] * x + m[3 + i] * y + m[6 + i] * z; }
      show(l.p, M, 1.75);
    }
  }
  leaves.forEach((l, i) => { if (l.g < .01) return hide(l.p); const s = l.long * l.g; show(l.p, petal(facing(lean(...l.at), 0, l.at[0] * .05 + tx, l.at[1] * .05 + ty, 1, 1, 1), -l.a + swing(i) * .8 + l.r[2], 0, 0, -.1, s, s), 1.1 * s); });
  if (bow.g < .01) bow.parts.forEach(p => hide(p[0]));
  else { const h = facing(lean(...bow.at), bow.r[2] + swing(1) * .5, tx, ty, bow.g, bow.g, bow.g).slice(); for (const [p, a, out, up, l, w, long, plump] of bow.parts) show(p, petal(h, a, out, up, l, w, long), plump); }
  pearls.forEach((p, i) => {
    if (p.g < .01) return hide(p.p);
    const at = lean(p.at[0] + p.o[0], p.at[1] + p.o[1] + hop(i), p.at[2]), s = p.r0 * p.g;
    show(p.p, facing(at, 0, tx, ty, s, s, s), 1.5); cords.push([...lean(tieX, tieY, -.5), .022, ...lean(p.at[0] * .55, p.at[1] * .2 - 2.4, -.9), .05, at[0], at[1], at[2] - .1, 1, ...GREEN, .2]);
  });
  name.forEach((l, i) => {
    if (l.g < .01) return hide(l.p);
    const at = lean(l.at[0] + l.o[0], l.at[1] + l.o[1] + hop(i) * .8, l.at[2] + l.o[2]), s = l.size * l.g; l.spot = at;
    show(l.p, facing(at, swing(i) * .6 + l.r[2], tx + l.r[1], ty + l.r[0], s, s, s), 1.6);
    if (l.string) cords.push([at[0], at[1] - s * .95, -.8, .03, at[0] * .8 + Math.sin(now * .8 + i) * .4, 1, -2.4, .12, ...lean(tieX, tieY, -.6), 1, ...WHITE, .3]);
  });
  return { cords, balls };
}
