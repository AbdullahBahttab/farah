/* The story: one missing stitch, a year of flowers, and a side nobody sees. */
const $ = id => document.getElementById(id), body = document.body, card = $('card');
const query = new URLSearchParams(location.search);
const today = query.has('on') ? new Date(query.get('on') + 'T12:00') : new Date();   // ?on=2027-05-01 previews another day
const inNewYear = today >= new Date(2027, 0, 1), thisMonth = inNewYear ? today.getMonth() + 1 : 1;
const isOpen = month => month === 1 || today >= new Date(2027, month - 1, 1);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = v => Math.min(1, Math.max(0, v)), mix = (a, b, t) => a + (b - a) * t, smooth = t => (t = clamp(t)) * t * (3 - 2 * t);
const glide = t => (t = clamp(t)) < .5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2;
const seconds = () => performance.now() / 1000;

let stage = null;
try { stage = createStage($('stage')); } catch (error) { console.error(error); }

/* ------------------------------------------------ camera */
const view = { x: 0, y: 0, zoom: 1, turn: 0, time: 0, day: 0, light: [-.4, -.62], lamp: [30, 452, 215], bee: null };
const eye = { x: 0, y: 0, zoom: 1 };
let W = 0, H = 0, wide = false, quality = 1, scale = 1;
let scene = 'name', phase = 'ask', tween = null, spin = null, sewnAt = 0;

function fit([x0, y0, x1, y1], [left, top, right, bottom]) {
  const zoom = Math.min((right - left) / (x1 - x0), (bottom - top) / (y1 - y0));
  return { zoom, x: (left + right) / 2 - (x0 + x1) / 2 * zoom, y: (top + bottom) / 2 - (y0 + y1) / 2 * zoom };
}
const WHOLE = [-HOOP.rx - 48, -HOOP.ry - 62, HOOP.rx + 48, HOOP.ry + 48];
function shot() {
  if (scene === 'name') {
    const [x0, y0, x1, y1] = HOOP.name, zoom = Math.min(W * .6, H * .46, 560) / (x1 - x0);
    return { zoom, x: W / 2 - (x0 + x1) / 2 * zoom, y: H * .63 - (y0 + y1) / 2 * zoom };
  }
  if (scene === 'bouquet') return fit(WHOLE, wide ? [W * .03, 16, W * .62, H - 16] : [6, 6, W - 6, H - $('after').offsetHeight - 26]);
  const beside = wide ? [W * .04, 24, W * .6, H - 24] : [12, 12, W - 12, H - card.offsetHeight - 4];
  if (scene === 'back') return fit(WHOLE, beside);
  const [x, y, r] = HOOP.places[scene - 1], reach = r * 1.2;
  return fit([x - reach, y - reach, x + reach, y + reach], beside);
}
function travel(to, duration) {
  tween = { from: { ...eye }, start: seconds(), duration: calm ? 0 : duration };
  scene = to;
  wake();
}
function moveCamera(now) {
  const to = shot();
  if (!tween) { Object.assign(eye, to); return; }
  const { from, start, duration } = tween, k = duration ? glide((now - start) / duration) : 1;
  const zoom = from.zoom * (to.zoom / from.zoom) ** k;
  const pan = Math.abs(from.zoom / to.zoom - 1) < .02 ? k : (1 / from.zoom - 1 / zoom) / (1 / from.zoom - 1 / to.zoom);
  for (const [axis, middle] of [['x', W / 2], ['y', H / 2]])
    eye[axis] = middle - mix((middle - from[axis]) / from.zoom, (middle - to[axis]) / to.zoom, pan) * zoom;
  eye.zoom = zoom;
  if (k === 1) tween = null;
}
function sharpness(share) {              // canvas pixels per screen pixel, never more than the eye can use
  scale = Math.min(devicePixelRatio || 1, 2) * share;
  scale *= Math.min(1, Math.sqrt(3.4e6 / (W * H * scale * scale)));
  if (stage) { $('stage').width = Math.round(W * scale); $('stage').height = Math.round(H * scale); }
  odd = false;                            // a resized canvas is empty: paint it on the very next frame
}
function resize() {
  W = innerWidth; H = innerHeight; wide = W >= 600 && W / H >= 1.1;
  sharpness(quality); place(); wake();
}
/* buttons and the needle sit on top of the cloth, so they follow it */
function place() {
  const at = shot(), css = body.style;
  if (scene === 'name') {
    const [x, y, r] = HOOP.dot;
    css.setProperty('--x', at.x + x * at.zoom + 'px'); css.setProperty('--y', at.y + y * at.zoom + 'px');
    css.setProperty('--r', r * at.zoom + 1 + 'px'); css.setProperty('--size', Math.max(84, r * at.zoom * 4) + 'px');
    css.setProperty('--needle', clamp(at.zoom / 1.5) * .35 + .75);
  }
  if (scene === 'bouquet') HOOP.places.forEach(([x, y, r], i) => {
    const s = $('spots').children[i].style;
    s.left = at.x + x * at.zoom + 'px'; s.top = at.y + y * at.zoom + 'px'; s.width = s.height = 2 * r * at.zoom + 'px';
  });
  if (!stage && scene !== 'name') {
    const s = $('still').style;
    s.left = at.x - 538 * at.zoom + 'px'; s.top = at.y - 638 * at.zoom + 'px'; s.width = 1076 * at.zoom + 'px'; s.height = 1276 * at.zoom + 'px';
  }
}

