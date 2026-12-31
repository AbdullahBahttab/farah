/* The band: a toy piano, a ukulele, a bass and two clapping hands, playing the old New Year song as if it were summer. */
const LOUD = .85, BAND = .62, BEAT = 60 / 128, SWING = .57;
let audio = null, desk = null, band = null, near = null, muted = false, hiss = null, blowing = null;
const pitch = n => 349.23 * 2 ** (n / 12);                       // 0 is F
const RHYTHM = [0, 1.5, 2, 3];
const SONG = [[0, 0, 0, 4], [2, 0, 2, 4], [0, 0, 4, 7], [9, , , 9], [7, 4, 4, 0], [2, 0, 2, 4], [0, -3, -3, -5], [0, , , 9],
              [7, 4, 4, 0], [2, 0, 2, 9], [7, 4, 4, 7], [9, , , 12], [7, 4, 4, 0], [2, 0, 2, 4], [0, -3, -3, -5], [0, , , -5]];
const I = [0, 4, 7, 12], V = [-5, -1, 2, 5], IV = [-7, -3, 0, 5], VI = [-8, -3, 0, 4];
const CHORDS = [I, V, I, IV, I, V, [VI, V], I, I, V, I, IV, I, V, [VI, V], I], ROOT = new Map([[I, 0], [V, -5], [IV, 5], [VI, -3]]);

function tuneUp() {
  const Context = window.AudioContext || window.webkitAudioContext;
  if (audio && audio.state !== 'running') audio.resume().catch(() => {});
  if (audio || !Context) return;
  audio = new Context();
  if (audio.state !== 'running') audio.resume().catch(() => {});
  desk = audio.createGain(); desk.gain.value = muted ? 0 : LOUD;
  band = audio.createGain(); band.gain.value = BAND; band.connect(desk);
  near = audio.createGain(); near.gain.value = 1.7; near.connect(desk);           // what she touches sounds closer than the band
  const press = audio.createDynamicsCompressor(), room = audio.createConvolver(), wet = audio.createGain();
  press.threshold.value = -10; press.ratio.value = 12; press.attack.value = .002; press.release.value = .18;
  const out = audio.createGain(); out.gain.value = .9;
  const echo = audio.createBuffer(2, audio.sampleRate * .9, audio.sampleRate);
  for (let c = 0; c < 2; c++) { const d = echo.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3; }
  room.buffer = echo; wet.gain.value = .16;
  desk.connect(press); desk.connect(room); room.connect(wet); wet.connect(press); press.connect(out); out.connect(audio.destination);
  hiss = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
  const h = hiss.getChannelData(0); for (let i = 0; i < h.length; i++) h[i] = Math.random() * 2 - 1;
}
/* one sound: a wave that slides from one pitch to another while it fades */
function tone(type, f0, f1, t, attack, ring, level, to = near, slide = ring) {
  const wave = audio.createOscillator(), gain = audio.createGain();
  wave.type = type; wave.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) wave.frequency.exponentialRampToValueAtTime(f1, t + slide);
  gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(level, t + attack); gain.gain.exponentialRampToValueAtTime(.0001, t + attack + ring);
  wave.connect(gain); gain.connect(to); wave.start(t); wave.stop(t + attack + ring + .03);
}
function rustle(t, length, level, type, f, q = 1, to = near, f1 = f) {
  const s = audio.createBufferSource(), filter = audio.createBiquadFilter(), gain = audio.createGain();
  s.buffer = hiss; filter.type = type; filter.Q.value = q; filter.frequency.setValueAtTime(f, t); if (f1 !== f) filter.frequency.exponentialRampToValueAtTime(f1, t + length);
  gain.gain.setValueAtTime(level, t); gain.gain.exponentialRampToValueAtTime(.0001, t + length);
  s.connect(filter); filter.connect(gain); gain.connect(to); s.start(t, Math.random()); s.stop(t + length + .02);
}
const later = (when = 0) => audio.currentTime + .01 + when;
function piano(n, t, loud = 1, to = near) {
  const f = pitch(n);
  tone('sine', f, f, t, .003, .55, .26 * loud, to); tone('sine', f * 2, f * 2, t, .002, .3, .12 * loud, to); tone('sine', f * 4.02, f * 4.02, t, .002, .11, .07 * loud, to); tone('triangle', f, f, t, .003, .2, .08 * loud, to);
}
function bell(n, t, loud = 1, to = near) { const f = pitch(n + 12); tone('sine', f, f, t, .003, 1.1, .12 * loud, to); tone('sine', f * 2.76, f * 2.76, t, .002, .35, .035 * loud, to); }

