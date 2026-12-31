/* The story: let the old year fly away, blow up the new one, and meet the flowers. */
const body_ = document.body, query = new URLSearchParams(location.search), ask = $('ask'), KEY = 'farah-party';
let phase = 'old', anotherDay = false, wide = false, W = 0, H = 0, quality = 1, scale = 1, cues = [], began = 0, holding = false, air = 0, spoken = -1;

/* ---- camera: pixels per unit, and where the middle of the world lands ---- */
const cam = { unit: 30, x: 0, y: 0 }, EYE = 36, NAMED = [-6.1, -8.0, 6.1, 9.75];
let scene = 'numbers', tween = null;
function fit([x0, y0, x1, y1], [left, top, right, bottom]) {
  const unit = Math.min((right - left) / (x1 - x0), (bottom - top) / (y1 - y0));
  return { unit, x: (left + right) / 2 - (x0 + x1) / 2 * unit, y: (top + bottom) / 2 + (y0 + y1) / 2 * unit };
}
function shot() {
  if (scene === 'numbers') return wide ? fit([-10.4, -3.3, 10.4, 3.2], [W * .05, H * .36, W * .95, H * .94]) : fit([-4.9, -5.3, 4.9, 5.2], [14, Math.max(168, H * .235), W - 14, H - 26]);
  const top = $('hello').offsetTop + $('hello').offsetHeight - 4;
  return wide ? fit(NAMED, [W * .02, top, W * .62, H - 12]) : fit(NAMED, [4, top, W - 4, H - $('talk').offsetHeight - 24]);
}
function travel(to, duration) { tween = { from: { ...cam }, start: seconds(), duration: calm ? 0 : duration }; scene = to; }
function moveCamera(now) {
  const to = shot();
  if (!tween) { Object.assign(cam, to); return; }
  const k = tween.duration ? glide((now - tween.start) / tween.duration) : 1;
  cam.unit = tween.from.unit * (to.unit / tween.from.unit) ** k; cam.x = mix(tween.from.x, to.x, k); cam.y = mix(tween.from.y, to.y, k);
  if (k === 1) tween = null;
}
const onScreen = ([x, y, z]) => { const w = 1 - z / EYE; return [cam.x + x * cam.unit / w, cam.y - y * cam.unit / w]; };
const inWorld = (px, py, z = 0) => { const w = 1 - z / EYE; return [(px - cam.x) * w / cam.unit, (cam.y - py) * w / cam.unit, z]; };

function sharpness(share) {
  scale = Math.min(devicePixelRatio || 1, 2) * share; scale *= Math.min(1, Math.sqrt(3.2e6 / (W * H * scale * scale)));
  $('stage').width = Math.round(W * scale); $('stage').height = Math.round(H * scale);
}
function resize() {
  W = innerWidth; H = innerHeight; wide = W >= 640 && W / H >= 1.1;
  NUMBERS.forEach(b => { if (!b.gone && !b.leaving) b.at = (wide ? b.wide : b.tall).slice(); });
  sharpness(quality); if (scene === 'numbers') { Object.assign(cam, shot()); placeGo(); } if (phase === 'love') comeCloser();
}