/* ------------------------------------------------ light: follows a finger, a mouse, or a tilted phone */
let aim = null, lastTouch = 0;
function shine(x, y) { aim = [x, y]; lastTouch = seconds(); wake(); }
addEventListener('pointermove', e => shine((e.clientX / W - .5) * 1.9, (e.clientY / H - .5) * 1.9));
addEventListener('pointerdown', e => shine((e.clientX / W - .5) * 1.9, (e.clientY / H - .5) * 1.9));
if (typeof DeviceOrientationEvent !== 'undefined' && !DeviceOrientationEvent.requestPermission) {
  let level = null;
  addEventListener('deviceorientation', e => {
    if (e.gamma === null || phase === 'ask') return;
    level = level || [e.gamma, e.beta];
    const x = e.gamma - level[0], y = e.beta - level[1];
    if (Math.abs(x) + Math.abs(y) > 2.5) shine(Math.max(-1, Math.min(1, x / 24)) - .3, Math.max(-1, Math.min(1, y / 24)) - .5);
    level = [mix(level[0], e.gamma, .01), mix(level[1], e.beta, .01)];
  });
}
function moveLight(now) {
  if (aim && now - lastTouch > 3.5) aim = null;
  const to = aim || (calm ? [-.4, -.62] : [-.38 + .42 * Math.sin(now * .55), -.62 + .16 * Math.cos(now * .43)]);
  view.light = view.light.map((v, i) => mix(v, to[i], .07));
}

