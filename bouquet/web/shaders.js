/* ---- light and air, shared by every shader ---- */
const COMMON = `#version 300 es
precision highp float;
uniform vec2 uScreen;                   // canvas size in pixels
uniform vec4 uCam;                      // pixels per unit, where the middle of the world lands (x, y), distance of the eye
uniform vec3 uWave;                     // the morning spreads as a circle: centre and radius in pixels
uniform float uTime;
uniform vec3 uSun;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float morning(vec2 pixel){ return smoothstep(-28., 28., uWave.z - distance(pixel, uWave.xy)); }
vec3 skyAt(float h, float day){         // h: 0 at the bottom of the sky, 1 at the top
  vec3 dusk = mix(vec3(1., .34, .22), vec3(.86, .1, .36), smoothstep(0., .34, h));
  dusk = mix(dusk, vec3(.28, .05, .42), smoothstep(.26, .66, h)); dusk = mix(dusk, vec3(.055, .025, .22), smoothstep(.6, 1.05, h));
  vec3 noon = mix(vec3(1., .46, .42), vec3(1., .74, .62), smoothstep(-.02, .2, h)); noon = mix(noon, vec3(.50, .86, .98), smoothstep(.16, .46, h));
  noon = mix(noon, vec3(.12, .58, 1.), smoothstep(.4, .8, h)); noon = mix(noon, vec3(.03, .33, .9), smoothstep(.75, 1.1, h));
  return mix(dusk, noon, day);
}
vec3 glowAt(float day){ return mix(vec3(1.22, .74, .60), vec3(1.16, 1.04, .9), day); }      // the light of the sun
vec3 airAt(float day){ return mix(vec3(.70, .46, .84), vec3(.74, .84, .98), day); }          // and of everything around
vec3 finish(vec3 c){ c = c / (1. + max(c - .8, 0.) * .55); return pow(max(c, 0.), vec3(1. / 2.2)); }
`;

/* ---- balloons: every petal, leaf and letter is a flat outline filled with air ---- */
const SKIN_VS = COMMON + `
layout(location=0) in vec2 aPos;
layout(location=1) in vec2 aLean;       // slope of the air pressure
layout(location=2) in float aAir;
layout(location=3) in vec4 m0;          // three columns, and the position in the fourth numbers
layout(location=4) in vec4 m1;
layout(location=5) in vec4 m2;
layout(location=6) in vec4 inner;       // colour at the base + material
layout(location=7) in vec4 outer;       // colour at the tip + how far it is blown up
layout(location=8) in vec4 form;        // curl across, curl along, shade near the base, which flower it belongs to
layout(location=9) in vec4 mood;        // for faces: look x, look y, laughing, eyes closed
uniform vec3 uShape;                    // size, air, slope: undo the packing
uniform float uSide;                    // +1 front, -1 back
uniform vec4 uBalls[24];                // every flower head as a ball: its neighbours fall into its shade
uniform int uBallCount;
out vec2 vPos; out vec2 vLean; out float vAir; out vec3 vWorld; out vec2 vShade;
flat out mat3 vTurn; flat out vec4 vInner; flat out vec4 vOuter; flat out vec4 vForm; flat out vec4 vMood; flat out float vSide;
void main(){
  vec2 p = aPos * uShape.x, g = aLean * uShape.z;
  float air = max(aAir * uShape.y, 0.), root = sqrt(air), puff = outer.a;
  vec3 local = vec3(p, uSide * puff * root + form.x * p.x * p.x + form.y * p.y * p.y);
  vec3 P = m0.xyz * local.x + m1.xyz * local.y + m2.xyz * local.z + vec3(m0.w, m1.w, m2.w);
  vTurn = mat3(cross(m1.xyz, m2.xyz), cross(m2.xyz, m0.xyz), cross(m0.xyz, m1.xyz));
  vec3 N = normalize(vTurn * vec3(-puff * g - uSide * 4. * root * form.xy * p, uSide * 2. * root) + 1e-6);
  float open = 1., sun = 1.;
  for (int i = 0; i < uBallCount; i++) {
    if (float(i) == form.w) continue;
    vec3 d = uBalls[i].xyz - P; float far = dot(d, d), r = uBalls[i].w, along = dot(d, uSun);
    open *= 1. - .8 * clamp(max(dot(N, d) / sqrt(far), 0.) * r * r / far, 0., 1.);
    if (along > 0.) sun *= 1. - .62 * smoothstep(r * 1.25, r * .45, sqrt(max(far - along * along, 0.))) * smoothstep(0., r, along);
  }
  vShade = vec2(open, sun);
  vPos = p; vLean = g; vAir = air; vWorld = P; vInner = inner; vOuter = outer; vForm = form; vMood = mood; vSide = uSide;
  float w = 1. - P.z / uCam.w;
  gl_Position = vec4((P.xy * uCam.x * 2. + (uCam.yz * 2. - uScreen) * w) / uScreen, -P.z / 40. * w, w);
}`;

