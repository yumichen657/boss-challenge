// =====================================================================
// 效能顯示（暫停選單的「效能顯示」，或網址加 ?perf=1／?perf=2）
//   簡單：左上角顯示 每秒幾張、每幀程式花幾毫秒、目前畫質、用 WebGL 還是 2D
//   詳細：每一項（Boss、招式、角色、光暈……）畫完都逼顯示卡真的畫完再計時 → 看得出顯示卡卡在哪
//         （會讓遊戲變慢一點，只用來找問題）
// 電腦上量不到手機顯示卡的真實速度，所以要在手機上開這個看
// =====================================================================
const PERF = (() => {
  const Q = new URLSearchParams(location.search);
  let mode = +(Q.get('perf') ?? (() => { try { return localStorage.getItem('bc_perf') || 0; } catch (e) { return 0; } })()) || 0;
  const box = document.createElement('div'); box.id = 'perfBox'; box.hidden = !mode; document.body.appendChild(box);
  const T = {}; let N = 0, frames = 0, jsSum = 0, jsMax = 0, t0 = performance.now(), drawSum = 0;
  const c2 = cv.getContext('2d'), px = new Uint8Array(4);
  const flush = () => { c2.getImageData(0, 0, 1, 1); if (GLR.on && GLR._ctx) for (const c of GLR._ctx) c.readPixels(0, 0, 1, 1, c.RGBA, c.UNSIGNED_BYTE, px); };
  const GROUP = { updatePlayer: '邏輯', 'BD.update': '邏輯', 'BD.updateHazards': '邏輯', updateParts: '邏輯',
    drawBossTele: 'Boss', 'BD.draw': 'Boss', drawTeleBack: 'Boss', drawTeleFront: 'Boss', drawTeleRelease: 'Boss',
    'BD.drawHazards': '招式', 'BD.drawBack': '招式', 'BD.drawFront': '招式', drawPlayerFaded: '角色', drawParts: '粒子',
    drawGlowLayer: '光暈', drawUI: '介面', drawLock: '介面', drawAim: '介面', drawAir: '介面', drawPlats: '介面', 'GLR.drawBack': '背景' };
  let depth = 0, wrapped = false;
  function wrap(obj, name, label) {
    const f = obj[name]; if (typeof f !== 'function') return;
    obj[name] = function () {
      if (mode < 2 || depth > 0) return f.apply(this, arguments);
      depth++; flush(); const s = performance.now();
      try { return f.apply(this, arguments); } finally { flush(); const k = GROUP[label]; T[k] = (T[k] || 0) + performance.now() - s; depth--; }
    };
  }
  function wrapAll() {
    if (wrapped) return; wrapped = true;
    for (const n of ['updatePlayer', 'updateParts', 'drawBossTele', 'drawTeleBack', 'drawTeleFront', 'drawTeleRelease', 'drawPlayerFaded', 'drawParts', 'drawGlowLayer', 'drawUI', 'drawLock', 'drawAim', 'drawAir', 'drawPlats']) wrap(window, n, n);
    for (const n of ['update', 'updateHazards', 'draw', 'drawHazards', 'drawBack', 'drawFront']) wrap(BD, n, 'BD.' + n);
    if (GLR.on) wrap(GLR, 'drawBack', 'GLR.drawBack');
    const d0 = window.draw;
    window.draw = function () { if (mode < 2) return d0(); flush(); const s = performance.now(); try { d0(); } finally { flush(); drawSum += performance.now() - s; } };
  }
  // game.js 的 frame() 每一幀呼叫：js＝這一幀程式花的時間
  function tick(js) {
    if (!mode) return;
    frames++; jsSum += js; jsMax = Math.max(jsMax, js);
    const now = performance.now(); if (now - t0 < 1000) return;
    const sec = (now - t0) / 1000, fps = frames / sec;
    let html = `<b>${Math.round(fps)}</b> fps　程式 ${(jsSum / frames).toFixed(1)} ms（最慢 ${jsMax.toFixed(0)}）　${GLR.on ? 'WebGL' : '2D'}　畫質 ${Math.min(devicePixelRatio || 1, renderCap)}x`;
    if (mode >= 2) {
      const all = drawSum / frames; let known = 0; const rows = [];
      for (const k in T) { const v = T[k] / frames; if (k !== '邏輯') known += v; rows.push([k, v]); }
      rows.push([GLR.on ? '其他' : '背景＋其他', Math.max(0, all - known)]);
      rows.sort((a, b) => b[1] - a[1]);
      html += `<br>畫圖 ${all.toFixed(1)} ms：` + rows.map(([k, v]) => `${k} ${v.toFixed(1)}`).join('　');
      for (const k in T) delete T[k]; drawSum = 0;
    }
    box.innerHTML = html; frames = 0; jsSum = 0; jsMax = 0; t0 = now;
  }
  function set(m) { mode = m; box.hidden = !m; try { localStorage.setItem('bc_perf', m); } catch (e) {} if (m >= 2) wrapAll(); }
  if (mode >= 2) wrapAll();
  // 每一幀程式花多少時間：把 game.js 的 frame 包起來量（frame 裡面用名字呼叫自己，所以換掉全域的 frame 就好）
  const f0 = window.frame;
  window.frame = function (now) { const s = performance.now(), before = lastDraw; f0(now); if (lastDraw !== before) tick(performance.now() - s); };
  return { tick, set, get mode() { return mode; } };
})();