/* ------------------------------------------------ the bee */
const bee = { x: 0, y: 0, angle: 0, flap: 1, flown: 60, scale: 1 };
let flight = null;
function flyTo(month) {
  const [x, y, r] = HOOP.places[month - 1], goal = [x + r * .5, y - r * .6];
  if (!view.bee && calm) { Object.assign(bee, { x: goal[0], y: goal[1], angle: -2.4 }); view.bee = bee; return; }
  const from = view.bee ? [bee.x, bee.y] : [HOOP.rx + 420, -360], dx = goal[0] - from[0], dy = goal[1] - from[1], d = Math.hypot(dx, dy);
  if (d < 4) return;
  const ux = dx / d, uy = dy / d, side = ux > 0 ? 1 : -1, r2 = Math.min(58, d * .3);
  const spot = (along, off) => [from[0] + dx * along - uy * off * side, from[1] + dy * along + ux * off * side];
  const knots = [from, spot(.2, -r2 * .7), spot(.45, -r2 * .2), spot(.45 + r2 / d, -r2 * 1.1), spot(.45, -r2 * 2), spot(.45 - r2 / d, -r2 * 1.1), spot(.5, -r2 * .1), spot(.8, r2 * .5), goal];
  const line = [], at = i => knots[Math.max(0, Math.min(knots.length - 1, i))];
  for (let i = 0; i < knots.length - 1; i++) for (let s = 0; s < 14; s++) {
    const t = s / 14, [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    line.push([0, 1].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - e[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + e[k]) * t ** 3)));
  }
  line.push(goal);
  const marks = [0];
  for (let i = 1; i < line.length; i++) marks.push(marks[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const total = marks[marks.length - 1], duration = Math.min(2.6, .7 + total / 620);
  const point = far => { let i = marks.findIndex(m => m >= far); if (i < 1) i = 1; const t = (far - marks[i - 1]) / (marks[i] - marks[i - 1] || 1); return [0, 1].map(k => mix(line[i - 1][k], line[i][k], t)); };
  const dashes = [], when = far => { let lo = 0, hi = 1; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; smooth(m) * total < far ? lo = m : hi = m; } return lo * duration; };
  for (let far = 6; far < total - 30; far += 15) {
    const a = point(far), b = point(far + 8.5);
    if ([a, b].every(p => Math.hypot(p[0] / (HOOP.rx - 10), p[1] / (HOOP.ry - 10)) < 1)) dashes.push([...a, ...b, when(far + 26)]);
  }
  if (stage) stage.trail(dashes);
  flight = { point, total, duration, start: seconds(), turn: bee.angle };
  view.bee = bee;
}
function moveBee(now) {
  if (!flight) return;
  const t = (now - flight.start) / flight.duration, far = smooth(t) * flight.total, [x, y] = flight.point(far), [ax, ay] = flight.point(Math.min(flight.total, far + 8));
  const heading = Math.atan2(ay - y, ax - x), settle = smooth((t - .86) / .14);
  bee.x = x; bee.y = y; bee.flown = now - flight.start;
  if (t < .97) flight.turn = heading;
  let rest = -2.35 - flight.turn; rest -= Math.round(rest / 6.2832) * 6.2832;
  bee.angle = flight.turn + rest * settle;
  bee.flap = t < 1 ? .62 + .38 * Math.sin(now * 75) : 1;
  if (t >= 1) { flight = null; bee.flown = 60; }
}

/* ------------------------------------------------ music box */
const LOUD = .8;
let audio = null, desk = null, muted = false;
const PITCH = n => 698.46 * 2 ** (n / 12);
const TUNE = [-5, 0, 0, 0, 4, 2, 0, 2, 4, 0, 0, 4, 7, 9];                       // pick-up, twelve flowers, and where they land
const REST = [[15, 9], [16, 7], [17.5, 4], [18, 4], [19, 0], [20, 2], [21.5, 0], [22, 2], [23, 4], [24, 0], [25.5, -3], [26, -3], [27, -5], [28, 0]];
const UNDER = [[0, -24], [2, -17], [4, -24], [6, -14], [8, -24], [10, -17], [12, -19], [14, -12], [16, -24], [18, -17], [20, -24], [22, -14], [24, -22], [26, -17], [28, -24], [28, -17], [28, -8]];
function tuneUp() {
  const Context = window.AudioContext || window.webkitAudioContext;
  if (audio && audio.state !== 'running') audio.resume();
  if (audio || !Context) return;
  audio = new Context();
  if (audio.state === 'suspended') audio.resume();
  desk = audio.createGain(); desk.gain.value = muted ? 0 : LOUD;
  const press = audio.createDynamicsCompressor(), room = audio.createConvolver(), wet = audio.createGain();
  const echo = audio.createBuffer(2, audio.sampleRate * 1.9, audio.sampleRate);
  for (let c = 0; c < 2; c++) { const d = echo.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3.2; }
  room.buffer = echo; wet.gain.value = .3;
  desk.connect(press); desk.connect(room); room.connect(wet); wet.connect(press); press.connect(audio.destination);
}
function pluck(n, when = 0, loud = 1) {
  if (!audio) return;
  const t = audio.currentTime + when, f = PITCH(n), low = n < -6;
  for (const [ratio, level, ring] of low ? [[1, .3, 1.9], [2, .08, .9]] : [[1, .34, 1.7], [2, .09, .8], [3.01, .05, .4], [6.3, .035, .09]]) {
    const tone = audio.createOscillator(), gain = audio.createGain();
    tone.frequency.value = f * ratio;
    gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(level * loud, t + .004); gain.gain.exponentialRampToValueAtTime(.0001, t + ring);
    tone.connect(gain); gain.connect(desk); tone.start(t); tone.stop(t + ring + .05);
  }
}
function play() {
  const from = TIME.tap, beat = TIME.beat, first = TIME.first - from;
  pluck(12, TIME.dot - from, .9); pluck(-12, TIME.dot - from, .8);
  [-12, -8, -5, 0, 4, 7].forEach((n, i) => pluck(n, TIME.stems - from + i * .13, .42));
  pluck(TUNE[0], first - beat, .8);
  TIME.rhythm.forEach((b, i) => pluck(TUNE[i + 1], first + b * beat, i % 4 ? .8 : 1));
  pluck(TUNE[13], first + 12 * beat);
  REST.forEach(([b, n]) => pluck(n, first + b * beat, b === 28 ? 1 : .82));
  UNDER.forEach(([b, n]) => pluck(n, first + b * beat, .62));
}