/* ---- the frame loop ---- */
let looping = false, before = 0, pace = 16, judged = seconds() + 1.5, chances = 2, odd = false, lastTouch = 0, pointer = null, wave = null, hint = 0;
function wake() { if (!looping) { looping = true; before = 0; requestAnimationFrame(frame); } }
function frame() {
  if (document.hidden) { looping = false; return; }
  const now = seconds(), gap = before ? Math.min(now - before, .1) : .016;
  requestAnimationFrame(frame);
  if (now - lastTouch > 45 && beatNow() === null && (odd = !odd)) return;       // nobody is playing: half the pictures will do
  if (before && now - before < .25 && now - lastTouch < 40) {   // a slower phone gets a softer picture, not a slower party
    pace = mix(pace, (now - before) * 1000, .05);
    const slower = pace > 31 && quality > .6 && now - judged > 1.2, better = pace < 18.5 && quality < 1 && chances > 0 && now - judged > 6;
    if (slower || better) { if (better) chances--; quality = clamp(better ? quality / .84 : quality * .84, .5, 1); judged = now; pace = 20; sharpness(quality); }
  }
  before = now;
  while (cues.length && now - began >= cues[0][0]) cues.shift()[1]();
  if (phase === 'gone') flight(now);
  if (phase === 'new') blow(now, gap);
  if (now > hint && !calm) {                                    // "me, me!"
    if (phase === 'old') { hint = now + 2.4; shove(six, 0, 6, 0, 3); six.qv += 7; }
    if (phase === 'new' && !holding) { hint = now + 1.7; shove(seven, 0, 4, 0, 1); seven.w[2] += pick([-5, 5]); }
  }
  playOn(); moveCamera(now); backstage(now, gap);
  if (pointer && now - lastTouch > 3) pointer = null;
  if (heart.beating && now > heart.beating) { heart.beating = now + 60 / 63; thump(0, phase === 'love' ? .8 : .4); }
  world.aim = pointer && phase !== 'old' && phase !== 'new' ? [clamp(pointer[0] / 26, -.3, .3), clamp(pointer[1] / 34, -.22, .22)] : [calm ? 0 : .1 * Math.sin(now * .45), calm ? 0 : .05 * Math.sin(now * .37)];
  const { cords, balls } = move(now, gap, pointer);
  if (stage) paint(now, cords, balls, cam, scale);
}
function paint(now, cords, balls, c, s, w = W, h = H) {
  const r = wave ? 1.35 * Math.hypot(w, h) * (calm ? 1 : 1 - (1 - clamp((now - wave[2]) / 1.15)) ** 2.4) : -100, drift = now * .0035;
  const clouds = CLOUDS.flatMap(([x, y, size, seed], i) => [((x + drift * (1 + i * .3)) % 1.5 - .25) * (w / h), y, size, seed]);
  stage.draw({ cam: [c.unit * s, c.x * s, (h - c.y) * s, EYE], wave: wave ? [wave[0] * s, (h - wave[1]) * s, r * s] : [0, 0, -100], time: now, sun: SUN, balls, clouds, cords });
}
const CLOUDS = [[.36, .77, .105, 1], [.95, .915, .08, 2], [1.32, .66, .1, 3], [.12, .5, .085, 4], [.8, .34, .075, 5]];

/* ---- words ---- */
function say(line, how) {
  ask.classList.remove('in', 'out'); void ask.offsetWidth;
  $('ask-line').textContent = line; $('ask-how').textContent = how || ''; ask.classList.add('in'); ask.classList.toggle('loud', !how);
}

/* 1. what tired her last year is a balloon that nobody tied */
let path = null;
function letItFly() {
  if (phase !== 'old') return;
  tuneUp(); ask.classList.add('out');
  if (calm || !stage) return finale();
  phase = 'gone'; six.gone = seconds(); letGo(2.5); buzz([20, 30, 20, 30, 90]);
  const x = wide ? 9 : 4.1, y = wide ? 3 : 5.4;
  path = [six.at, [x, -1], [x * .3, y * .7], [-x, y * .3], [-x * .5, -y * .85], [x * .7, -y * .5], [x * .6, y * .8], [-x * .6, y], [-x * .9, -y * .2], [0, -y * .55], [x * .5, y * .2], [x * .1, y * 3]];
}
function flight(now) {
  const t = (now - six.gone) / 2.5;
  if (t >= 1) { six.goal = six.g = 0; phase = 'wait'; say(WORDS.gone); squeak(0, 1.3); began = now; cues = [[.95, newYear]]; return; }
  const k = (t ** 1.12) * (path.length - 1), i = Math.min(path.length - 2, Math.floor(k)), f = k - i, p = j => path[clamp(j, 0, path.length - 1)], old = six.at;
  six.at = [0, 1].map(a => .5 * (2 * p(i)[a] + (p(i + 1)[a] - p(i - 1)[a]) * f + (2 * p(i - 1)[a] - 5 * p(i)[a] + 4 * p(i + 1)[a] - p(i + 2)[a]) * f * f + (3 * p(i)[a] - p(i - 1)[a] - 3 * p(i + 1)[a] + p(i + 2)[a]) * f ** 3)).concat(1.5);
  const dx = six.at[0] - old[0], dy = six.at[1] - old[1];
  six.r[2] = Math.atan2(dy, dx) + Math.PI * .5 + Math.sin(now * 47) * .35; six.w[2] = 0; six.r[1] = Math.sin(now * 23) * .7; six.air = 1 - .72 * t; six.g = six.goal = 1 - .5 * t;
  if (Math.random() < .8) confetti([six.at[0] - dx * 2, six.at[1] - dy * 2, 1], 2, 3, { colours: [[1, 1, 1], [.9, .75, 1]], shapes: [1], size: [.05, .15], life: [.35, .7], heavy: [-.5, .5] });
  for (const b of NUMBERS) if (b !== six && b !== seven) { const ex = b.at[0] - six.at[0], ey = b.at[1] - six.at[1], d = Math.hypot(ex, ey); if (d < 2.6 && now > (b.hit || 0)) { b.hit = now + .4; shove(b, ex * 4, ey * 4, -3, 5); squeak(0, .8); } }
}

