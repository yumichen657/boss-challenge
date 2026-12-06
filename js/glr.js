// =====================================================================
// WebGL 繪圖層（glr＝GL renderer）：把「每一幀都要填滿整個畫面」的工作交給顯示卡
//
// 為什麼：量過每一幀的時間，最貴的是
//   ① 光暈：把發光的東西模糊後疊上去（約 33%）
//   ② 背景：每一幀把整張背景圖鋪滿畫面、再畫雪（約 27%）
//   這兩件事跟畫面上有什麼無關、每一關都一樣重，而且正好是顯示卡最擅長的（每個點同時算）
//
// 畫面現在分三層（由下往上）：
//   #glBack  WebGL：背景圖、操作區的地面漸層、雪；還有會「改到背景顏色」的效果（灰階、反色圈）
//   #game    原本的 2D 畫布，改成透明底：只畫角色、Boss、招式、粒子、介面
//   #glGlow  WebGL：光暈。用很小的畫布（主畫面的 1/3 寬高）在顯示卡上模糊，
//            CSS 的 mix-blend-mode: plus-lighter 讓它「加亮」在下面兩層上（跟原本的 lighter 一樣）
//
// 不支援 WebGL（或網址加 ?gl=0）就整個關掉，game.js 會用原本的 2D 做法
// =====================================================================
const GLR = (() => {
  const Q = new URLSearchParams(location.search);
  let pref = Q.get('gl'); if (Q.get('bench')) pref = Q.get('bench') === 'gl' ? '1' : '0';   // 效能測試：照測試項目決定
  if (pref === null) try { pref = localStorage.getItem('bc_gl'); } catch (e) {}   // 暫停選單可以切換（存在手機裡）
  // 預設用 2D：使用者手機實測（第 2、3、8、10 關，各比兩次）WebGL 分層沒有比較順（平均每秒張數一樣、卡頓次數 2D 略少），
  // 多疊兩層畫面反而要多合成。想用的話暫停選單切成 WebGL（或網址 ?gl=1）
  if (pref !== '1') return { on: false };
  const back = document.createElement('canvas'), front = document.createElement('canvas');
  back.id = 'glBack'; front.id = 'glGlow';
  const opt = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false, powerPreference: 'default' };
  const gl = back.getContext('webgl', Object.assign({}, opt, { alpha: false })), fl = front.getContext('webgl', opt);
  if (!gl || !fl) return { on: false };
  cv.parentNode.insertBefore(back, cv); cv.parentNode.insertBefore(front, cv.nextSibling);
  const blend = CSS.supports && CSS.supports('mix-blend-mode', 'plus-lighter') ? 'plus-lighter' : 'screen';   // 舊瀏覽器沒有 plus-lighter：用 screen（暗的地方幾乎一樣）
  front.style.mixBlendMode = blend;
  document.body.classList.add('gl');

  // ---------- 小工具 ----------
  function prog(c, vs, fs) {
    const sh = (t, s) => { const o = c.createShader(t); c.shaderSource(o, s); c.compileShader(o); if (!c.getShaderParameter(o, c.COMPILE_STATUS)) throw new Error(c.getShaderInfoLog(o)); return o; };
    const p = c.createProgram(); c.attachShader(p, sh(c.VERTEX_SHADER, vs)); c.attachShader(p, sh(c.FRAGMENT_SHADER, fs)); c.linkProgram(p);
    if (!c.getProgramParameter(p, c.LINK_STATUS)) throw new Error(c.getProgramInfoLog(p));
    const u = {}, n = c.getProgramParameter(p, c.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = c.getActiveUniform(p, i), k = a.name.replace(/\[0\]$/, ''); u[k] = c.getUniformLocation(p, a.name); }
    return { p, u, a: k => c.getAttribLocation(p, k) };
  }
  function tex(c) { const t = c.createTexture(); c.bindTexture(c.TEXTURE_2D, t);
    c.texParameteri(c.TEXTURE_2D, c.TEXTURE_MIN_FILTER, c.LINEAR); c.texParameteri(c.TEXTURE_2D, c.TEXTURE_MAG_FILTER, c.LINEAR);
    c.texParameteri(c.TEXTURE_2D, c.TEXTURE_WRAP_S, c.CLAMP_TO_EDGE); c.texParameteri(c.TEXTURE_2D, c.TEXTURE_WRAP_T, c.CLAMP_TO_EDGE); return t; }
  function quadBuf(c) { const b = c.createBuffer(); c.bindBuffer(c.ARRAY_BUFFER, b); c.bufferData(c.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), c.STATIC_DRAW); return b; }
  function hex(s) { const m = /^#?([0-9a-f]{6})$/i.exec(s || ''); if (!m) return [0, 0, 0]; const v = parseInt(m[1], 16); return [(v >> 16 & 255) / 255, (v >> 8 & 255) / 255, (v & 255) / 255]; }

  // =====================================================================
  // 底層：背景
  // =====================================================================
  // 一個長方形（4 個角用矩陣換算到螢幕），可以貼圖或畫上下漸層；
  // 片段著色器順便做「灰階」和「反色圈」（最多 6 個），這樣只要畫一次背景
  const quadVS = `attribute vec2 a; uniform vec2 u_p0, u_px, u_py, u_res; varying vec2 v;
    void main() { v = a; vec2 q = u_p0 + u_px * a.x + u_py * a.y; gl_Position = vec4(q / u_res * 2.0 - 1.0, 0.0, 1.0); gl_Position.y = -gl_Position.y; }`;
  const quadFS = `precision mediump float; varying vec2 v; uniform sampler2D u_t; uniform int u_mode; uniform vec3 u_c0, u_c1;
    uniform float u_gray; uniform vec4 u_inv[6]; uniform float u_invA[6]; uniform float u_H;
    void main() {
      vec3 c = u_mode == 0 ? texture2D(u_t, v).rgb : mix(u_c0, u_c1, v.y);
      float l = dot(c, vec3(.299, .587, .114)); c = mix(c, vec3(l), u_gray);
      vec2 f = vec2(gl_FragCoord.x, u_H - gl_FragCoord.y);
      for (int i = 0; i < 6; i++) { if (u_invA[i] <= 0.0) continue; float d = distance(f, u_inv[i].xy);
        if (d <= u_inv[i].z && d >= u_inv[i].w) c = mix(c, 1.0 - c, u_invA[i]); }
      gl_FragColor = vec4(c, 1.0);
    }`;
  const snowVS = `attribute vec4 a; uniform mat3 u_m; uniform vec2 u_res; uniform float u_k; varying float va;
    void main() { vec3 q = u_m * vec3(a.xy, 1.0); gl_Position = vec4(q.xy / u_res * 2.0 - 1.0, 0.0, 1.0); gl_Position.y = -gl_Position.y;
      gl_PointSize = max(1.0, a.z * u_k); va = a.w; }`;
  const snowFS = `precision mediump float; varying float va; uniform float u_gray;
    void main() { float d = length(gl_PointCoord - .5) * 2.0; float k = clamp((1.0 - d) * 2.0, 0.0, 1.0);
      vec3 c = mix(vec3(235.0, 242.0, 255.0) / 255.0, vec3(.95), u_gray); gl_FragColor = vec4(c, 1.0) * va * k; }`;
  let QP, SP, qb, sb, bgTex = null, bgSize = [1, 1];
  try { QP = prog(gl, quadVS, quadFS); SP = prog(gl, snowVS, snowFS); } catch (e) { console.warn('WebGL 背景層建立失敗，改用 2D', e); back.remove(); front.remove(); document.body.classList.remove('gl'); return { on: false }; }
  qb = quadBuf(gl); sb = gl.createBuffer();
  const snowArr = new Float32Array(4 * 400);

  // 這一幀要加的背景效果（draw() 一開始清空，Boss／特效在畫的時候加進來，最後畫背景時一起用）
  const fx = { gray: 0, inv: [] };
  function frameBegin() { fx.gray = 0; fx.inv.length = 0; }

  function setBG(canvas) {                                   // 背景只畫一次：整張變成顯示卡裡的貼圖
    if (!bgTex) bgTex = tex(gl);
    gl.bindTexture(gl.TEXTURE_2D, bgTex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas); bgSize = [canvas.width, canvas.height];
  }
  function size(c, w, h) { if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } }
  const mapPt = (M, x, y) => [M.a * x + M.c * y + M.e, M.b * x + M.d * y + M.f];

  // 畫一個長方形（世界座標 x,y,w,h；M＝世界→畫布像素的矩陣）
  function rect(M, x, y, w, h, mode, c0, c1) {
    const p0 = mapPt(M, x, y), px = mapPt(M, x + w, y), py = mapPt(M, x, y + h);
    gl.useProgram(QP.p); gl.bindBuffer(gl.ARRAY_BUFFER, qb); const a = QP.a('a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    gl.uniform2f(QP.u.u_p0, p0[0], p0[1]); gl.uniform2f(QP.u.u_px, px[0] - p0[0], px[1] - p0[1]); gl.uniform2f(QP.u.u_py, py[0] - p0[0], py[1] - p0[1]);
    gl.uniform2f(QP.u.u_res, back.width, back.height); gl.uniform1f(QP.u.u_H, back.height);
    gl.uniform1i(QP.u.u_mode, mode); if (mode === 0) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, bgTex); gl.uniform1i(QP.u.u_t, 0); }
    else { gl.uniform3fv(QP.u.u_c0, c0); gl.uniform3fv(QP.u.u_c1, c1); }
    gl.uniform1f(QP.u.u_gray, fx.gray);
    const inv = new Float32Array(24), ia = new Float32Array(6);
    fx.inv.slice(0, 6).forEach((r, i) => { inv.set([r.x, r.y, r.r, r.r0], i * 4); ia[i] = r.a; });
    gl.uniform4fv(QP.u.u_inv, inv); gl.uniform1fv(QP.u.u_invA, ia);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  // 畫背景層：在 draw() 最後呼叫（這時這一幀的灰階、反色圈都已經登記好了）
  // M＝世界座標的矩陣（含畫面震動、衝擊拉近）
  function drawBack(M, o) {
    size(back, cv.width, cv.height);
    gl.viewport(0, 0, back.width, back.height);
    gl.clearColor(6 / 255, 11 / 255, 31 / 255, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.BLEND);
    if (bgTex) rect(M, o.bx, o.by, o.bw, o.bh, 0);
    if (o.band) rect(M, o.band.x, o.band.y, o.band.w, o.band.h, 1, hex(o.band.c0), hex(o.band.c1));
    if (o.snow) {                                            // 雪：一次把所有雪花當成「點」送給顯示卡
      const n = Math.min(400, snow.length);
      for (let i = 0; i < n; i++) { const s = snow[i]; snowArr.set([s.x, s.y, (.8 + s.z * 1.8) * 2, .3 + s.z * .6], i * 4); }
      gl.useProgram(SP.p); gl.bindBuffer(gl.ARRAY_BUFFER, sb); gl.bufferData(gl.ARRAY_BUFFER, snowArr.subarray(0, n * 4), gl.DYNAMIC_DRAW);
      const a = SP.a('a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 4, gl.FLOAT, false, 0, 0);
      gl.uniformMatrix3fv(SP.u.u_m, false, [M.a, M.b, 0, M.c, M.d, 0, M.e, M.f, 1]); gl.uniform2f(SP.u.u_res, back.width, back.height);
      gl.uniform1f(SP.u.u_k, Math.hypot(M.a, M.b)); gl.uniform1f(SP.u.u_gray, fx.gray);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.POINTS, 0, n); gl.disable(gl.BLEND);
    }
  }

  // =====================================================================
  // 上層：光暈
  // =====================================================================
  // 發光的東西先照舊用 2D 畫在小畫布（glowCv，主畫面的 1/3 寬高）→ 整張傳給顯示卡 →
  // 橫向模糊（存到另一張貼圖）→ 直向模糊＋加上沒模糊的（比較銳利的核心）→ 畫在 #glGlow
  const fsVS = `attribute vec2 a; varying vec2 v; void main() { v = a; gl_Position = vec4(a * 2.0 - 1.0, 0.0, 1.0); }`;
  const blurFS = `precision mediump float; varying vec2 v; uniform sampler2D u_t, u_s; uniform vec2 u_d; uniform float u_sig, u_sharp, u_out;
    void main() {
      vec4 s = vec4(0.0); float tw = 0.0;
      for (int i = -6; i <= 6; i++) { float x = float(i); float w = exp(-x * x / (2.0 * u_sig * u_sig)); s += texture2D(u_t, v + u_d * x) * w; tw += w; }
      s /= tw;
      if (u_out > 0.0) { vec3 c = (s.rgb + texture2D(u_s, v).rgb * u_sharp) * u_out; gl_FragColor = vec4(c, max(max(c.r, c.g), c.b)); }
      else gl_FragColor = s;
    }`;
  let BP, fb, srcTex, midTex, fqb, midW = 0, midH = 0, glowOn = false;
  try { BP = prog(fl, fsVS, blurFS); } catch (e) { console.warn('WebGL 光暈層建立失敗', e); }
  if (BP) {
    fqb = quadBuf(fl); srcTex = tex(fl); midTex = tex(fl); fb = fl.createFramebuffer(); glowOn = true;
  }
  function blurPass(t, s, dx, dy, sig, sharp, out) {
    fl.useProgram(BP.p); fl.bindBuffer(fl.ARRAY_BUFFER, fqb); const a = BP.a('a'); fl.enableVertexAttribArray(a); fl.vertexAttribPointer(a, 2, fl.FLOAT, false, 0, 0);
    fl.activeTexture(fl.TEXTURE0); fl.bindTexture(fl.TEXTURE_2D, t); fl.uniform1i(BP.u.u_t, 0);
    fl.activeTexture(fl.TEXTURE1); fl.bindTexture(fl.TEXTURE_2D, s); fl.uniform1i(BP.u.u_s, 1);
    fl.uniform2f(BP.u.u_d, dx, dy); fl.uniform1f(BP.u.u_sig, sig); fl.uniform1f(BP.u.u_sharp, sharp); fl.uniform1f(BP.u.u_out, out);
    fl.drawArrays(fl.TRIANGLE_STRIP, 0, 4);
  }
  // src：發光的小畫布；r：模糊半徑（小畫布的像素）；cssW/H：#glGlow 在螢幕上要放多大（CSS 像素）
  function glow(src, r, cssW, cssH) {
    if (!glowOn) return false;
    const w = src.width, h = src.height;
    size(front, w, h);
    const st = front.style, ws = cssW + 'px', hs = cssH + 'px';
    if (st.width !== ws) st.width = ws; if (st.height !== hs) st.height = hs;
    if (st.display === 'none') st.display = '';
    fl.activeTexture(fl.TEXTURE0); fl.bindTexture(fl.TEXTURE_2D, srcTex); fl.pixelStorei(fl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); fl.pixelStorei(fl.UNPACK_FLIP_Y_WEBGL, true);   // 畫布第一列是最上面、WebGL 的貼圖第一列是最下面：上傳時翻過來
    fl.texImage2D(fl.TEXTURE_2D, 0, fl.RGBA, fl.RGBA, fl.UNSIGNED_BYTE, src);
    if (midW !== w || midH !== h) { midW = w; midH = h; fl.bindTexture(fl.TEXTURE_2D, midTex); fl.texImage2D(fl.TEXTURE_2D, 0, fl.RGBA, w, h, 0, fl.RGBA, fl.UNSIGNED_BYTE, null);
      fl.bindFramebuffer(fl.FRAMEBUFFER, fb); fl.framebufferTexture2D(fl.FRAMEBUFFER, fl.COLOR_ATTACHMENT0, fl.TEXTURE_2D, midTex, 0); }
    fl.disable(fl.BLEND);
    fl.bindFramebuffer(fl.FRAMEBUFFER, fb); fl.viewport(0, 0, w, h); blurPass(srcTex, srcTex, 1 / w, 0, Math.max(.5, r), 0, 0);   // 橫向
    fl.bindFramebuffer(fl.FRAMEBUFFER, null); fl.viewport(0, 0, w, h); blurPass(midTex, srcTex, 0, 1 / h, Math.max(.5, r), .58, .95);   // 直向＋核心
    return true;
  }
  function glowOff() { if (front.style.display !== 'none') front.style.display = 'none'; }

  // 畫面壞掉（手機切到背景太久、顯示卡重置）：整個退回 2D
  const lost = e => { e.preventDefault(); api.on = false; document.body.classList.remove('gl'); back.remove(); front.remove(); };
  back.addEventListener('webglcontextlost', lost); front.addEventListener('webglcontextlost', lost);

  const api = { on: true, blend, fx, _ctx: [gl, fl], frameBegin, setBG, drawBack, glow, glowOff,
    // 灰階（0～1）：時停用
    gray(a) { fx.gray = Math.max(fx.gray, a); },
    // 反色圈：中心 x,y、外半徑 r、內半徑 r0（0＝實心圓）、強度 a；座標是畫布像素（用 devPt 換算）
    invert(x, y, r, r0, a) { fx.inv.push({ x, y, r, r0, a }); }
  };
  return api;
})();

