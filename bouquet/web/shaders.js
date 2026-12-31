/* ---- light and cloth, shared by every shader ---- */
const COMMON = `#version 300 es
precision highp float;
uniform vec3 uLight;            // direction towards the light
uniform float uDay;             // 0 = the last night of 2026, 1 = the first morning of 2027
uniform vec3 uLamp;             // the little lamp at night: x, y, how far it reaches
uniform float uPixel;           // world units covered by one pixel
const vec2 HOOP = vec2(__RX__, __RY__);
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
vec3 keyLight(vec2 p){
  vec2 d = (p - uLamp.xy) / (uLamp.z * vec2(1., .84));
  vec3 lamp = vec3(1., .79, .53) * (1.3 * exp(-dot(d, d)) + .035);
  return mix(lamp, mix(vec3(1.12, .66, .44), vec3(1.02, .97, .9), smoothstep(.35, 1., uDay)), uDay);   // the sun comes up warm
}
vec3 fillLight(){ return mix(vec3(.028, .042, .1), mix(vec3(.36, .27, .36), vec3(.36, .39, .44), smoothstep(.35, 1., uDay)), uDay); }
vec3 finish(vec3 c){ c = c / (1. + max(c - .82, 0.) * .6); return sqrt(max(c, 0.)); }
`;

/* ---- one stitch = one instance ---- */
const STITCH_VS = COMMON + `
layout(location=0) in vec2 corner;
layout(location=1) in vec4 ends;
layout(location=2) in float start;
layout(location=3) in float width8;
layout(location=4) in float bend;
layout(location=5) in vec4 colour;      // rgb + a random grain
layout(location=6) in vec2 kindOwner;
uniform vec4 uView;                     // clip scale xy, clip offset xy
uniform float uTime;
uniform vec2 uFlip;                     // cos, sin of the turn
uniform vec4 uPlace;                    // x, y, angle, scale (for the bee)
uniform float uFlap;
uniform float uCount;
uniform bool uSolid;                    // first pass: only find out which stitch ends up on top
out vec2 vLocal; flat out vec4 vShape; flat out vec4 vColour; flat out vec2 vDir; out vec3 vKey; flat out vec3 vFill;
void main(){
  float kind = kindOwner.x, half_ = width8 / 16., life = (uTime - start) / (kind == 1. ? 300. : 170.);
  if (life <= 0. || (uSolid && kind == 2.)) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float grow = min(life, 1.);
  float c = cos(uPlace.z), s = sin(uPlace.z);
  mat2 turn = mat2(c, s, -s, c) * uPlace.w;
  vec4 e = ends / 16.;
  if (kindOwner.y > 200.) e.yw *= uFlap;                       // wings
  vec2 a = turn * e.xy + uPlace.xy, b = turn * e.zw + uPlace.xy;
  float opacity = 1.;
  bool silk = kind < .5 || kind > 2.5;
  if (silk) b = mix(a, b, 1. - (1. - grow) * (1. - grow));
  if (kind == 1.) { float g = grow - 1.; half_ *= 1. + 2.9 * g * g * g + 1.9 * g * g; }
  if (kind == 2.) { opacity = bend * grow; vec2 push = -uLight.xy * 5.5; a += push; b += push; }
  vec2 d = b - a; float len = length(d);
  vec2 dir = len > 1e-3 ? d / len : vec2(1., 0.);
  float slim = .5 * uPixel, shown = max(half_, slim);          // hair-thin threads fade instead of flickering
  if (silk) opacity *= min(1., half_ / slim);
  float pad = shown + (kind == 2. ? 0. : .5 * uPixel);
  vec2 at = vec2(mix(-pad, len + pad, corner.x), corner.y * pad);
  float layer = .96 - 1.9 * float(gl_InstanceID + 1) / (uCount + 1.);
  if (uSolid) {                          // only the part of the thread that is certainly opaque
    float core = (kind == 1. ? .7 : 1.) * shown - .55 * uPixel, cutA = kind == 3. ? 3.4 * shown : 0., cutB = kind > 2.5 ? 3.4 * shown : 0.;
    if (core <= 0. || opacity < .99 || len - cutA - cutB < 0.) { gl_Position = vec4(2., 2., 2., 1.); return; }
    at = kind == 1. ? (corner * vec2(2., 1.) - vec2(1., 0.)) * core : vec2(mix(cutA, len - cutB, corner.x), corner.y * core);
    layer += .8 / uCount;
  }
  vec2 p = a + dir * at.x + vec2(-dir.y, dir.x) * at.y;
  vLocal = at; vShape = vec4(len, shown, kind, opacity); vDir = dir; vKey = keyLight(p); vFill = fillLight();
  vColour = vec4(colour.rgb * colour.rgb * (.88 + .24 * colour.a), silk ? bend : colour.a);
  float x = p.x * uFlip.x, depth = 1. + p.x * uFlip.y / 1900.;
  gl_Position = vec4(vec2(x, p.y) * uView.xy + uView.zw * depth, layer * depth, depth);
}`;