/* 2. the new year is flat until she gives it some breath */
function newYear() {
  phase = 'new'; hint = seconds() + 1.2; say(WORDS.newLine, WORDS.newHow); seven.goal = 1; seven.gv = 5; bloop(4); $('go').setAttribute('aria-label', WORDS.newHow); placeGo();
}
function blow(now, dt) {
  air = clamp(air + (holding ? dt / 2.3 : -dt * .07 * (air > .02)), 0, 1); breath(air);
  seven.air = mix(seven.air, air * 1.12, 1 - Math.exp(-dt * 14)); seven.goal = 1 + .34 * air;
  if (holding) { const k = .5 + air * 2.4; seven.o[0] += any(-1, 1) * .016 * k; seven.o[1] += any(-1, 1) * .016 * k; seven.r[2] += any(-1, 1) * .012 * k; if (Math.random() < .05) squeak(0, .8 + air * .8); }
  const step = air > .82 ? 3 : air > .52 ? 2 : air > .22 ? 1 : 0;
  if (!holding && seven.step && now - released > 1.1 && !$('ask-how').textContent) $('ask-how').textContent = WORDS.newHow;
  if (step > (seven.step || 0)) { seven.step = step; say(WORDS.more[step - 1]); buzz(12); for (const b of NUMBERS) if (b !== seven && b !== six) shove(b, any(-1, 1), 2.5, 0, 1); }
  if (air >= 1) burst(now);
}

/* 3. and then everything happens at once */
const FIRST = 2.3, BLOOM = [0, 1.5, 2, 3, 4, 5.5, 6, 7, 8, 9.5, 10, 11];
let typing = false;
function morning() { typing = document.activeElement === $('go'); body_.classList.replace('evening', 'day'); document.querySelector('meta[name=theme-color]').content = '#3f9bff'; }
function burst(now) {
  phase = 'burst'; holding = false; breathe(false); ask.classList.add('out'); remember();
  const at = seven.at, [px, py] = onScreen(at), edge = wide ? 11 : 5;
  wave = [px, py, now]; bang(); buzz([40, 40, 80]);
  confetti(at, 230, 30, { up: 5, life: [2.4, 4.6] }); confetti(at, 60, 17, { shapes: [3], colours: [linear('#ff2f6b'), linear('#ff86b8')], size: [.16, .28], up: 6 });
  NUMBERS.forEach(b => { if (b !== six) { shove(b, (b.at[0] - at[0]) * 1.4, 9, 5, 4); b.goal = 1.12; } });
  strikeUp(FIRST);
  began = now;
  cues = [
    [.12, morning],
    [.3, () => [-1, 1].forEach(s => confetti([s * edge, -6, 0], 70, 30, { cone: [Math.PI / 2 - s * -.42, .3] }))],
    [1.15, () => { NUMBERS.forEach((b, i) => { b.leaving = began + 1.15 + i * .09; }); }],
    [1.25, () => { travel('bouquet', 1.5); rise(1.3); }],
    [1.75, () => { bow.goal = 1; bow.gv = 6; bloop(-5); }],
    ...heads.map((h, i) => [FIRST + BLOOM[i] * BEAT, () => open(h)]),
    [FIRST + 12 * BEAT, () => { heart.goal = 1; heart.gv = 7; thump(); splash(heart, [3]); leaves.concat(pearls).forEach(l => shove(l, 0, 2, 0, 2)); }],
    ...name.map((l, i) => [FIRST + (13 + i) * BEAT, () => { l.goal = 1; l.gv = 6; l.o[1] = -3; bloop([4, 7, 12][i]); if (i === 2) { body_.classList.add('named'); confetti([l.at[0], l.at[1], 0], 50, 13); } }]),
    [FIRST + 16.6 * BEAT, arrive],
  ].sort((a, b) => a[0] - b[0]);
}