const SKIN_FS = COMMON + `
in vec2 vPos; in vec2 vLean; in float vAir; in vec3 vWorld; in vec2 vShade;
flat in mat3 vTurn; flat in vec4 vInner; flat in vec4 vOuter; flat in vec4 vForm; flat in vec4 vMood; flat in float vSide;
out vec4 outColour;
float pane(vec3 r, vec3 towards, vec2 size, float soft){       // a bright window somewhere in the room, mirrored in the skin
  vec3 side = normalize(cross(vec3(0., 1., 0.), towards)), up = cross(towards, side);
  float k = dot(r, towards); if (k <= .05) return 0.;
  vec2 q = smoothstep(size + soft, size - soft, abs(vec2(dot(r, side), dot(r, up)) / k));
  return q.x * q.y;
}
vec3 room(vec3 r, float day){                                  // what a shiny skin sees around it: the sky, in three broad strokes
  vec3 low = mix(vec3(.62, .13, .30), vec3(1., .66, .56), day), level = mix(vec3(.60, .09, .40), vec3(.66, .88, .94), day), high = mix(vec3(.12, .04, .30), vec3(.07, .46, .96), day);
  return r.y < 0. ? mix(level, low, min(-r.y * 1.6, 1.)) : mix(level, high, r.y);
}
float blob(vec2 p, vec2 size){ return length(p / size) - 1.; }
void main(){
  float day = morning(gl_FragCoord.xy), root = sqrt(max(vAir, 0.)), puff = vOuter.a, kind = vInner.a;
  vec2 p = vPos, g = vLean;
  vec3 n = vec3(-puff * g - vSide * 4. * root * vForm.xy * p, vSide * (2. * root + .012));
  bool foil = kind > .5 && kind < 1.5, face = kind > 1.5 && kind < 3.5, leaf = kind > 3.5 && kind < 4.5;
  float slack = clamp(1.25 - puff, 0., 1.);                    // a balloon that needs air is full of creases
  if (foil) {
    vec2 to = g / max(dot(g, g), 1e-5), seam = p - to * vAir, along = normalize(vec2(-g.y, g.x) + 1e-6);
    float near = exp(-vAir / max(dot(g, g), 1e-4) * 9.);
    float a = noise((seam + along * .03) * 11.) - noise((seam - along * .03) * 11.);
    float b = noise(p * 5. + 3.) - noise(p * 5. + 3. + along * .12);
    n.xy += along * (a * near * (.55 + slack * 1.4) * .34 + b * slack * 1.5) * (.12 + length(n)) + (vec2(noise(p * 7. + 1.), noise(p * 7. + 9.)) - .5) * slack * slack * 1.3 * length(n);
  }
  if (leaf) n.x += sign(p.x) * .5 * exp(-abs(p.x) * 26.) * root * 2.;
  vec3 N = normalize(vTurn * n), V = normalize(vec3(0., 0., uCam.w) - vWorld), R = reflect(-V, N);
  float nv = clamp(dot(N, V), 0., 1.), rim = (1. - nv) * (1. - nv), lit = dot(N, uSun); rim *= rim;
  float t = face ? length(p) : clamp(p.y, 0., 1.);
  vec3 base = mix(vInner.rgb, vOuter.rgb, foil ? .5 + .5 * clamp(p.y, -1., 1.) : smoothstep(face ? .2 : .05, face ? 1. : .95, t));
  float depth = face || foil ? 1. : mix(1. - vForm.z, 1., smoothstep(.0, .62, t));       // petals are darker where they meet
  float open = vShade.x * depth, sun = mix(.45, 1., vShade.y) * mix(.6, 1., depth);
  vec3 glow = glowAt(day), air = airAt(day);

  if (face) {                                                  // two eyes, a smile, warm cheeks
    vec2 q = p * vec2(1., 1.) - vMood.xy * .13; float laugh = vMood.z, blink = vMood.w, soft = fwidth(p.x) * 1.4;
    vec3 ink = kind > 2.5 ? vec3(1., .93, .8) : vec3(.085, .02, .06);
    vec2 e = vec2(abs(q.x) - .34, q.y - .12);
    float eye = blob(e, vec2(.115, mix(.175, .02, blink))), bow = abs(length(e + vec2(0., .1)) - .15) - .042;
    float eyes = mix(smoothstep(soft * 8., -soft * 8., eye), smoothstep(soft, -soft, max(bow, -(e.y + .06))), step(.5, laugh));
    float shine = smoothstep(.02, -.02, length(e - vec2(-.035, .065)) - .04) * step(laugh, .5) * step(blink, .5);
    vec2 m = q - vec2(0., -.17); float smile = abs(length(m) - .26) - .038; smile = max(smile, m.y + .085);
    float mouth = max(length(m * vec2(1., .92)) - .27, m.y + .01), tongue = length(m - vec2(0., -.26)) - .17;
    float cheek = smoothstep(.2, .02, length(vec2(abs(q.x) - .62, (q.y + .12) * 1.25)));
    base = mix(base, vec3(1., .2, .3), cheek * .5 * step(kind, 2.5) + cheek * .35 * step(2.5, kind));
    if (vSide > 0.) {
      base = mix(base, ink, eyes); base = mix(base, vec3(1.), shine);
      if (laugh > .5) { base = mix(base, kind > 2.5 ? vec3(.3, .02, .05) : vec3(.42, .02, .08), smoothstep(soft, -soft, mouth)); base = mix(base, vec3(1., .3, .36), smoothstep(soft, -soft, max(tongue, mouth + .02))); }
      else base = mix(base, ink, smoothstep(soft, -soft, smile));
    }
  }

  float windowA = pane(R, normalize(vec3(-.52, .62, .62)), vec2(.30, .36), .035);
  float windowB = pane(R, normalize(vec3(.8, -.1, .45)), vec2(.10, .5), .09);
  vec3 colour;
  if (foil) {
    vec3 tint = mix(base, vec3(1.), .03 + .1 * rim);
    vec3 seen = room(R, day); seen = mix(seen, vec3(dot(seen, vec3(.3, .55, .15))), .72);      // foil keeps its own colour
    colour = seen * tint * 1.3 * mix(.4, 1., open) + base * (.2 + .5 * max(lit, 0.) * sun) * glow;
    colour += (windowA * 1.5 + windowB * .55) * mix(tint, vec3(1.), .55) + pow(max(dot(R, uSun), 0.), 60.) * 1.1;
  } else {
    float wrap = clamp(.5 + .5 * lit, 0., 1.); wrap *= sqrt(wrap);
    colour = base * (air * (.42 + .24 * N.y) * open + glow * wrap * .92 * sun);
    colour += base * base * (1. - nv) * .38 * glow * open;     // light that wandered inside the skin and comes out at the edge
    colour += room(R, day) * (.035 + .42 * rim) * open;
    colour += (windowA * (leaf ? .3 : .62) + windowB * .16) * mix(.3, 1., open) + pow(max(dot(R, uSun), 0.), 90.) * .5 * sun;
  }
  outColour = vec4(finish(colour), 1.);
}`;