/* how much of a pixel the thread covers; long-and-short stitches thin out where they slip between their neighbours */
const COVER = `
in vec2 vLocal; flat in vec4 vShape;
float cover(out float along, out float r){
  float len = vShape.x, kind = vShape.z;
  along = clamp(vLocal.x, 0., len);
  float dist = length(vec2(vLocal.x - along, vLocal.y));
  float tip = kind > 3.5 ? len - along : kind > 2.5 ? min(along, len - along) : 99.;
  r = vShape.y * min(smoothstep(-vShape.y * .8, vShape.y * 5., tip) + .2, 1.);
  return clamp((r - dist) / uPixel + .5, 0., 1.) * vShape.w;
}`;

const SOLID_FS = COMMON + `out vec4 outColour; void main(){ outColour = vec4(1.); }`;

const STITCH_FS = COMMON + COVER + `
flat in vec4 vColour; flat in vec2 vDir; in vec3 vKey; flat in vec3 vFill;
uniform float uBack;
out vec4 outColour;
void main(){
  float len = vShape.x, kind = vShape.z;
  if (kind == 2.) {
    float a = max(0., 1. - length(vec2(vLocal.x - clamp(vLocal.x, 0., len), vLocal.y)) / vShape.y);
    outColour = vec4(0., .004, .012, 1.) * (a * a * (3. - 2. * a) * vShape.w * mix(.9, 1., uDay));
    return;
  }
  float along, r, seen = cover(along, r);
  vec3 L = uLight, H = normalize(L + vec3(0., 0., 1.)), colour = vColour.rgb, lit;
  float detail = smoothstep(4., 11., 2. * r / uPixel);         // plies appear only when there is room for them
  if (kind == 1.) {                                            // French knot: a little coil seen from above
    vec2 q = vLocal / r; float d2 = min(dot(q, q), 1.);
    vec3 N = vec3(q * .92, sqrt(1. - d2 * .84));
    float groove = 1.;
    if (detail > 0.) { float ring = fract(sqrt(d2) * 2.1 - atan(q.y, q.x) / 6.2831853 - vColour.a); groove = smoothstep(0., .28, ring) * smoothstep(1., .72, ring); }
    float body = mix(.86, .5 + .5 * groove, .35 + .65 * detail);
    float shine = pow(max(dot(N, H), 0.), 26.) * (.4 + .6 * groove), rim = mix(1., .5, smoothstep(.55, 1., d2));
    lit = colour * (vFill * rim + vKey * max(dot(N, L), 0.) * 1.02) * body + vKey * mix(colour, vec3(1.), .55) * shine * .34;
  } else {                                                     // silk: light runs along the thread, not off it
    float y = clamp(vLocal.y / r, -1., 1.), z = sqrt(1. - y * y), s = len > 0. ? along / len : .5;
    float slope = vColour.a * .95 + .62 * (1. - 2. * s), cs = cos(slope), sn = sin(slope);
    vec3 T = vec3(vDir * cs, sn), N = vec3(vec2(-vDir.y, vDir.x) * y - vDir * sn * z, cs * z);
    float tl = dot(T, L), th = dot(T, H);
    float diffuse = sqrt(max(0., 1. - tl * tl)) * (.42 + .58 * max(dot(N, L), 0.));
    float shine = pow(max(0., 1. - th * th), 17.) * (.25 + .75 * z);
    float ends = kind > 2.5 ? smoothstep(-1.4, 1.6, along / vShape.y) : smoothstep(-.4, 2.6, min(along, len - along) / r);
    float body = mix(.60, 1., z) * mix(.62, 1., ends);
    if (detail > 0.) {
      float twist = .5 + .5 * sin(6.2831853 * (along / (r * 3.1) + y * .42)), fibre = sin(y * 17. + along * .5 + colour.r * 90.) * sin(y * 7. - along * .23);
      body *= mix(1., .8 + .2 * twist + .06 * fibre, detail); shine *= mix(1., .55 + .6 * twist, detail);
    }
    lit = colour * (vFill + vKey * diffuse * 1.05) * body + vKey * mix(colour, vec3(1.), .32) * shine * .46 * ends;
  }
  outColour = vec4(finish(lit * mix(1., .8, uBack)), 1.) * seen;
}`;