/* what goes on behind the curtain: stems shoot up, numbers float off, the heart comes closer and goes home again */
let growing = null;
function rise(duration) { growing = [seconds(), duration]; }
function backstage(now, dt) {
  if (growing) {
    const t = (now - growing[0]) / growing[1]; world.lift = -17 * (1 - glide(t * 1.1));
    heads.forEach((h, i) => { h.stem = smooth((now - growing[0] - .45 - i * .06) / 1.05); });
    leaves.concat(pearls).forEach((l, i) => { if (!l.goal && now > growing[0] + 1 + i * .05) { l.goal = 1; l.gv = 5; } });
    if (t > 3) growing = null;
  }
  for (const b of NUMBERS) if (b.leaving && now > b.leaving) { b.at[1] += dt * (3 + 15 * (now - b.leaving)); b.at[2] = -2; if (b.at[1] > 26) { b.leaving = 0; b.goal = b.g = 0; } }
  if (heart.grow) { const [start, length, from, to] = heart.grow, k = calm ? 1 : (now - start) / length; heart.front = mix(from, to, clamp(k)); if (k >= 1) heart.grow = null; }
  world.back = smooth(heart.front);
}
function open(h, quiet) {
  h.goal = 1; h.gv = 7; h.laugh = seconds() + 1.5;
  if (quiet) return;
  bloop(SONG[Math.floor(h.i / 4)][h.i % 4] ?? 0, 0, .7); splash(h); nudge(h, 3.2); buzz(9);
}
const splash = (h, shapes = [1, 2]) => confetti(h.spot || h.at, 16, 9, { colours: [linear(h.tone), linear(h.light || '#ff8a9a'), [1, 1, 1]], shapes, size: [.09, .19], life: [.9, 1.7] });
function nudge(h, force) {                                        // neighbours feel it too
  for (const o of [...heads, heart]) if (o !== h) { const x = o.at[0] - h.at[0], y = o.at[1] - h.at[1], d = Math.hypot(x, y) || 1; if (d < 4.6) shove(o, x / d * force * (1 - d / 5), y / d * force * (1 - d / 5), 0, 1); }
}
function arrive() {
  phase = 'play'; body_.classList.add('play', 'named'); $('talk').inert = false; cues = []; if (typing) $('next').focus();
  if (!anotherDay) return tell(WORDS.play, WORDS.playMore, '#ff4f9a');
  const today = new Date(), day = Math.round((Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) - Date.UTC(2027, 0, 1)) / 864e5), all = WORDS.daily;
  tell(all[((day % all.length) + all.length) % all.length], WORDS.today, '#ff4f9a');
}
/* straight to the bouquet: a visit on another day, or someone who prefers less movement */
function finale() {
  wave = [W / 2, H / 2, seconds() - 9]; morning(); NUMBERS.forEach(b => { b.goal = b.g = 0; }); scene = 'bouquet'; world.lift = 0; ask.classList.add('out'); remember();
  heads.forEach(h => { h.stem = 1; }); began = seconds();
  const all = [bow, ...leaves, ...pearls, ...name];
  if (calm) { [...all, heart, ...heads].forEach(b => { b.goal = b.g = 1; }); arrive(); return; }
  cues = [[.1, () => all.forEach(b => { b.goal = 1; })], ...heads.map((h, i) => [.25 + i * .07, () => open(h, true)]), [1.15, () => { heart.goal = 1; heart.gv = 6; }], [1.3, arrive]];
}
function remember() { try { localStorage.setItem(KEY, new Date().toDateString()); } catch (_) {} }