/* ---- strings and stems: a soft tube from a to b ---- */
const CORD_VS = COMMON + `
layout(location=0) in vec2 aAt;         // along 0..1, across -1..1
layout(location=1) in vec4 from;        // xyz + thickness
layout(location=2) in vec4 bend;        // control point + sway
layout(location=3) in vec4 to;          // xyz + how much of it is there yet
layout(location=4) in vec4 colour;      // rgb + shine
out float vAcross; out float vAlong; flat out vec4 vColour; flat out vec2 vNormal; out float vDepth;
void main(){
  float t = aAt.x * to.w, s = 1. - t;
  vec3 b = bend.xyz + vec3(sin(uTime * 1.3 + bend.x * 3. + t * 4.) * bend.w, 0., 0.);
  vec3 P = s * s * from.xyz + 2. * s * t * b + t * t * to.xyz, T = 2. * s * (b - from.xyz) + 2. * t * (to.xyz - b);
  vec2 side = normalize(vec2(-T.y, T.x) + 1e-5);
  P.xy += side * aAt.y * from.w;
  vAcross = aAt.y; vAlong = t; vColour = colour; vNormal = side; vDepth = P.y;
  float w = 1. - P.z / uCam.w;
  gl_Position = vec4((P.xy * uCam.x * 2. + (uCam.yz * 2. - uScreen) * w) / uScreen, -P.z / 40. * w, w);
}`;
const CORD_FS = COMMON + `
in float vAcross; in float vAlong; flat in vec4 vColour; flat in vec2 vNormal; in float vDepth;
out vec4 outColour;
void main(){
  float day = morning(gl_FragCoord.xy), z = sqrt(max(1. - vAcross * vAcross, 0.));
  vec3 N = vec3(vNormal * vAcross, z), glow = glowAt(day), air = airAt(day);
  float wrap = pow(clamp(.5 + .5 * dot(N, uSun), 0., 1.), 1.5);
  vec3 R = reflect(vec3(0., 0., -1.), N);
  vec3 c = vColour.rgb * (air * .5 + glow * wrap * .85) + pow(max(dot(R, normalize(vec3(-.5, .6, .62))), 0.), 24.) * vColour.a;
  outColour = vec4(finish(c), 1.);
}`;