/* ------------------------------------------------ the frame loop: runs only while something moves */
let looping = false, before = 0, pace = 16, odd = false, lastWake = 0;
function wake() {
  lastWake = seconds();
  if (looping) return;
  looping = true; before = 0;
  if (quality < 1) sharpness(quality);
  requestAnimationFrame(frame);
}
function paint() { if (stage) stage.draw({ ...view, x: eye.x * scale, y: eye.y * scale, zoom: eye.zoom * scale }); }
function frame() {
  const now = seconds(), gap = before ? now - before : 0;
  if (phase === 'ask') view.time = Math.min(TIME.tap - .05, view.time + Math.min(.12, gap));
  if (phase === 'show') { view.time = TIME.tap + now - sewnAt; story(); }
  const sewing = phase === 'show' || (phase === 'ask' && view.time < TIME.tap - .06), busy = sewing || tween || spin || flight;
  if (!busy && now - lastWake > 14) {                    // nothing left to move: one last picture at full sharpness, then rest
    looping = false;
    if (quality < 1) sharpness(1);
    paint(); return;
  }
  if (gap && gap < .25) {                                // an older phone gets fewer pixels while things move
    pace = mix(pace, gap * 1000, .06);
    if (pace > 38 && quality > .7) { quality *= .85; pace = 18; sharpness(quality); }
  }
  before = now;
  moveCamera(now); moveLight(now); moveBee(now);
  if (spin) {
    const k = calm ? 1 : glide((now - spin.start) / 1.25);
    view.turn = mix(spin.from, spin.to, k);
    if (k === 1) spin = null;
  }
  bee.scale = Math.min(1.55, Math.max(1, .7 / eye.zoom));   // still easy to spot when the whole hoop is in view
  odd = !odd;
  if (busy || odd) paint();
  requestAnimationFrame(frame);
}