/* ---- the flowers talk ---- */
function tell(line, more, tone) {
  $('line').textContent = line; $('more').textContent = more || ''; $('talk').style.setProperty('--tone', tone);
  body_.classList.remove('said'); void $('talk').offsetWidth; body_.classList.add('said');
}
function touchFlower(h) {
  tuneUp(); if (!lastBar) strikeUp(.7);
  const now = seconds(); h.laugh = now + 1.7; h.qv += 9; shove(h, 0, 0, -7, 3); nudge(h, 4); splash(h); squeak(0, .9 + (h.i % 5) * .12); giggle([4, 7, 9, 5, 12][h.i % 5], .06); piano_(h.i); buzz(14);
  h.read = true; spoken = h.i; $('dots').children[h.i].classList.add('on');
  const left = heads.filter(o => !o.read).length;
  const [who, line] = WORDS.flowers[h.name]; tell(line, left ? who : WORDS.allRead, h.tone);
  if (left <= 9) heart.eager = 1;
  if (!left) heart.beating = heart.beating || now + .4;
}
const piano_ = i => { if (audio) piano([0, 2, 4, 7, 9][i % 5] + (i > 5 ? 12 : 0), later(.03), .9); };
function comeCloser() {
  const z = 8, w = 1 - z / EYE, across = wide ? Math.min(W * .56, H * .86) : Math.min(W * .97, H * .62), room = H - (wide ? 0 : $('talk').offsetHeight + 20);
  heart.big = across * w / cam.unit / 2.2; heart.near = inWorld(wide ? W * .32 : W / 2, wide ? H * .5 : Math.max(room * .5, across * .46), z);
}
function love() {
  if (phase !== 'play') return;
  tuneUp(); phase = 'love'; body_.classList.add('love'); $('dots').lastChild.classList.add('on'); heart.eager = 0; heart.qv += 8; thump(); buzz([30, 120, 30]); squeak(0, .7);
  $('back').hidden = false; tell(WORDS.love, WORDS.comeBack, '#ff2b45'); comeCloser();
  if (audio && band) band.gain.setTargetAtTime(BAND * .4, audio.currentTime, .3);
  const start = seconds(); began = start; heart.beating = start + 1.1;
  heart.grow = [start, 1.15, 0, 1];
  cues = [
    ...[1, 0, 4, 3, 5, 2].map((k, i) => [.85 + i * .16, () => { const l = loveWord[k]; l.goal = 1; l.gv = 8; l.o[2] = 1.5; if (audio) bell([0, 4, 7, 9, 12, 16][i], later(), 1.4); }]),
    [1.0, () => confetti([0, 11, 3], 90, 13, { shapes: [3], colours: [linear('#ff2f6b'), linear('#ff86b8'), linear('#ffffff'), linear('#ffd23f')], size: [.14, .32], life: [4, 7], heavy: [2, 4], cone: [-Math.PI / 2, 1.5] })],
    [1.9, () => { heads.forEach(h => { h.laugh = seconds() + 2; }); giggle(9); }],
  ];
  history.pushState({ love: true }, '');
}
function leaveLove() {
  if (phase !== 'love') return;
  phase = 'play'; cues = []; body_.classList.remove('love'); $('back').hidden = true; loveWord.forEach(l => { l.goal = 0; }); heart.beating = 0;
  heart.grow = [seconds(), .9, 1, 0]; tell(WORDS.play, '', '#ff4f9a');
  if (audio && band) band.gain.setTargetAtTime(BAND, audio.currentTime, .3);
}