/* ---- the sky behind it all ---- */
const SKY_VS = `#version 300 es
layout(location=0) in vec2 aAt;
void main(){ gl_Position = vec4(aAt * 2. - 1., .9999, 1.); }`;
const SKY_FS = COMMON + `
uniform vec4 uClouds[5];                // x, y, size (in screen heights), seed
out vec4 outColour;
const vec2 PUFFS[6] = vec2[6](vec2(-1.02, .25), vec2(-.62, .40), vec2(-.12, .56), vec2(.36, .46), vec2(.74, .35), vec2(1.06, .22));
void main(){
  vec2 at = gl_FragCoord.xy * 2.; float day = morning(at), h = at.y / uScreen.y;
  vec3 c = skyAt(h, day);
  vec2 d = (at - uCam.yz) / uScreen.y; float far = length(d);
  float rays = smoothstep(.46, .54, .5 + .5 * sin(atan(d.y, d.x) * 14. + uTime * .16));
  c += day * rays * .075 * smoothstep(.95, .1, far) * vec3(1., .93, .7);
  c += mix(vec3(.5, .1, .1), vec3(.32, .26, .12), day) * exp(-far * far * 5.);
  if (day < 1.) {                                              // the last evening still has a few stars
    vec2 cell = floor(at / uScreen.y * 26.), f = fract(at / uScreen.y * 26.) - .5; float r = hash(cell);
    f += (vec2(hash(cell + 3.), hash(cell + 7.)) - .5) * .6;
    c += (1. - day) * step(.86, r) * smoothstep(.09, .0, length(f)) * smoothstep(.45, .8, h) * (.55 + .45 * sin(uTime * 2. + r * 90.)) * vec3(1., .86, .9);
  }
  for (int i = 0; i < 5; i++) {
    vec4 k = uClouds[i]; vec2 q = (at / uScreen.y - k.xy) / k.z;
    if (abs(q.x) > 1.6 || abs(q.y) > 1.1) continue;
    q.x *= mod(k.w, 2.) < 1. ? 1. : -1.;
    float top = -1.; vec2 lean = vec2(0.);
    for (int j = 0; j < 6; j++) {
      float s = hash(vec2(k.w, float(j))), r = PUFFS[j].y * (.9 + .25 * s);
      vec2 m = q - vec2(PUFFS[j].x + .1 * s - .05, r * .72 - .4);                                // round on top, flat below
      float up = r * r - dot(m, m), melt = clamp(.5 + .5 * (up - top) / .04, 0., 1.);         // neighbouring puffs melt into each other
      top = mix(top, up, melt) + .04 * melt * (1. - melt); lean = mix(lean, m / r, melt);
    }
    float flat_ = q.y + .43; top = min(top, flat_ * .5); lean.y = mix(-.75, lean.y, smoothstep(.0, .3, flat_));
    float edge = smoothstep(0., .02 + 3. / (uScreen.y * k.z), top);
    vec3 N = normalize(vec3(lean, sqrt(max(1.05 - dot(lean, lean), .02))));
    float wrap = clamp(.5 + .5 * dot(N, normalize(vec3(-.4, .7, .6))), 0., 1.);
    vec3 puff = mix(mix(vec3(.62, .13, .5), vec3(1.05, .5, .52), wrap), mix(vec3(.70, .84, 1.05), vec3(1.16, 1.12, 1.08), smoothstep(.1, .8, wrap)), day);
    c = mix(c, puff, edge * mix(.6, .97, day));
  }
  outColour = vec4(finish(c) + (hash(gl_FragCoord.xy) - .5) / 160., 1.);
}`;
const HANG_FS = `#version 300 es
precision highp float;
uniform vec2 uScreen; uniform sampler2D uSky;
out vec4 outColour;
void main(){ outColour = vec4(texture(uSky, gl_FragCoord.xy / uScreen).rgb, 1.); }`;