/* ---- the wall, the cloth and the wooden hoop ---- */
const PLANE_VS = COMMON + `
layout(location=0) in vec2 corner;
uniform vec4 uView; uniform vec2 uFlip; uniform vec2 uHalf; uniform vec2 uMiddle;
out vec2 vWorld;
void main(){
  vec2 p = uMiddle + (vec2(corner.x * 2. - 1., corner.y)) * uHalf;
  vWorld = p;
  float depth = 1. + p.x * uFlip.y / 1900.;
  gl_Position = vec4(vec2(p.x * uFlip.x, p.y) * uView.xy + uView.zw * depth, .99 * depth, depth);
}`;

const WALL_FS = COMMON + `
in vec2 vWorld; uniform float uTurn; out vec4 outColour;
float ellipse(vec2 p, vec2 r){ float a = length(p / r), b = length(p / (r * r)); return a * (a - 1.) / b; }
void main(){
  vec2 p = vWorld;
  if (uTurn > .999 && ellipse(p, HOOP) < 34.) { outColour = vec4(0., 0., 0., 1.); return; }     // hidden behind the hoop
  float grain = noise(p * .02) * .6 + noise(p * .2) * .4;
  vec3 plaster = vec3(.915, .80, .665) * (.965 + .07 * grain);
  // morning sun through a window
  vec2 q = p - vec2(-170., -250.); q = abs(vec2(q.x + q.y * .42, q.y - q.x * .16));
  float sun = smoothstep(590., 470., q.x) * smoothstep(800., 670., q.y) * smoothstep(6., 46., q.x) * smoothstep(6., 46., abs(q.y - 250.));
  vec3 day = plaster * mix(vec3(.86, .865, .89), vec3(1.09, 1.03, .93), sun);
  vec3 night = plaster * (vec3(.016, .024, .055) + vec3(1., .7, .4) * .05 * exp(-dot(p - uLamp.xy, p - uLamp.xy) / 3e5));
  vec2 thrown = p + uLight.xy * mix(58., 74., uDay);
  float shadow = 1. - smoothstep(-34., 46., ellipse(thrown, vec2((HOOP.x + 40.) * uTurn + 1., HOOP.y + 40.)));
  day *= mix(vec3(1.02, .66, .56), vec3(1.), smoothstep(.3, 1., uDay));
  vec3 c = mix(night, day, uDay) * (1. - .42 * shadow);
  outColour = vec4(finish(c), 1.);
}`;