/* ------------------------------------------------ the show */
let cues = [];
function story() {
  const t = view.time, up = smooth((t - TIME.thread) / (TIME.first + 1 - TIME.thread));
  view.day = smooth((t - TIME.dawn[0]) / (TIME.dawn[1] - TIME.dawn[0]));
  view.lamp = [mix(30, 0, up), mix(452, -20, up), mix(215, 520, up)];
  if (view.day > .45 && body.classList.contains('night')) morning();
  while (cues.length && cues[0][0] <= t) cues.shift()[1]();
}
function morning() {
  body.classList.replace('night', 'day');
  document.querySelector('meta[name=theme-color]').content = '#eadcc4';
}
function sew() {
  if (phase !== 'ask') return;
  try { localStorage.setItem('farah-2027', today.toDateString()); } catch (_) {}
  tuneUp(); play();
  if (navigator.vibrate) navigator.vibrate(14);
  $('needle').classList.add('sew'); body.classList.remove('asking');
  setTimeout(() => { $('ask').hidden = true; }, 900);
  if (calm || !stage) return arrive();
  phase = 'show'; sewnAt = seconds();
  cues = [
    [TIME.thread - .25, () => { $('needle').classList.remove('sew'); travel('bouquet', TIME.first - TIME.thread + 1.1); }],
    ...WORDS.flowers.map(([month], i) => [TIME.first + TIME.rhythm[i] * TIME.beat, () => {
      const m = $('month'); m.textContent = month; m.classList.remove('now'); void m.offsetWidth; m.classList.add('now');
    }]),
    [TIME.year + .5, arrive],
  ].sort((a, b) => a[0] - b[0]);
  wake();
}
function arrive() {
  $('needle').classList.remove('sew');
  $('sewn').textContent = WORDS.sewn;
  $('again').hidden = false;
  if (scene === 'name') scene = 'bouquet';
  if (phase !== 'show') { Object.assign(view, { day: 1, time: 60 }); }
  body.classList.remove('asking'); morning(); body.classList.add('bouquet'); $('month').textContent = '';
  $('after').inert = false;
  setTimeout(() => { if (scene === 'bouquet') flyTo(thisMonth); wake(); }, calm ? 0 : 900);
  setTimeout(() => { phase = 'open'; Object.assign(view, { day: 1, time: 60 }); }, phase === 'show' ? 1800 : 0);
  place(); wake();
}

/* ------------------------------------------------ reading a flower, or the back of the cloth */
const paragraph = (text, tag = 'p') => { const p = document.createElement(tag); p.textContent = text; return p; };
function show(label, title, text, letter) {
  $('card-label').textContent = label; $('card-title').textContent = title;
  $('card-text').replaceChildren(...text.map(t => paragraph(t)));
  $('card-letter').className = letter.shut ? 'shut' : '';
  $('card-letter').replaceChildren(...(letter.shut ? [document.createElement('i')] : []));      // the row of red crosses that keeps it shut
  if (letter.from) $('card-letter').append(paragraph(letter.from, 'small'));
  $('card-letter').append(paragraph(letter.text));
  $('card-nav').hidden = scene === 'back'; $('card-nav').style.display = scene === 'back' ? 'none' : '';
  document.querySelector('.cloth').scrollTop = 0;
}
function read(month) {
  const first = !body.classList.contains('reading'), [name, flower, why, letter] = WORDS.flowers[month - 1];
  scene = month;
  show(name, flower, [why], isOpen(month) ? { from: WORDS.letterOf.replace('{month}', name), text: letter } : { shut: true, text: WORDS.shut.replace('{month}', name) });
  const near = step => (month - 1 + step + 12) % 12;
  $('previous').querySelector('span').textContent = WORDS.flowers[near(-1)][0]; $('next').querySelector('span').textContent = WORDS.flowers[near(1)][0];
  $('previous').onclick = () => read(near(-1) + 1); $('next').onclick = () => read(near(1) + 1);
  document.querySelectorAll('.start').forEach(s => s.classList.remove('start'));
  reveal(first);
  travel(month, first ? 1.3 : 1.5); flyTo(month); tuneUp(); pluck(TUNE[month], 0, .9);
}
function turnOver() {
  scene = 'back';
  show(WORDS.backLabel, WORDS.backTitle, WORDS.backText, { text: WORDS.backWish });
  reveal(true);
  travel('back', 1.25); spin = { from: view.turn, to: Math.PI, start: seconds() };
  tuneUp(); [0, 4, 7].forEach((n, i) => pluck(n - 12, i * .11, .6));
}
function reveal(first) {
  body.classList.remove('bouquet'); body.classList.add('reading');
  $('after').inert = true; card.inert = false;
  $('card-title').focus({ preventScroll: true });
  if (first) history.pushState({ reading: true }, '');
}
function leave() {
  if (!body.classList.contains('reading')) return;
  const was = scene;
  body.classList.remove('reading'); body.classList.add('bouquet');
  $('after').inert = false; card.inert = true;
  if (was === 'back') spin = { from: view.turn, to: 0, start: seconds() };
  travel('bouquet', 1.2); place();
  (was === 'back' ? $('turn') : $('spots').children[was - 1]).focus({ preventScroll: true });
}
addEventListener('popstate', leave);
const close = () => history.state && history.state.reading ? history.back() : leave();

