// =====================================================================
// 奧義「霜月斬」：切換成 3D 鏡頭的演出
// 這裡是一個自己寫的迷你 3D 引擎（WebGL2）：
//   1. 用三角形拼出方塊、圓錐、球、二十面體
//   2. 每個物體有位置／旋轉／縮放，可以掛在別的物體底下（手臂掛在身體上、劍掛在手臂上）
//   3. 相機用「看向某一點」的方式擺，照時間軸移動 → 就是運鏡
// 遊戲規則仍然在 2D 那邊算，3D 只負責演出
// =====================================================================
const c3 = document.getElementById('fx3d'), cutText = document.getElementById('cutText'), flashEl = document.getElementById('flash');
const CUT_LEN = 3.0, SKILL_DMG = 18;
let cut = null;

const FX = (() => {
  const gl = c3.getContext('webgl2', { antialias: true, alpha: false });
  if (!gl) return null;

  // ---------- 向量、矩陣 ----------
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const lerp3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  function mul(a, b) { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; }
  function persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2), m = new Float32Array(16); m[0] = t / asp; m[5] = t; m[10] = (f + n) / (n - f); m[11] = -1; m[14] = 2 * f * n / (n - f); return m; }
  function lookAt(e, c) {
    const z = norm(sub(e, c)), x = norm(cross([0, 1, 0], z)), y = cross(z, x);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]);
  }
  function compose(p, r, s) {                         // 位置 × 旋轉(Z·Y·X) × 縮放
    const cx = Math.cos(r[0]), sx = Math.sin(r[0]), cy = Math.cos(r[1]), sy = Math.sin(r[1]), cz = Math.cos(r[2]), sz = Math.sin(r[2]);
    const m = new Float32Array(16);
    m[0] = cz * cy * s[0]; m[1] = sz * cy * s[0]; m[2] = -sy * s[0];
    m[4] = (cz * sy * sx - sz * cx) * s[1]; m[5] = (sz * sy * sx + cz * cx) * s[1]; m[6] = cy * sx * s[1];
    m[8] = (cz * sy * cx + sz * sx) * s[2]; m[9] = (sz * sy * cx - cz * sx) * s[2]; m[10] = cy * cx * s[2];
    m[12] = p[0]; m[13] = p[1]; m[14] = p[2]; m[15] = 1; return m;
  }
  const xform = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];

  // ---------- 著色器 ----------
  function prog(vs, fs) {
    const mk = (t, src) => { const sh = gl.createShader(t); gl.shaderSource(sh, src); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw gl.getShaderInfoLog(sh); return sh; };
    const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name); }
    return { p, u };
  }
  // 物體：方向光（月光）＋天空環境光＋劍的點光源＋邊緣光＋霧
  const MESH = prog(`#version 300 es
    layout(location=0) in vec3 P; layout(location=1) in vec3 N;
    uniform mat4 M, VP; out vec3 vn; out vec3 wp;
    void main(){ vec4 w = M * vec4(P,1.); wp = w.xyz; vn = mat3(M) * N; gl_Position = VP * w; }`,
  `#version 300 es
    precision highp float;
    in vec3 vn; in vec3 wp; out vec4 o;
    uniform vec3 col, emi, cam, ldir, plPos, plCol, fogCol; uniform float alpha, unlit, two, fogD;
    void main(){
      vec3 c;
      if (unlit > .5) c = col;
      else {
        vec3 N = normalize(vn), V = normalize(cam - wp);
        if (two > .5 && dot(N, V) < 0.) N = -N;
        vec3 amb = mix(vec3(.10,.13,.26), vec3(.42,.52,.72), N.y * .5 + .5);
        float d = max(dot(N, ldir), 0.);
        vec3 L = plPos - wp; float pd = length(L);
        float pl = max(dot(N, L / pd), 0.) / (1. + pd * pd * .35);
        float rim = pow(1. - max(dot(N, V), 0.), 3.);
        float sp = pow(max(dot(reflect(-ldir, N), V), 0.), 40.);
        c = col * (amb + d * vec3(.85,.9,1.) + pl * plCol) + emi + rim * vec3(.25,.4,.7) + sp * .35;
      }
      float f = 1. - exp(-fogD * length(cam - wp));
      o = vec4(mix(c, fogCol, f * .9), alpha);
    }`);
  // 發光點（粒子、光暈）：永遠面向相機的小方片，用加法混色
  const SPR = prog(`#version 300 es
    layout(location=0) in vec3 P; layout(location=1) in vec2 UV; layout(location=2) in vec4 C;
    uniform mat4 VP; out vec2 uv; out vec4 c;
    void main(){ uv = UV; c = C; gl_Position = VP * vec4(P,1.); }`,
  `#version 300 es
    precision highp float; in vec2 uv; in vec4 c; out vec4 o;
    void main(){ float r = length(uv * 2. - 1.); float a = pow(max(0., 1. - r), 2.2) + smoothstep(.25, 0., r) * .6; o = vec4(c.rgb * c.a * a, 0.); }`);

  // ---------- 幾何形狀（全部拆成三角形） ----------
  function build(tris, smoothCenter) {
    const out = [];
    for (const [a, b, c] of tris) {
      const fn = norm(cross(sub(b, a), sub(c, a)));
      for (const q of [a, b, c]) out.push(q[0], q[1], q[2], ...(smoothCenter ? norm(sub(q, smoothCenter)) : fn));
    }
    const vao = gl.createVertexArray(), buf = gl.createBuffer();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    return { vao, n: out.length / 6, smooth: !!smoothCenter };
  }
  function box(w, h, d) {
    const x = w / 2, y = h / 2, z = d / 2, v = [[-x, -y, -z], [x, -y, -z], [x, y, -z], [-x, y, -z], [-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]];
    const f = [[0, 1, 2, 3], [5, 4, 7, 6], [4, 0, 3, 7], [1, 5, 6, 2], [3, 2, 6, 7], [4, 5, 1, 0]], t = [];
    for (const [a, b, c, d2] of f) t.push([v[a], v[b], v[c]], [v[a], v[c], v[d2]]);
    return build(t);
  }
  function cyl(rt, rb, h, seg) {                     // rt=0 就是圓錐
    const t = [];
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      const b0 = [Math.cos(a0) * rb, -h / 2, Math.sin(a0) * rb], b1 = [Math.cos(a1) * rb, -h / 2, Math.sin(a1) * rb];
      const t0 = [Math.cos(a0) * rt, h / 2, Math.sin(a0) * rt], t1 = [Math.cos(a1) * rt, h / 2, Math.sin(a1) * rt];
      t.push([b0, t0, b1]); if (rt > 0) t.push([b1, t0, t1], [[0, h / 2, 0], t1, t0]);
      t.push([[0, -h / 2, 0], b0, b1]);
    }
    return build(t);
  }
  function sphere(r, ws, hs, phiMax = Math.PI) {
    const t = [], P = (i, j) => { const th = i / ws * Math.PI * 2, ph = j / hs * phiMax; return [Math.cos(th) * Math.sin(ph) * r, Math.cos(ph) * r, Math.sin(th) * Math.sin(ph) * r]; };
    for (let i = 0; i < ws; i++) for (let j = 0; j < hs; j++) t.push([P(i, j), P(i + 1, j), P(i + 1, j + 1)], [P(i, j), P(i + 1, j + 1), P(i, j + 1)]);
    return build(t, [0, 0, 0]);
  }
  function ico(r) {
    const k = (1 + Math.sqrt(5)) / 2, v = [[-1, k, 0], [1, k, 0], [-1, -k, 0], [1, -k, 0], [0, -1, k], [0, 1, k], [0, -1, -k], [0, 1, -k], [k, 0, -1], [k, 0, 1], [-k, 0, -1], [-k, 0, 1]].map(p => norm(p).map(x => x * r));
    const f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    return build(f.map(([a, b, c]) => [v[a], v[b], v[c]]));
  }
  function tetra(r) { const v = [[1, 1, 1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1]].map(p => p.map(x => x * r * .6)); return build([[v[0], v[1], v[2]], [v[0], v[3], v[1]], [v[0], v[2], v[3]], [v[1], v[3], v[2]]]); }
  function disc(r, seg) { const t = []; for (let i = 0; i < seg; i++) { const a0 = i / seg * 6.2832, a1 = (i + 1) / seg * 6.2832; t.push([[0, 0, 0], [Math.cos(a1) * r, 0, Math.sin(a1) * r], [Math.cos(a0) * r, 0, Math.sin(a0) * r]]); } return build(t); }
  function crescent(r1, r2, a0, a1, seg) {           // 劍氣：在 XY 平面上的半月形，兩端變細
    const t = [];
    for (let i = 0; i < seg; i++) {
      const u0 = i / seg, u1 = (i + 1) / seg, th0 = a0 + (a1 - a0) * u0, th1 = a0 + (a1 - a0) * u1;
      const w0 = Math.sin(u0 * Math.PI), w1 = Math.sin(u1 * Math.PI);
      const i0 = r2 - (r2 - r1) * w0, i1 = r2 - (r2 - r1) * w1;
      const A = [Math.cos(th0) * r2, Math.sin(th0) * r2, 0], B = [Math.cos(th1) * r2, Math.sin(th1) * r2, 0];
      const C = [Math.cos(th1) * i1, Math.sin(th1) * i1, 0], D = [Math.cos(th0) * i0, Math.sin(th0) * i0, 0];
      t.push([A, B, C], [A, C, D]);
    }
    return build(t);
  }
  const G = {
    box: box(1, 1, 1), cone: cyl(0, .5, 1, 8), cyl: cyl(.5, .5, 1, 14), cloak: cyl(.2, .5, 1.2, 14), sphere: sphere(1, 20, 14),
    hair: sphere(1, 20, 8, Math.PI * .56), ico: ico(1), tetra: tetra(1), disc: disc(1, 40), cres: crescent(2.3, 3.3, -1.75, 1.75, 40)
  };

  // ---------- 場景物件 ----------
  const nodes = [];
  function node(g, o = {}) {
    const n = Object.assign({ g, col: [1, 1, 1], emi: [0, 0, 0], p: [0, 0, 0], r: [0, 0, 0], s: [1, 1, 1], parent: null, alpha: 1, blend: 0, unlit: 0, vis: true }, o);
    nodes.push(n); return n;
  }
  const hex = h => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
  const ground = node(G.disc, { col: hex(0xd5e0f2), s: [45, 1, 45] });
  // 遠處的冰山（被霧蓋住，製造深度感）
  for (let i = 0; i < 34; i++) {
    const a = i / 34 * 6.28 + Math.random() * .1, R = 16 + Math.random() * 14, h = 3 + Math.random() * 8;
    node(G.cone, { col: hex(0x6f93c8), p: [Math.cos(a) * R + 4, h / 2, Math.sin(a) * R], s: [1.5 + Math.random() * 2, h, 1.5 + Math.random() * 2], r: [0, Math.random() * 3, (Math.random() - .5) * .2] });
  }
  // 主角（顏色和 2D 版一樣：深藍斗篷、紅圍巾）
  const hero = node(null);
  const H = (g, o) => node(g, Object.assign({ parent: hero }, o));
  H(G.cloak, { col: hex(0x26345e), p: [0, .6, 0] });
  H(G.box, { col: hex(0x1b2547), p: [.06, .06, .17], s: [.24, .12, .16] }); H(G.box, { col: hex(0x1b2547), p: [.06, .06, -.17], s: [.24, .12, .16] });
  H(G.sphere, { col: hex(0xf6dcc8), emi: [.42, .28, .2], p: [0, 1.48, 0], s: [.3, .3, .3] });
  H(G.hair, { col: hex(0x3a2a2a), p: [-.02, 1.5, 0], s: [.325, .33, .325], r: [0, 0, .32] });
  H(G.box, { col: hex(0x3a2a2a), p: [-.2, 1.36, 0], s: [.14, .36, .52] });
  H(G.box, { col: hex(0x1d1d2a), p: [.29, 1.47, .1], s: [.04, .09, .05], unlit: 1 }); H(G.box, { col: hex(0x1d1d2a), p: [.29, 1.47, -.1], s: [.04, .09, .05], unlit: 1 });
  H(G.cyl, { col: hex(0xd6384a), p: [0, 1.2, 0], s: [.56, .14, .56] });
  const scarf = []; for (let i = 0; i < 11; i++) scarf.push(H(G.box, { col: hex(0xd6384a), s: [.24, .1, .05] }));
  const arm = H(null, { p: [.05, 1.14, .32] });
  node(G.box, { parent: arm, col: hex(0x26345e), p: [0, -.22, 0], s: [.13, .48, .13] });
  const sword = node(null, { parent: arm, p: [0, -.44, 0] });
  const blade = node(G.box, { parent: sword, col: hex(0xe6f4ff), emi: [0, 0, 0], p: [0, -.82, 0], s: [.05, 1.5, .13] });
  node(G.box, { parent: sword, col: hex(0xc9a24a), p: [0, -.05, 0], s: [.07, .05, .36] });
  node(G.box, { parent: sword, col: hex(0x3a2a2a), p: [0, .08, 0], s: [.06, .22, .06] });
  const heroShadow = node(G.disc, { col: [0, 0, .05], alpha: .35, blend: 1, unlit: 1, p: [0, .01, 0], s: [.6, 1, .6] });
  // 冰晶陣：主角蓄力時從地面冒出來
  const crystals = [];
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; crystals.push(node(G.cone, { parent: hero, col: hex(0xbfe4ff), emi: [.15, .35, .7], a, R: 1.9 + (i % 2) * .5, hgt: 1.1 + (i % 3) * .45 })); }
  // Boss（面向主角）
  const boss3 = node(null, { p: [7.2, 0, 0] });
  const B = (g, o) => node(g, Object.assign({ parent: boss3 }, o));
  const bossParts = [
    B(G.box, { col: hex(0x46689f), p: [0, .5, .55], s: [.6, 1, .6] }), B(G.box, { col: hex(0x46689f), p: [0, .5, -.55], s: [.6, 1, .6] }),
    B(G.ico, { col: hex(0x8fc3f0), emi: [.03, .1, .22], p: [0, 2.3, 0], s: [1.3, 1.65, 1.25] }),
    B(G.cone, { col: hex(0xd4ecff), p: [0, 3.35, 1.0], s: [.55, 1.2, .55], r: [.45, 0, 0] }), B(G.cone, { col: hex(0xd4ecff), p: [0, 3.35, -1.0], s: [.55, 1.2, .55], r: [-.45, 0, 0] }),
    B(G.box, { col: hex(0x5d86c8), p: [-.3, 2.1, 1.45], s: [.45, 1.6, .45], r: [0, 0, -.35] }), B(G.box, { col: hex(0x5d86c8), p: [-.3, 2.1, -1.45], s: [.45, 1.6, .45], r: [0, 0, -.35] })
  ];
  const eyes = [B(G.box, { col: [.8, .95, 1], unlit: 1, p: [-1.3, 2.85, .33], s: [.08, .13, .22] }), B(G.box, { col: [.8, .95, 1], unlit: 1, p: [-1.3, 2.85, -.33], s: [.08, .13, .22] })];
  bossParts.push(...eyes);
  const bossShadow = node(G.disc, { col: [0, 0, .05], alpha: .35, blend: 1, unlit: 1, p: [7.2, .012, 0], s: [1.7, 1, 1.7] });
  const frags = []; for (let i = 0; i < 48; i++) frags.push(node(G.tetra, { col: hex(i % 3 ? 0x8fc3f0 : 0xd4ecff), emi: [.05, .12, .25], vis: false }));
  // 劍氣（加法混色，會發光）
  const slashA = node(G.cres, { col: [.75, .92, 1], unlit: 1, blend: 2, vis: false });
  const slashB = node(G.cres, { col: [.35, .65, 1], unlit: 1, blend: 2, vis: false });

  // ---------- 粒子 ----------
  const snowP = Array.from({ length: 520 }, () => [rand(-14, 22), rand(0, 12), rand(-12, 10), rand(.02, .05)]);
  const stars = Array.from({ length: 260 }, () => { const a = rand(0, 6.28), e = rand(.15, 1.3), R = 70; return [Math.cos(a) * Math.cos(e) * R, Math.sin(e) * R, Math.sin(a) * Math.cos(e) * R, rand(.12, .3)]; });
  const motes = Array.from({ length: 90 }, () => ({ a: rand(0, 6.28), r: rand(.6, 2.6), y0: rand(-.5, .5), sp: rand(1.5, 3.5), s: rand(.05, .14) }));
  let burst = [];
  const sprBuf = gl.createBuffer(), sprVao = gl.createVertexArray();
  gl.bindVertexArray(sprVao); gl.bindBuffer(gl.ARRAY_BUFFER, sprBuf);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 36, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 36, 12);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 36, 20);

  const FOG = [.04, .07, .19];
  let phase2 = false, shatterDone = false;
  function reset(p2) {
    phase2 = p2; shatterDone = false; burst = [];
    hero.p = [0, 0, 0]; boss3.p = [7.2, 0, 0]; boss3.r = [0, 0, 0];
    bossParts.forEach(n => n.vis = true); bossShadow.vis = true; frags.forEach(f => f.vis = false);
    const ec = p2 ? [1, .35, .47] : [.8, .95, 1]; eyes.forEach(e => e.col = ec);
    bossParts[2].col = p2 ? hex(0x7fa6e6) : hex(0x8fc3f0);
  }
  function shatter() {
    shatterDone = true; bossParts.forEach(n => n.vis = false); bossShadow.vis = false;
    for (const f of frags) {
      f.vis = true; f.p = [7.2 + rand(-1, 1), rand(.5, 3.8), rand(-1.2, 1.2)];
      f.v = [rand(1, 9), rand(2, 9), rand(-6, 6)]; f.w = [rand(-9, 9), rand(-9, 9), rand(-9, 9)];
      const k = rand(.18, .5); f.s = [k, k, k];
    }
    for (let i = 0; i < 160; i++) { const a = rand(0, 6.28), e = rand(-1, 1), sp = rand(2, 12); burst.push({ p: [6.4, 2.3, 0], v: [Math.cos(a) * Math.cos(e) * sp, Math.sin(e) * sp + 2, Math.sin(a) * Math.cos(e) * sp], life: rand(.5, 1.2), s: rand(.06, .22) }); }
  }

  // ---------- 時間軸：每一格依照時間 t 擺好所有東西 ----------
  const e = (t, a, b) => clamp((t - a) / (b - a), 0, 1), ease = x => x * x * (3 - 2 * x);
  function pose(t, dt) {
    // 主角往前衝
    hero.p[0] = ease(e(t, 1.5, 1.82)) * 5.0;
    // 手臂：舉劍 → 停在頭上蓄力 → 往下斬
    arm.r[2] = t < 1.84 ? .9 + ease(e(t, .15, .8)) * (Math.PI - .9) : Math.PI - ease(e(t, 1.84, 1.98)) * (Math.PI - .15);
    const glow = e(t, .2, 1.2) * (1 - e(t, 2.3, 2.7));
    blade.emi = [.35 * glow * 2.2, .7 * glow * 2.2, 1 * glow * 2.2];
    // 圍巾飄動
    scarf.forEach((n, i) => { const k = i + 1, run = t > 1.5 && t < 1.9 ? 2.2 : 1; n.p = [-.12 - k * .17 * run, 1.2 - k * .015 + Math.sin(t * 10 - k * .7) * .03 * k, Math.sin(t * 7 - k * .5) * .025 * k]; n.r = [0, 0, Math.sin(t * 10 - k * .7) * .4]; n.s = [.24 * run, .1, .05]; });
    // 冰晶陣
    crystals.forEach((c, i) => { const k = ease(e(t, .85 + i * .015, 1.15 + i * .015)) * (1 - e(t, 1.95, 2.1)); c.vis = k > .01; c.s = [.32, c.hgt * k, .32]; c.p = [Math.cos(c.a) * c.R, c.hgt * k / 2, Math.sin(c.a) * c.R]; c.r = [Math.sin(c.a) * .35, 0, -Math.cos(c.a) * .35]; });
    heroShadow.p[0] = hero.p[0];
    // 劍氣
    const sk = e(t, 1.84, 2.25);
    slashA.vis = slashB.vis = sk > 0 && sk < 1;
    slashA.p = [6.1, 2.2, .2]; slashA.r = [0, 0, 1.2 - ease(sk) * 2.6]; slashA.s = [1 + sk * .5, 1 + sk * .5, 1]; slashA.alpha = (1 - sk) * 1.6;
    slashB.p = [6.0, 2.2, .1]; slashB.r = [0, 0, 1.5 - ease(sk) * 2.6]; slashB.s = [1.1 + sk * .6, 1.1 + sk * .6, 1]; slashB.alpha = (1 - sk) * .9;
    // Boss：被斬到後抖動 → 碎裂
    if (t > 1.86 && !shatterDone) boss3.p = [7.2 + Math.sin(t * 90) * .06, 0, 0];
    if (t > 2.06 && !shatterDone) shatter();
    for (const f of frags) if (f.vis) {
      f.v[1] -= 14 * dt; f.p = f.p.map((x, i) => x + f.v[i] * dt); f.r = f.r.map((x, i) => x + f.w[i] * dt);
      if (f.p[1] < .1) { f.p[1] = .1; f.v[1] *= -.3; f.v[0] *= .7; f.v[2] *= .7; }
    }
    for (const q of burst) { q.life -= dt; q.v[1] -= 4 * dt; q.p = q.p.map((x, i) => x + q.v[i] * dt); }
    burst = burst.filter(q => q.life > 0);
    for (const s of snowP) { s[1] -= dt * 1.1; s[0] -= dt * .4; if (s[1] < 0) { s[1] = 12; s[0] = rand(-14, 22); } }
  }
  // 運鏡：四個鏡頭，中間用硬切（像動畫分鏡）
  function camera(t) {
    let eye, at, fov = 45;
    if (t < .9) {                                   // ① 近景繞著主角轉，看他舉劍
      const k = ease(e(t, 0, .9)), a = -1.0 + k * 1.7, d = 3.6 - k * 1.0;
      eye = [Math.cos(a) * d, 1.35 + k * .15, Math.sin(a) * d]; at = [0, 1.3, 0]; fov = 42;
    } else if (t < 1.5) {                           // ② 低角度仰拍，冰晶陣冒出來
      const k = ease(e(t, .9, 1.5));
      eye = lerp3([-2.6, .35, 4.2], [-3.6, .5, 5.4], k); at = [.8, 1.6, 0]; fov = 50;
    } else if (t < 2.05) {                          // ③ 側面跟拍衝刺、斬
      const hx = hero.p[0];
      eye = [hx - .6, 1.7, 6.0]; at = [hx + 1.8, 1.5, 0]; fov = 48;
    } else {                                        // ④ 遠景看 Boss 碎掉，鏡頭慢慢推進
      const k = ease(e(t, 2.05, 3));
      eye = lerp3([1.6, 2.4, 8.8], [3.0, 2.2, 7.2], k); at = [6.6, 2.0, 0]; fov = 46;
    }
    const sh = (t > 1.85 && t < 2.35 ? (2.35 - t) * .5 : 0);   // 斬中時鏡頭震動
    eye = eye.map(x => x + (Math.random() - .5) * sh); at = at.map(x => x + (Math.random() - .5) * sh * .5);
    return { eye, at, fov };
  }

  // ---------- 畫出一格 ----------
  function render(t, dt) {
    pose(t, dt);
    const W = c3.width, Hh = c3.height; gl.viewport(0, 0, W, Hh);
    const cam = camera(t), V = lookAt(cam.eye, cam.at), VP = mul(persp(cam.fov * Math.PI / 180, W / Hh, .1, 200), V);
    gl.clearColor(...FOG, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    // 算出每個物體的世界矩陣（子物體 = 父物體 × 自己）
    for (const n of nodes) { const m = compose(n.p, n.r, n.s); n.W = n.parent ? mul(n.parent.W, m) : m; }
    const tip = xform(sword.W, [0, -1.55, 0]);
    const glow = e(t, .2, 1.2) * (1 - e(t, 2.3, 2.7));
    const u = MESH.u; gl.useProgram(MESH.p);
    gl.uniformMatrix4fv(u.VP, false, VP); gl.uniform3fv(u.cam, cam.eye); gl.uniform3fv(u.ldir, norm([-.5, .9, .6]));
    gl.uniform3fv(u.plPos, tip); gl.uniform3fv(u.plCol, [glow * 2.5, glow * 4.5, glow * 7]); gl.uniform3fv(u.fogCol, FOG); gl.uniform1f(u.fogD, .045);
    for (const pass of [0, 1, 2]) {                 // 先畫不透明 → 半透明 → 發光
      if (pass === 0) { gl.disable(gl.BLEND); gl.depthMask(true); }
      else if (pass === 1) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); }
      else { gl.blendFunc(gl.SRC_ALPHA, gl.ONE); }
      for (const n of nodes) {
        if (!n.g || !n.vis || n.blend !== pass) continue;
        let anc = n.parent, hidden = false; while (anc) { if (anc.vis === false) hidden = true; anc = anc.parent; }
        if (hidden) continue;
        gl.uniformMatrix4fv(u.M, false, n.W); gl.uniform3fv(u.col, n.col); gl.uniform3fv(u.emi, n.emi);
        gl.uniform1f(u.alpha, n.alpha); gl.uniform1f(u.unlit, n.unlit); gl.uniform1f(u.two, n.g.smooth ? 0 : 1);
        gl.bindVertexArray(n.g.vao); gl.drawArrays(gl.TRIANGLES, 0, n.g.n);
      }
    }
    // 發光點
    const R = [V[0], V[4], V[8]], U = [V[1], V[5], V[9]], data = [];
    const spr = (p, s, c, a) => {
      const q = (x, y) => [p[0] + (R[0] * x + U[0] * y) * s, p[1] + (R[1] * x + U[1] * y) * s, p[2] + (R[2] * x + U[2] * y) * s];
      const A = q(-1, -1), Bq = q(1, -1), C = q(1, 1), D = q(-1, 1);
      for (const [v, uv] of [[A, [0, 0]], [Bq, [1, 0]], [C, [1, 1]], [A, [0, 0]], [C, [1, 1]], [D, [0, 1]]]) data.push(...v, ...uv, c[0], c[1], c[2], a);
    };
    spr([-40, 38, -45], 9, [.9, .95, 1], .9);                       // 月亮
    spr([-40, 38, -45], 22, [.5, .65, 1], .25);
    for (const s of stars) spr(s, s[3], [1, 1, 1], .8);
    for (const s of snowP) spr(s, s[3], [1, 1, 1], .55);
    spr(tip, .25 + glow * 1.1 + Math.sin(t * 30) * .05 * glow, [.6, .85, 1], glow * 1.2);   // 劍尖光
    if (t > .9 && t < 2.0) for (const m of motes) {                   // 冰晶陣的光點往上旋轉
      const k = e(t, .9, 1.2) * (1 - e(t, 1.8, 2.0)), a = m.a + t * m.sp, y = ((t - .9) * m.sp * .9 + m.y0 + 5) % 3;
      spr([hero.p[0] + Math.cos(a) * m.r, y, Math.sin(a) * m.r], m.s, [.6, .85, 1], k);
    }
    const hit = e(t, 1.84, 1.9) * (1 - e(t, 1.95, 2.4));
    if (hit > 0) { spr([6.2, 2.3, .3], 4 * hit + 1, [.8, .92, 1], hit); spr([6.2, 2.3, .3], 9 * hit, [.4, .6, 1], hit * .5); }
    for (const q of burst) spr(q.p, q.s, [.7, .9, 1], Math.min(1, q.life * 2));
    gl.useProgram(SPR.p); gl.uniformMatrix4fv(SPR.u.VP, false, VP);
    gl.bindVertexArray(sprVao); gl.bindBuffer(gl.ARRAY_BUFFER, sprBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
    gl.drawArrays(gl.TRIANGLES, 0, data.length / 9);
    gl.depthMask(true); gl.disable(gl.BLEND);
  }
  // 先畫一格不顯示的畫面，讓著色器預先編譯，放大招時才不會卡一下
  try { reset(false); render(0, 0); } catch (err) { console.error(err); return null; }
  return { reset, render };
})();