// ---- 會「改到已經畫好的畫面」的效果：WebGL 模式下背景在另一層，兩邊都要做 ----
// 2D 那層：把自己（透明的地方還是透明）套濾鏡再蓋回去；背景那層：交給 GLR 的著色器
const devPt = (x, y) => { const M = g.getTransform(); return [M.a * x + M.c * y + M.e, M.b * x + M.d * y + M.f, Math.hypot(M.a, M.b)]; };
function screenGray(a) {                                     // 整個畫面變灰（a：0～1）
  if (!GLR.on) { g.save(); g.globalCompositeOperation = 'saturation'; g.globalAlpha = a; g.fillStyle = '#808080'; g.setTransform(1, 0, 0, 1, 0, 0); g.fillRect(0, 0, cv.width, cv.height); g.restore(); return; }
  GLR.gray(a);
  if (typeof g.filter === 'string') { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = a; g.filter = 'grayscale(1)'; g.drawImage(cv, 0, 0); g.restore(); }
}
function screenInvert(x, y, r, r0, a) {                      // 圓（或圓環）裡面顏色反轉；x,y,r 是目前座標系（世界或螢幕）的值
  if (!GLR.on) {
    g.save(); g.globalCompositeOperation = 'difference'; g.fillStyle = `rgba(255,255,255,${a})`; g.beginPath(); g.arc(x, y, r, 0, TAU);
    if (r0 > 0) g.arc(x, y, r0, 0, TAU, true); g.fill(); g.restore(); return;
  }
  const [dx, dy, k] = devPt(x, y); GLR.invert(dx, dy, r * k, r0 * k, a);
  if (typeof g.filter === 'string') {
    g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); if (r0 > 0) g.arc(x, y, r0, 0, TAU, true); g.clip();
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = a; g.filter = 'invert(1)'; g.drawImage(cv, 0, 0); g.restore();
  }
}
