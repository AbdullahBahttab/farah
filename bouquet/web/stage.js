/* Hands every balloon, string and piece of confetti to the graphics card. */
const linear = hex => [1, 3, 5].map(i => (parseInt(hex.substr(i, 2), 16) / 255) ** 2.2);

function createStage(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: true, depth: true, powerPreference: 'high-performance' });
  if (!gl) return null;
  const SKIN = 28, CORD = 16, BIT = 16, BITS = 760, CORDS = 40;

  function program(vs, fs) {
    const p = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, source); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const { name } = gl.getActiveUniform(p, i); u[name.replace('[0]', '')] = gl.getUniformLocation(p, name); }
    return { p, u };
  }
  const bytes = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));
  const buffer = (target, data, usage) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, usage); return b; };
  function perInstance(first, count, stride, offset) {
    for (let i = 0; i < count; i++) {
      gl.enableVertexAttribArray(first + i); gl.vertexAttribPointer(first + i, 4, gl.FLOAT, false, stride * 4, offset * 4 + i * 16); gl.vertexAttribDivisor(first + i, 1);
    }
  }

  let sky, hang, skin, cord, bit, quadVao, cordVao, bitVao, meshes, skinData, backData, cordData, bitData, half, halfFrame, halfSize = [0, 0];
  const pieces = [], cords = new Float32Array(CORDS * CORD), bits = new Float32Array(BITS * BIT);
  let data = new Float32Array(0), backs = data, nextBit = 0, freshBits = false, bitsUntil = 0;
  for (let i = 0; i < BITS; i++) bits[i * BIT + 3] = 1e6;

  function setUp() {
    sky = program(SKY_VS, SKY_FS); hang = program(SKY_VS, HANG_FS); skin = program(SKIN_VS, SKIN_FS); cord = program(CORD_VS, CORD_FS); bit = program(BIT_VS, BIT_FS);
    skinData = buffer(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); backData = buffer(gl.ARRAY_BUFFER, backs, gl.DYNAMIC_DRAW);
    half = gl.createTexture(); halfFrame = gl.createFramebuffer(); halfSize = [0, 0];
    meshes = {};
    for (const name in SHAPES) {
      const s = SHAPES[name], raw = bytes(s.skin), air = bytes(s.u), packed = new Uint8Array(s.n * 12);
      for (let i = 0; i < s.n; i++) { packed.set(raw.subarray(i * 8, i * 8 + 8), i * 12); packed.set(air.subarray(i * 2, i * 2 + 2), i * 12 + 8); }
      const own = pieces.filter(p => p.shape === name);
      if (!own.length) continue;
      const corners = buffer(gl.ARRAY_BUFFER, packed, gl.STATIC_DRAW), order = bytes(s.tri), [front, back] = [skinData, backData].map(instances => {
        const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, corners);
        [[0, 2, gl.SHORT, 0], [1, 2, gl.SHORT, 4], [2, 1, gl.UNSIGNED_SHORT, 8]].forEach(([i, n, type, at]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, type, true, 12, at); });
        buffer(gl.ELEMENT_ARRAY_BUFFER, order, gl.STATIC_DRAW);
        gl.bindBuffer(gl.ARRAY_BUFFER, instances); perInstance(3, 7, SKIN, own[0].at);
        return vao;
      });
      meshes[name] = { front, back, own, triangles: s.t * 3, shape: [s.size, s.air, s.lean] };
    }
    const quad = buffer(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    quadVao = gl.createVertexArray(); gl.bindVertexArray(quadVao); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const strip = []; for (let i = 0; i <= 26; i++) strip.push(i / 26, -1, i / 26, 1);
    cordVao = gl.createVertexArray(); gl.bindVertexArray(cordVao);
    buffer(gl.ARRAY_BUFFER, new Float32Array(strip), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    cordData = buffer(gl.ARRAY_BUFFER, cords, gl.DYNAMIC_DRAW); perInstance(1, 4, CORD, 0);
    bitVao = gl.createVertexArray(); gl.bindVertexArray(bitVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    bitData = buffer(gl.ARRAY_BUFFER, bits, gl.DYNAMIC_DRAW); perInstance(1, 4, BIT, 0);
    gl.depthFunc(gl.LEQUAL); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  /* every balloon there will ever be, once: { shape, inner, outer, kind, form, near, both }. Pieces with the same shape are drawn
     together, the nearest first, so what they hide is never painted. `both`: its far side can be seen too, not just the near one */
  function build(list) {
    const order = Object.keys(SHAPES).reverse();
    pieces.push(...list.slice().sort((a, b) => order.indexOf(a.shape) - order.indexOf(b.shape) || (b.near || 0) - (a.near || 0)));
    data = new Float32Array(pieces.length * SKIN); backs = new Float32Array(pieces.length * SKIN);
    pieces.forEach((p, i) => {
      p.at = i * SKIN;
      data.set([...linear(p.inner), p.kind, ...linear(p.outer), 1, ...p.form, 0, 0, 0, 0], p.at + 12);
    });
    setUp();
  }
  /* m: where it is and how it is turned (three columns and a position), air: how far it is blown up */
  function move(p, m, air, mood) {
    const o = p.at;
    data[o] = m[0]; data[o + 1] = m[1]; data[o + 2] = m[2]; data[o + 3] = m[9];
    data[o + 4] = m[3]; data[o + 5] = m[4]; data[o + 6] = m[5]; data[o + 7] = m[10];
    data[o + 8] = m[6]; data[o + 9] = m[7]; data[o + 10] = m[8]; data[o + 11] = m[11];
    data[o + 19] = air;
    if (mood) { data[o + 24] = mood[0]; data[o + 25] = mood[1]; data[o + 26] = mood[2]; data[o + 27] = mood[3]; }
  }
  function throwBits(list) {
    for (const b of list) { bits.set(b, nextBit * BIT); nextBit = (nextBit + 1) % BITS; bitsUntil = Math.max(bitsUntil, b[3] + b[14]); }
    freshBits = true;
  }

  function draw(s) {
    const W = canvas.width, H = canvas.height;
    const use = ({ p, u }) => {
      gl.useProgram(p);
      gl.uniform2f(u.uScreen, W, H); gl.uniform4fv(u.uCam, s.cam); gl.uniform3fv(u.uWave, s.wave); gl.uniform1f(u.uTime, s.time); gl.uniform3fv(u.uSun, s.sun);
      return u;
    };
    const w = Math.ceil(W / 2), h = Math.ceil(H / 2);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, half); gl.bindFramebuffer(gl.FRAMEBUFFER, halfFrame);
    if (halfSize[0] !== w || halfSize[1] !== h) {
      halfSize = [w, h]; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, half, 0);
    }
    gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    let u = use(sky); gl.uniform4fv(u.uClouds, s.clouds); gl.bindVertexArray(quadVao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
    gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
    u = use(skin);
    gl.uniform4fv(u.uBalls, s.balls); gl.uniform1i(u.uBallCount, s.balls.length / 4);
    gl.bindBuffer(gl.ARRAY_BUFFER, skinData); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    const all = Object.values(meshes).sort((a, b) => a.own[0].at - b.own[0].at);
    for (const m of all) { m.turned = 0; for (const p of m.own) if (p.both) backs.set(data.subarray(p.at, p.at + SKIN), m.own[0].at + SKIN * m.turned++); }
    gl.bindBuffer(gl.ARRAY_BUFFER, backData); gl.bufferData(gl.ARRAY_BUFFER, backs, gl.DYNAMIC_DRAW);
    for (const [side, vao] of [[1, 'front'], [-1, 'back']]) {
      gl.uniform1f(u.uSide, side);
      for (const m of all) { const count = side > 0 ? m.own.length : m.turned; if (count) { gl.uniform3fv(u.uShape, m.shape); gl.bindVertexArray(m[vao]); gl.drawElementsInstanced(gl.TRIANGLES, m.triangles, gl.UNSIGNED_SHORT, 0, count); } }
    }
    if (s.cords.length) {
      cords.set(s.cords.flat()); u = use(cord);
      gl.bindBuffer(gl.ARRAY_BUFFER, cordData); gl.bufferSubData(gl.ARRAY_BUFFER, 0, cords);
      gl.bindVertexArray(cordVao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 54, s.cords.length);
    }
    gl.useProgram(hang.p); gl.uniform2f(hang.u.uScreen, W, H); gl.uniform1i(hang.u.uSky, 0); gl.bindVertexArray(quadVao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (s.time > bitsUntil) return;                            // no confetti in the air
    if (freshBits) { gl.bindBuffer(gl.ARRAY_BUFFER, bitData); gl.bufferSubData(gl.ARRAY_BUFFER, 0, bits); freshBits = false; }
    use(bit); gl.enable(gl.BLEND); gl.depthMask(false); gl.bindVertexArray(bitVao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, BITS); gl.depthMask(true);
  }
  canvas.addEventListener('webglcontextlost', e => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => { setUp(); freshBits = true; });
  return { build, move, draw, throwBits };
}