const SFX3 = {
  charge: () => { tone(180, 1.0, 'sawtooth', .07, 4); tone(360, 1.0, 'sine', .06, 3); },
  crystal: () => { for (let i = 0; i < 6; i++) setTimeout(() => tone(1200 + i * 180, .25, 'triangle', .04), i * 40); },
  slash: () => { noiseBurst(.35, .3, 1500); tone(90, .6, 'sine', .3, .4); },
  shatter: () => { noiseBurst(.6, .25, 2500); for (let i = 0; i < 8; i++) setTimeout(() => tone(rand(1500, 3200), .2, 'triangle', .04), i * 35); }
};

function startCut() {
  const p = player; p.mp = 0;
  cut = { t: 0, fired: {} };
  hazards = [];                                        // 放奧義時清掉場上的冰柱、衝擊波
  document.body.classList.add('cutting');
  cutText.innerHTML = '<small>奧 義</small>霜月斬'; cutText.classList.remove('purple'); cutText.style.transition = 'none';
  if (FX) { FX.reset(boss.phase === 2); c3.classList.add('on'); }
  else cut.len = .5;                                   // 不支援 WebGL2：只做閃光
}
function updateCut(dt) {
  const t = cut.t += dt, len = cut.len || CUT_LEN, f = cut.fired, once = (k, at, fn) => { if (!f[k] && t >= at) { f[k] = 1; fn(); } };
  if (FX) {
    once('a', 0, SFX3.charge); once('b', .88, SFX3.crystal); once('c', 1.84, SFX3.slash); once('d', 2.06, SFX3.shatter);
    FX.render(Math.min(t, len), dt);
    // 招式名稱：鏡頭②出現，鏡頭③消失
    const tk = clamp((t - .95) / .2, 0, 1) * (1 - clamp((t - 1.75) / .12, 0, 1));
    cutText.style.opacity = tk; cutText.style.transform = `translateX(-50%) scale(${1.25 - .25 * Math.min(1, (t - .95) / .2)})`;
    // 斬中瞬間的白光、結尾淡出成白色再回到 2D
    flashEl.style.opacity = Math.max(clamp(1 - (t - 1.86) / .2, 0, 1) * (t >= 1.86 ? 1 : 0), clamp((t - 2.7) / .3, 0, 1));
  } else flashEl.style.opacity = 1 - t / len;
  if (t >= len) endCut();
}
function endCut() {
  cut = null; c3.classList.remove('on'); cutText.style.opacity = 0; document.body.classList.remove('cutting');
  for (const k in keys) keys[k] = false;
  flashEl.style.transition = 'opacity .45s'; flashEl.style.opacity = 0; setTimeout(() => flashEl.style.transition = '', 500);
  const b = boss;
  if (b.st.startsWith('slam') || b.y + b.h < GROUND) b.y = GROUND - b.h;   // 如果 Boss 在空中，先放回地面
  skillInv(BURST_INV);   // 奧義結束後再給 1 秒無敵
  for (let i = 0; i < 40; i++) shatter(b.x + rand(0, b.w), b.y + rand(0, b.h), 1);
  flare(b.x + b.w / 2, b.y + b.h / 2, 300, '150,210,255', .45); spark(b.x + b.w / 2, b.y + b.h / 2, 40, '170,220,255', 1100, PI);
  parts.push({ ring: true, big: true, x: b.x + b.w / 2, y: b.y + b.h / 2, life: .45, max: .45, c: '170,220,255' });
  damageBoss(SKILL_DMG, { x: b.x, y: b.y + 40, w: b.w, h: 40 }, true);
  if (boss.st !== 'dead' && boss.st !== 'roar') setBoss('stun', .9);
  shake = 14; hitstop = .1;
  for (const k in pressed) pressed[k] = false;
}