/* ---- confetti ---- */
const BIT_VS = COMMON + `
layout(location=0) in vec2 aAt;
layout(location=1) in vec4 from;        // xyz + when
layout(location=2) in vec4 speed;       // xyz + size
layout(location=3) in vec4 colour;      // rgb + shape: 0 paper, 1 round, 2 petal, 3 heart
layout(location=4) in vec4 seed;        // spin, phase, how long it lives, how heavy it is
out vec2 vAt; flat out vec4 vColour; flat out vec3 vNormal; out float vFade;
void main(){
  float t = uTime - from.w, life = seed.z;
  if (t < 0. || t > life) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float drag = 2.1, slow = (1. - exp(-drag * t)) / drag;
  vec3 P = from.xyz + speed.xyz * slow - vec3(0., seed.w * (t - slow) / drag * 2.4, 0.);
  P.x += sin(t * 2.6 + seed.y * 6.28) * .28 * min(t, 1.); 
  float a = seed.x * t + seed.y * 6.28, b = seed.x * .7 * t + seed.y * 20.;
  vec3 X = vec3(cos(a), sin(a), 0.), Y = vec3(-sin(a) * cos(b), cos(a) * cos(b), sin(b));
  vec2 q = aAt * 2. - 1.; float grow = min(t * 9., 1.);
  P += (X * q.x * (colour.a < .5 ? .62 : 1.) + Y * q.y) * speed.w * grow;
  vAt = q; vColour = colour; vNormal = cross(X, Y); vFade = smoothstep(life, life - .5, t);
  float w = 1. - P.z / uCam.w;
  gl_Position = vec4((P.xy * uCam.x * 2. + (uCam.yz * 2. - uScreen) * w) / uScreen, -P.z / 40. * w, w);
}`;
const BIT_FS = COMMON + `
in vec2 vAt; flat in vec4 vColour; flat in vec3 vNormal; in float vFade;
out vec4 outColour;
void main(){
  vec2 q = vAt; float d;
  if (vColour.a < .5) d = max(abs(q.x), abs(q.y)) - .96;
  else if (vColour.a < 1.5) d = length(q) - .96;
  else if (vColour.a < 2.5) d = length(vec2(q.x * (1.5 + .5 * q.y), q.y)) - .95;
  else { q = vec2(abs(q.x), q.y + .25) * 1.02; d = q.x + q.y > 1. ? length(q - vec2(.25, .75)) - .3535 : min(length(q - vec2(0., 1.)), length(q - .5 * max(q.x + q.y, 0.))) * sign(q.x - q.y); d *= 1.3; }
  float edge = smoothstep(fwidth(d), -fwidth(d), d) * vFade;
  if (edge < .01) discard;
  float lit = abs(dot(vNormal, normalize(vec3(-.35, .6, .72)))), flash = pow(lit, 22.);
  outColour = vec4(finish(vColour.rgb * (.78 + .5 * lit) + .03 + flash * .5), 1.) * edge;
}`;