/* ---- noises of a good party; `when` is in seconds from now ---- */
const noise_ = make => (...a) => { if (audio) make(...a); };
const bloop = noise_((n, when = 0, loud = 1) => { const t = later(when), f = pitch(n); tone('sine', f * .45, f * 1.02, t, .006, .2, .3 * loud, near, .09); piano(n, t + .05, .8 * loud); });
const squeak = noise_((when = 0, high = 1) => { const t = later(when); tone('sine', 820 * high, 1480 * high, t, .01, .07, .07); tone('sine', 1500 * high, 1020 * high, t + .08, .008, .09, .06); });
const giggle = noise_((n = 7, when = 0) => { [0, 3, 1, 4, 2].forEach((d, i) => { const t = later(when + i * .088), f = pitch(n + d) * 2; tone('triangle', f * 1.08, f * .93, t, .012, .055, .13 - i * .012); }); });
const thump = noise_((when = 0, loud = 1) => { [[0, 1], [.2, .75]].forEach(([d, k]) => { const t = later(when + d); tone('sine', 128, 52, t, .006, .2, .62 * k * loud, near, .1); tone('triangle', 230, 120, t, .004, .07, .16 * k * loud); }); });
const bang = noise_(() => {
  const t = later(); rustle(t, .16, .9, 'highpass', 900, .6); rustle(t, .5, .4, 'lowpass', 900, .7); tone('sine', 190, 42, t, .002, .4, .6, near, .16);
  rustle(t + .05, 1.5, .16, 'highpass', 5200, .5); [0, 4, 7, 12, 16].forEach((n, i) => bell(n, t + .06 + i * .055, 1.2));
});
/* a balloon that was let go: rude, and very happy about it */
const letGo = noise_(length => {
  const t = later(), wave = audio.createOscillator(), lips = audio.createBiquadFilter(), gain = audio.createGain(), steps = Math.round(length * 26), f = new Float32Array(steps), g = new Float32Array(steps);
  for (let i = 0; i < steps; i++) { const k = i / (steps - 1); f[i] = (330 - 190 * k + 70 * Math.sin(k * 21)) * (.86 + Math.random() * .28); g[i] = (i % 2 ? .13 : .2) * (1 - k * k) * (Math.random() * .4 + .7); }
  g[steps - 1] = 0;
  wave.type = 'sawtooth'; wave.frequency.setValueCurveAtTime(f, t, length); gain.gain.setValueCurveAtTime(g, t, length);
  lips.type = 'bandpass'; lips.frequency.value = 760; lips.Q.value = .8;
  wave.connect(lips); lips.connect(gain); gain.connect(near); wave.start(t); wave.stop(t + length);
  rustle(t, length, .11, 'bandpass', 2600, .7, near, 1300); tone('triangle', 120, 70, t + length + .05, .01, .1, .22);
});
/* breath: starts when she presses, stops when she lets go */
const breathe = noise_(on => {
  if (on && !blowing) {
    const s = audio.createBufferSource(), filter = audio.createBiquadFilter(), gain = audio.createGain(), sing = audio.createOscillator(), soft = audio.createGain(), t = later();
    s.buffer = hiss; s.loop = true; filter.type = 'bandpass'; filter.Q.value = .8; filter.frequency.value = 900; gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(.26, t + .06);
    sing.type = 'sine'; sing.frequency.value = 170; soft.gain.setValueAtTime(0, t); soft.gain.linearRampToValueAtTime(.075, t + .1);
    s.connect(filter); filter.connect(gain); gain.connect(near); sing.connect(soft); soft.connect(near); s.start(t); sing.start(t);
    blowing = { s, filter, gain, sing, soft };
  } else if (!on && blowing) {
    const { s, gain, sing, soft } = blowing, t = later(); blowing = null;
    for (const g of [gain, soft]) g.gain.setTargetAtTime(0, t, .03);
    s.stop(t + .25); sing.stop(t + .25);
  }
});
function breath(full) { if (blowing) { blowing.filter.frequency.setTargetAtTime(700 + 2200 * full, audio.currentTime, .05); blowing.sing.frequency.setTargetAtTime(160 + 420 * full * full, audio.currentTime, .05); } }

/* ---- the song, one bar at a time ---- */
let songStart = 0, nextBar = 0, lastBar = 0;
const songTime = () => audio ? audio.currentTime : seconds();       // a silent phone can still dance
function strikeUp(wait, bars = 33) {
  songStart = songTime() + wait; nextBar = 0; lastBar = bars;
  if (audio) { band.gain.cancelScheduledValues(0); band.gain.value = BAND; piano(-5, songStart - BEAT, .8, band); }
}
function playOn() {
  if (!audio || nextBar >= lastBar) return;
  while (nextBar < lastBar && songStart + nextBar * 4 * BEAT < audio.currentTime + .9) bar(nextBar++);
}
function bar(k) {
  const t0 = songStart + k * 4 * BEAT, line = SONG[k % 16], full = k > 3, last = k === lastBar - 1, at = b => t0 + (Math.floor(b) + (b % 1 ? SWING : 0)) * BEAT;
  if (t0 < audio.currentTime - .2) return;
  const chord = b => { const c = CHORDS[k % 16]; return Array.isArray(c[0]) ? c[b < 2 ? 0 : 1] : c; };
  line.forEach((n, i) => { if (n === undefined || (last && i)) return; piano(n, at(RHYTHM[i]), 1, band); if (full) bell(n, at(RHYTHM[i]), k % 16 > 7 ? .9 : .5, band); });
  for (let b = 0; b < (last ? 1 : 4); b++) {
    const c = chord(b), root = pitch(ROOT.get(c)) / 2, low = b % 2 ? 0 : b ? pitch(c[2]) / 4 : root > 200 ? root / 2 : root;
    if (low) { tone('triangle', low, low, at(b), .008, .3, .34, band); tone('sine', low * 2, low * 2, at(b), .006, .16, .1, band); }
    if (full || k > 0) c.forEach((n, i) => { const f = pitch(n + 12); tone('triangle', f, f, at(b + .5) + i * .011, .003, .14, .045, band); tone('sine', f, f, at(b + .5) + i * .011, .002, .2, .03, band); });
    for (const half of [0, .5]) rustle(at(b + half), .05, half ? .05 : .028, 'highpass', 7000, .7, band);
    if (full && b % 2) for (const d of [0, .012, .026]) rustle(at(b) + d, .1, .16, 'bandpass', 1500, .9, band);
    if (full && !(b % 2)) tone('sine', 120, 48, at(b), .003, .16, .34, band, .08);
  }
  if (last) [0, 4, 7, 12].forEach((n, i) => bell(n, at(0) + i * .05, 1, band));
}
const beatNow = () => { const t = songTime(); return lastBar && !(audio && audio.state !== 'running') && t > songStart - BEAT && t < songStart + (lastBar - .5) * 4 * BEAT ? (t - songStart) / BEAT : null; };