/* ---- fingers ---- */
const buzz = pattern => { if (navigator.vibrate) navigator.vibrate(pattern); };
function under(px, py) {                                          // which balloon is under the finger?
  let best = null, close = 1;
  for (const h of [...heads, heart]) { if (!h.spot || h.g < .3) continue; const [x, y] = onScreen(h.spot), r = h.wide * cam.unit * (h === heart ? 1.0 : 1.08), d = Math.hypot(px - x, py - y) / r - (h.at[2] > .5 ? .12 : 0); if (d < close) { close = d; best = h; } }
  return best;
}
$('stage').addEventListener('pointerdown', e => {
  lastTouch = seconds(); pointer = inWorld(e.clientX, e.clientY); wake();
  if (phase === 'old') {
    const [x, y] = onScreen(six.at), d = Math.hypot(e.clientX - x, e.clientY - y);
    if (d < six.size * cam.unit * 1.35) return letItFly();
    tuneUp();
    for (const b of NUMBERS) if (b !== six && b !== seven) { const [bx, by] = onScreen(b.at); if (Math.hypot(e.clientX - bx, e.clientY - by) < b.size * cam.unit * 1.15) { shove(b, any(-3, 3), 3, -8, 5); b.qv += 6; squeak(0, any(.8, 1.3)); } }
    shove(six, 0, 5, 0, 5);                                       // "me, me!"
  }
  else if (phase === 'new') { hold(true); try { $('stage').setPointerCapture(e.pointerId); } catch (_) {} }
  else if (phase === 'burst') { const h = under(e.clientX, e.clientY); if (h) { shove(h, 0, 0, -7, 3); h.qv += 9; squeak(); } else pop(e.clientX, e.clientY); }
  else if (phase === 'play') { const h = under(e.clientX, e.clientY); if (h === heart) love(); else if (h) touchFlower(h); else if (name.some(l => l.spot && Math.hypot(...onScreen(l.spot).map((v, k) => v - [e.clientX, e.clientY][k])) < 1.4 * cam.unit)) sing(); else pop(e.clientX, e.clientY); }
  else if (phase === 'love') { heart.qv += 9; shove(heart, 0, 0, 0, 2); thump(0, .9); confetti(inWorld(e.clientX, e.clientY, 11), 12, 8, { shapes: [3], colours: [linear('#ff2f6b'), linear('#ffb3d0'), [1, 1, 1]], size: [.13, .26], life: [1, 1.8] }); }
});
function sing() {                                                  // her name knows the song
  tuneUp(); name.forEach((l, i) => { shove(l, any(-2, 2), 6, -5, 4); bloop([4, 7, 12][i], i * .08, .6); confetti(l.spot, 14, 8); });
  if (beatNow() === null) strikeUp(1);
}
function pop(x, y) {                                               // even the empty sky answers
  tuneUp(); confetti(inWorld(x, y, 3), 12, 6, { shapes: [2, 3], size: [.12, .24], life: [.9, 1.8], heavy: [-.6, 1] }); bloop(pick([0, 2, 4, 7, 9, 12]), 0, .5);
}
let released = 0;
function hold(on) { if (phase !== 'new' && on) return; tuneUp(); holding = on; released = seconds(); breathe(on); if (on) { air = Math.min(1, air + .03); lastTouch = seconds(); } }
for (const type of ['pointerup', 'pointercancel', 'blur']) addEventListener(type, () => { if (holding) hold(false); });
addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons) { pointer = inWorld(e.clientX, e.clientY); lastTouch = seconds(); wake(); } });
for (const type of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(type, () => { if (audio) tuneUp(); }, { passive: true });      // phones only allow sound after a real tap
addEventListener('contextmenu', e => { if (e.target === $('stage')) e.preventDefault(); });
if (typeof DeviceOrientationEvent !== 'undefined' && !DeviceOrientationEvent.requestPermission) {
  let level = null;
  addEventListener('deviceorientation', e => {
    if (e.gamma === null || (phase !== 'play' && phase !== 'love')) return;
    level = level || [e.gamma, e.beta];
    const x = clamp((e.gamma - level[0]) / 22, -1, 1), y = clamp((e.beta - level[1]) / 22, -1, 1);
    if (Math.abs(x) + Math.abs(y) > .12 && !pointer) { world.tilt[0] = mix(world.tilt[0], x * .3, .2); world.tilt[1] = mix(world.tilt[1], -y * .22, .2); }
    level = [mix(level[0], e.gamma, .012), mix(level[1], e.beta, .012)];
  });
}
/* the same story with a keyboard */
function placeGo() { const [x, y] = onScreen(six.tall && wide ? six.wide : six.tall); $('go').style.transform = `translate(${x}px,${y}px)`; }
$('go').addEventListener('keydown', e => { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); if (phase === 'old') letItFly(); else if (phase === 'new' && !e.repeat) hold(true); });
$('go').addEventListener('keyup', () => { if (holding) hold(false); });
$('next').onclick = () => { lastTouch = seconds(); if (phase === 'love') return; const h = heads.find(o => !o.read && o.i > spoken) || heads.find(o => !o.read); if (h) touchFlower(h); else if (stage) love(); else { $('line').textContent = WORDS.love; $('more').textContent = ''; } };
const close = () => history.state && history.state.love ? history.back() : leaveLove();
$('back').onclick = close; addEventListener('popstate', leaveLove);
addEventListener('keydown', e => { if (e.key === 'Escape' && phase === 'love') close(); });
$('sound').onclick = () => {
  muted = !muted; body_.classList.toggle('muted', muted); $('sound').setAttribute('aria-label', muted ? WORDS.soundOn : WORDS.soundOff);
  if (desk) desk.gain.setTargetAtTime(muted ? 0 : LOUD, audio.currentTime, .04);
};
$('again').onclick = () => { try { localStorage.removeItem(KEY); } catch (_) {} location.reload(); };

