/* Turns the packed stitches into something the graphics card can sew. */
function unpack(text) {
  const raw = Uint8Array.from(atob(text), c => c.charCodeAt(0));
  const n = new DataView(raw.buffer).getUint32(0, true);
  let at = 4;
  const bytes = () => raw.subarray(at, at += n);
  const words = signed => { const lo = bytes(), hi = bytes(); return i => { const v = lo[i] | hi[i] << 8; return signed && v > 32767 ? v - 65536 : v; }; };
  const [x, y, dx, dy] = [words(true), words(true), words(true), words(true)], start = words(false);
  const width = bytes(), colour = bytes(), bend = bytes(), owner = bytes(), kind = bytes();
  const out = new ArrayBuffer(n * 20), v = new DataView(out);
  let px = 0, py = 0;
  for (let i = 0; i < n; i++) {
    const o = i * 20;
    px += x(i); py += y(i);
    v.setInt16(o, px, true); v.setInt16(o + 2, py, true);
    v.setInt16(o + 4, px + dx(i), true); v.setInt16(o + 6, py + dy(i), true);
    v.setUint16(o + 8, start(i), true); v.setUint8(o + 10, width[i]); v.setUint8(o + 11, bend[i]);
    const hex = parseInt(PALETTE.substr(colour[i] * 6, 6), 16);
    v.setUint8(o + 12, hex >> 16); v.setUint8(o + 13, hex >> 8 & 255); v.setUint8(o + 14, hex & 255); v.setUint8(o + 15, Math.random() * 256);
    v.setUint8(o + 16, kind[i]); v.setUint8(o + 17, owner[i]);
  }
  return { n, buffer: out };
}

function createStage(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: true, powerPreference: 'high-performance' });
  if (!gl) return null;

  function program(vs, fs) {
    const p = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, source.replace('__RX__', HOOP.rx.toFixed(1)).replace('__RY__', HOOP.ry.toFixed(1)));
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const { name } = gl.getActiveUniform(p, i); u[name] = gl.getUniformLocation(p, name); }
    return { p, u };
  }

  let wall, cloth, solid, thread, plane, sets, quad;
  const corner = () => { gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); };
  function load(name, { n, buffer }) {
    if (sets[name]) { gl.deleteBuffer(sets[name].data); gl.deleteVertexArray(sets[name].vao); }
    const vao = gl.createVertexArray(), data = gl.createBuffer();
    gl.bindVertexArray(vao); corner();
    gl.bindBuffer(gl.ARRAY_BUFFER, data);
    gl.bufferData(gl.ARRAY_BUFFER, buffer, gl.STATIC_DRAW);
    [[1, 4, gl.SHORT, false, 0], [2, 1, gl.UNSIGNED_SHORT, false, 8], [3, 1, gl.UNSIGNED_BYTE, false, 10], [4, 1, gl.BYTE, true, 11], [5, 4, gl.UNSIGNED_BYTE, true, 12], [6, 2, gl.UNSIGNED_BYTE, false, 16]]
      .forEach(([i, size, type, norm, offset]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, type, norm, 20, offset); gl.vertexAttribDivisor(i, 1); });
    sets[name] = { vao, data, n };
  }
  function setUp() {
    wall = program(PLANE_VS, WALL_FS); cloth = program(PLANE_VS, CLOTH_FS); solid = program(STITCH_VS, SOLID_FS); thread = program(STITCH_VS, STITCH_FS);
    quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, -1, 1, -1, 0, 1, 1, 1]), gl.STATIC_DRAW);
    plane = gl.createVertexArray(); gl.bindVertexArray(plane); corner();
    sets = {};
    for (const name in STITCHES) load(name, unpack(STITCHES[name]));
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  setUp();
  canvas.addEventListener('webglcontextlost', e => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', setUp);

  /* s: { x, y, zoom, turn, time, day, light:[x,y], lamp:[x,y], bee } — x, y is where the hoop's centre lands, in device pixels */
  function draw(s) {
    const W = canvas.width, H = canvas.height, cos = Math.cos(s.turn), sin = Math.sin(s.turn), back = cos < 0 ? 1 : 0;
    const z = 1 / Math.hypot(s.light[0], s.light[1], .92), light = [s.light[0] * z, s.light[1] * z, .92 * z];
    const view = [2 * s.zoom / W, -2 * s.zoom / H, 2 * s.x / W - 1, 1 - 2 * s.y / H];
    const use = ({ p, u }, flipped) => {
      gl.useProgram(p);
      gl.uniform3f(u.uLight, light[0] * (flipped && back ? -1 : 1), light[1], light[2]);
      gl.uniform1f(u.uDay, s.day); gl.uniform3fv(u.uLamp, s.lamp); gl.uniform1f(u.uPixel, 1 / s.zoom);
      gl.uniform4fv(u.uView, view); gl.uniform1f(u.uBack, back);
      gl.uniform2f(u.uFlip, flipped ? cos : 1, flipped ? sin : 0);
      return u;
    };
    let u;
    const sew = (set, place, time, flap) => {
      gl.uniform4fv(u.uPlace, place); gl.uniform1f(u.uTime, time * 1000); gl.uniform1f(u.uFlap, flap); gl.uniform1f(u.uCount, set.n);
      gl.bindVertexArray(set.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, set.n);
    };
    const home = [0, 0, 0, 1], work = () => sew(back ? sets.back : sets.front, home, back ? 60 : s.time, 1);

    gl.viewport(0, 0, W, H);
    // 1. find the top stitch everywhere first, so nothing hidden underneath has to be shaded
    gl.depthMask(true); gl.colorMask(false, false, false, false); gl.clear(gl.DEPTH_BUFFER_BIT);
    u = use(solid, true); gl.uniform1i(u.uSolid, 1); work();
    gl.colorMask(true, true, true, true); gl.depthMask(false);
    // 2. the wall and the cloth, only where they show
    u = use(wall, false);
    gl.bindVertexArray(plane);
    gl.uniform2f(u.uMiddle, (W / 2 - s.x) / s.zoom, (H / 2 - s.y) / s.zoom);
    gl.uniform2f(u.uHalf, W / 2 / s.zoom, H / 2 / s.zoom);
    gl.uniform1f(u.uTurn, Math.abs(cos) * (back ? .9 : 1));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    u = use(cloth, true);
    gl.uniform2f(u.uMiddle, 0, 0); gl.uniform2f(u.uHalf, HOOP.rx + 60, HOOP.ry + 60);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // 3. the stitches themselves, in sewing order
    u = use(thread, true); gl.uniform1i(u.uSolid, 0); work();
    if (s.bee && !back) {
      gl.disable(gl.DEPTH_TEST);
      if (sets.trail) sew(sets.trail, home, s.bee.flown, 1);
      sew(sets.bee, [s.bee.x, s.bee.y, s.bee.angle, s.bee.scale], 60, s.bee.flap);
      gl.enable(gl.DEPTH_TEST);
    }
  }

  /* the dotted line a stitched bee leaves behind: [x1, y1, x2, y2, second] for every dash */
  function trail(dashes) {
    const buffer = new ArrayBuffer(dashes.length * 20), v = new DataView(buffer);
    dashes.forEach(([a, b, c, d, t], i) => {
      [a, b, c, d].forEach((value, k) => v.setInt16(i * 20 + k * 2, value * 16, true));
      v.setUint16(i * 20 + 8, t * 1000, true); v.setUint8(i * 20 + 10, 20); v.setUint32(i * 20 + 12, 0x80d2f0ff, true);
    });
    load('trail', { n: dashes.length, buffer });
  }
  return { draw, trail };
}