const CLOTH_FS = COMMON + `
in vec2 vWorld; uniform float uBack; out vec4 outColour;
float ellipse(vec2 p, vec2 r){ float a = length(p / r), b = length(p / (r * r)); return a * (a - 1.) / b; }
float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
const vec3 WARP = vec3(.072, .175, .285), WEFT = vec3(.175, .315, .415);
vec3 cloth(vec2 p){
  const float yarn = 3.1;
  float near = 1. - smoothstep(.2, .55, uPixel / yarn);
  float streak = noise(vec2(p.x * .13, p.y * .009)), weave = noise(vec2(p.x * .008, p.y * .15) + 4.);
  vec3 warp = WARP * (.8 + .4 * streak), weft = WEFT * (.8 + .4 * weave);
  vec3 far = mix(warp, weft, .5) * .86 * (.95 + .1 * noise(p * .32));
  if (near <= 0.) return far;
  // no two yarns are equally thick, and none is perfectly straight
  vec2 g = p / yarn + vec2(streak, weave) * 1.1, id = floor(g), f = fract(g) - .5;
  warp *= .78 + .44 * hash(vec2(id.x, 7.)); weft *= .78 + .44 * hash(vec2(3., id.y));
  float over = mod(id.x + id.y, 2.) * 2. - 1.;
  float warpHigh = (1. - 3. * f.x * f.x) + over * .62 * cos(f.y * 3.1416), weftHigh = (1. - 3. * f.y * f.y) - over * .62 * cos(f.x * 3.1416);
  float top = smoothstep(-.22, .22, warpHigh - weftHigh), high = max(warpHigh, weftHigh);
  float fuzz = .84 + .32 * noise(p * vec2(1.7, 2.3) + 40.);
  return mix(far, mix(weft, warp, top) * (.34 + .52 * clamp(high, 0., 1.7)) * fuzz * 1.13, near);
}
void main(){
  vec2 p = vWorld;
  float d = ellipse(p, HOOP);
  vec3 L = uLight, key = keyLight(p), H = normalize(L + vec3(0., 0., 1.));
  vec2 out_ = normalize(p / (HOOP * HOOP));
  vec4 result = vec4(0.);
  // brass screw on top of the hoop
  vec2 q = p - vec2(0., -(HOOP.y + 27.));
  float lugs = min(box(q - vec2(-17., 0.), vec2(9., 17.), 3.), box(q - vec2(17., 0.), vec2(9., 17.), 3.));
  float bolt = box(q - vec2(4., -5.), vec2(38., 4.2), 2.), knob = box(q - vec2(47., -5.), vec2(7., 11.), 3.);
  float brass = min(lugs, min(bolt, knob));
  const float WOOD = 38.;
  if (d < 0.) {
    float crease = d > -150. ? noise(vec2(atan(p.y, p.x) * 26., 3.)) * exp(d / 34.) : 0.;
    vec3 c = cloth(p) * (1. - .35 * crease);
    float shade = smoothstep(-10., 12., ellipse(p + L.xy * 15., HOOP)) * .5 + .32 * exp(d / 16.);
    c = c * (fillLight() + key * (.30 + .72 * L.z)) * (1. - shade) * mix(1., .9, uBack);
    result = vec4(finish(c), 1.);
  }
  float ring = smoothstep(-.5, .5, (d - .0) / uPixel) * smoothstep(.5, -.5, (d - WOOD) / uPixel);
  if (ring > 0.) {
    float t = clamp(d / WOOD, 0., 1.), tilt = (t - .5) * 2.; tilt = sign(tilt) * pow(abs(tilt), 3.2) * .88;
    vec3 N = normalize(vec3(out_ * tilt, sqrt(1. - tilt * tilt)));
    float arc = atan(p.x / HOOP.x, p.y / HOOP.y) * 550.;            // the ring is joined at the top, under the screw
    float lines = noise(vec2(arc * .011, d * .42 + 2.6 * noise(vec2(arc * .006, 5.)))), pores = noise(vec2(arc * .16, d * 2.2));
    vec3 wood = mix(vec3(.76, .52, .29), vec3(.56, .33, .155), smoothstep(.35, .8, lines)) * (.9 + .16 * pores);
    float diffuse = max(dot(N, L), 0.), shine = pow(max(dot(N, H), 0.), 40.);
    float crack = smoothstep(0., 3.4, d);
    vec3 c = wood * (fillLight() + key * diffuse * 1.04) * mix(.25, 1., crack) + key * shine * .13;
    result = mix(result, vec4(finish(c), 1.), ring);
  }
  float metal = smoothstep(.6, -.6, brass / uPixel);
  if (metal > 0.) {
    float curve = bolt < min(lugs, knob) ? (q.y + 5.) / 4.2 : knob < lugs ? (q.y + 5.) / 11. : q.y / 24.;
    float thread = bolt < min(lugs, knob) ? .75 + .25 * sin(q.x * 2.2) : knob < lugs ? .8 + .2 * sin(q.y * 3.4) : 1.;
    vec3 N = normalize(vec3(0., curve * .85, 1.));
    vec3 c = vec3(.78, .52, .2) * (fillLight() + key * max(dot(N, L), 0.)) * thread + key * pow(max(dot(N, H), 0.), 30.) * vec3(1., .85, .5) * .5;
    result = mix(result, vec4(finish(c), 1.), metal);
  }
  if (result.a <= 0.) discard;
  outColour = vec4(result.rgb, 1.) * result.a;
}`;