/* ------------------------------------------------ keep it: a picture the size of her own screen */
async function keep() {
  const canvas = $('stage'), ratio = devicePixelRatio || 1, tall = screen.height >= screen.width;
  let w = Math.round(screen.width * ratio), h = Math.round(screen.height * ratio);
  if (!tall) { w = 1290; h = 2796; }
  const fitted = Math.min(1, 3000 / Math.max(w, h)); w = Math.round(w * fitted); h = Math.round(h * fitted);
  let picture;
  if (stage) {
    canvas.width = w; canvas.height = h;
    const at = fit(WHOLE, [w * .025, h * .2, w * .975, h * .94]);
    stage.draw({ ...view, ...at, turn: 0, time: 60, day: 1, light: [-.45, -.6], bee: view.bee && { ...bee, flap: 1, flown: 0 } });
    picture = await new Promise(done => { canvas.toBlob(done, 'image/jpeg', .93); resize(); });
  } else picture = await (await fetch('bouquet.jpg')).blob();
  const file = new File([picture], 'farah-2027.jpg', { type: 'image/jpeg' });
  if (navigator.canShare && navigator.canShare({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ files: [file] }); return; } catch (error) { if (error.name === 'AbortError') return; }
  }
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name });
  link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 4000);
}

/* ------------------------------------------------ begin */
$('ask-line').textContent = inNewYear ? WORDS.askAfter : WORDS.askBefore;
WORDS.flowers.forEach(([month, flower], i) => {
  const spot = document.createElement('button');
  spot.type = 'button'; spot.className = 'spot' + (i + 1 === thisMonth ? ' start' : ''); spot.setAttribute('aria-label', `${month}: ${flower}`);
  spot.onclick = () => read(i + 1);
  $('spots').append(spot);
});
$('dot').onclick = sew; $('stage').addEventListener('click', sew);
$('turn').onclick = turnOver; $('keep').onclick = keep; $('close').onclick = close;
$('sound').onclick = () => {
  muted = !muted; body.classList.toggle('muted', muted);
  $('sound').setAttribute('aria-label', muted ? WORDS.soundOn : WORDS.soundOff);
  if (desk) desk.gain.setTargetAtTime(muted ? 0 : LOUD, audio.currentTime, .05);
};
$('again').onclick = () => { try { localStorage.removeItem('farah-2027'); } catch (_) {} location.reload(); };
addEventListener('keydown', e => {
  if (!body.classList.contains('reading')) return;
  if (e.key === 'Escape') close();
  if (scene !== 'back' && e.key === 'ArrowLeft') $('next').click();
  if (scene !== 'back' && e.key === 'ArrowRight') $('previous').click();
});
let swipe = null;
$('stage').addEventListener('pointerdown', e => { swipe = [e.clientX, e.clientY]; });
$('stage').addEventListener('pointerup', e => {
  if (!swipe || typeof scene !== 'number') return;
  const dx = e.clientX - swipe[0], dy = e.clientY - swipe[1]; swipe = null;
  if (Math.abs(dx) > 48 && Math.abs(dx) > 1.6 * Math.abs(dy)) (dx > 0 ? $('next') : $('previous')).click();
});
document.addEventListener('visibilitychange', () => {
  if (desk) desk.gain.value = document.hidden || muted ? 0 : LOUD;
  if (document.hidden) return;
  if (audio && audio.state !== 'running') audio.resume();
  wake();
});
addEventListener('resize', resize);
$('stage').addEventListener('webglcontextrestored', wake);
if (!stage) { $('stage').hidden = true; $('still').src = 'bouquet.jpg'; $('still').hidden = false; $('turn').hidden = true; }

let seen = null;
try { seen = localStorage.getItem('farah-2027'); } catch (_) {}
resize(); Object.assign(eye, shot());
if ((seen && seen !== today.toDateString()) || !stage) { phase = 'open'; scene = 'bouquet'; arrive(); Object.assign(eye, shot()); }   // back another day: her stitch is still there