/* ---- keep it: a picture the size of her own screen ---- */
$('keep').onclick = async () => {
  let picture;
  if (stage) {
    const ratio = devicePixelRatio || 1, tall = screen.height >= screen.width; let w = Math.round((tall ? screen.width : 430) * ratio), h = Math.round((tall ? screen.height : 932) * ratio);
    if (!tall) { w = 1290; h = 2796; }
    const less = Math.min(1, 2800 / h); w = Math.round(w * less); h = Math.round(h * less);
    const sheet = Object.assign(document.createElement('canvas'), { width: w, height: h }), pen = sheet.getContext('2d'), now = seconds();
    $('stage').width = w; $('stage').height = h;
    const c = fit(NAMED, [w * .03, h * .2, w * .97, h * .93]), { cords, balls } = move(now, .001, null);
    paint(now, cords, balls, c, 1, w, h); pen.drawImage($('stage'), 0, 0);
    Object.assign(pen, { font: `700 ${Math.round(w * .068)}px Marhey`, textAlign: 'center', direction: 'rtl', lineJoin: 'round', lineWidth: w * .02, strokeStyle: '#2f86e6', fillStyle: '#fff' });
    if (phase !== 'love') for (const ink of ['strokeText', 'fillText']) pen[ink](WORDS.hello, w / 2, c.y - 9.9 * c.unit);
    sharpness(quality);
    picture = await new Promise(done => sheet.toBlob(done, 'image/jpeg', .93));
  } else picture = await (await fetch('bouquet-balloons.jpg')).blob();
  const file = new File([picture], 'farah-2027.jpg', { type: 'image/jpeg' });
  if (navigator.canShare && navigator.canShare({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ files: [file] }); return; } catch (error) { if (error.name === 'AbortError') return; }
  }
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name });
  link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 4000);
};

/* ---- begin ---- */
$('dots').append(...heads.map(h => { const i = document.createElement('i'); i.style.setProperty('--c', h.tone); return i; }), Object.assign(document.createElement('i'), { style: '--c:#ff2b45' }));
document.addEventListener('visibilitychange', () => {
  if (desk) desk.gain.value = document.hidden || muted ? 0 : LOUD;
  if (document.hidden) return;
  if (audio) tuneUp();
  wake();
});
addEventListener('resize', resize); $('stage').addEventListener('webglcontextrestored', wake);
try { const seen = localStorage.getItem(KEY); anotherDay = !!seen && seen !== new Date().toDateString(); } catch (_) {}
resize(); Object.assign(cam, shot()); lastTouch = seconds();
if (!stage) { $('stage').hidden = true; $('still').src = 'bouquet-balloons.jpg'; $('still').hidden = false; }
if (!stage || anotherDay || query.has('bouquet')) finale();
else {
  say(WORDS.oldLine, WORDS.oldHow); $('go').setAttribute('aria-label', WORDS.oldHow); placeGo(); began = seconds();
  cues = NUMBERS.slice(0, 4).map((b, i) => [.15 + i * .16, () => { b.goal = 1; b.gv = 7; }]);
}
wake();
