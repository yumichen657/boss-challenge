// =====================================================================
// 特效圖庫（SPRA）：常用的小特效「畫一次、存起來、之後直接貼」
//
// 為什麼：粒子、光芒、柔光圈以前每一幀都用程式重新畫——算形狀、建漸層（漸層每建一次都要準備一次著色）。
//   一個技能一次爆出上百個，手機就會在那幾幀掉幀。大遊戲的特效是美術先做好的圖，貼圖非常快。
// 我們沒有美術圖，所以讓程式自己畫：第一次用到某一種（例如「紫色的火花」）時，用原本的畫法畫在一張
//   大圖（圖集，1024×1024）上的一小格；之後每一幀只要從圖集貼那一格，改位置、大小、旋轉、透明度。
//   全部特效都在同一張大圖上 → 瀏覽器可以把連續的貼圖合成一次交給顯示卡。
// 圖集滿了（種類太多）就回傳 null，呼叫的地方會用原本的畫法，不會壞掉。
// =====================================================================
const SPRA = (() => {
  const SIZE = 1024, PAD = 2;
  const atlas = document.createElement('canvas'); atlas.width = atlas.height = SIZE;
  const A = atlas.getContext('2d');
  let cx = 0, cy = 0, rowH = 0;
  const map = new Map();
  function alloc(w, h) {
    if (cx + w + PAD > SIZE) { cx = 0; cy += rowH + PAD; rowH = 0; }
    if (cy + h + PAD > SIZE || w > SIZE) return null;
    const r = { x: cx, y: cy, w, h }; cx += w + PAD; rowH = Math.max(rowH, h); return r;
  }
  // key：這張圖的名字（含顏色）；w,h：像素大小；paint(c, w, h)：在 (0,0)～(w,h) 裡畫一次
  const OFF = new URLSearchParams(location.search).get('bench') === 'nospr';   // 效能測試的對照組：不用圖庫（照原本的畫法）
  function get(key, w, h, paint) {
    if (OFF) return null;
    let r = map.get(key); if (r !== undefined) return r;
    r = alloc(Math.ceil(w), Math.ceil(h));
    if (r) { A.save(); A.translate(r.x, r.y); A.beginPath(); A.rect(0, 0, r.w, r.h); A.clip(); try { paint(A, r.w, r.h); } finally { A.restore(); } }
    map.set(key, r); return r;
  }
  // 貼：中心在 (x, y)、寬 dw 高 dh（目前的座標系）
  function put(r, x, y, dw, dh, alpha) {
    const a = g.globalAlpha; g.globalAlpha = a * alpha;
    g.drawImage(atlas, r.x, r.y, r.w, r.h, x - dw / 2, y - dh / 2, dw, dh); g.globalAlpha = a;
  }
  // 貼＋旋轉（不用 save／restore：轉過去、貼、轉回來）
  function putR(r, x, y, rot, dw, dh, alpha) {
    const a = g.globalAlpha; g.globalAlpha = a * alpha;
    g.translate(x, y); g.rotate(rot);
    g.drawImage(atlas, r.x, r.y, r.w, r.h, -dw / 2, -dh / 2, dw, dh);
    g.rotate(-rot); g.translate(-x, -y); g.globalAlpha = a;
  }
  // 圓形柔光（放射狀漸層）：stops＝[[位置, 'r,g,b', 不透明度], ...]，畫成 128×128，用的時候放大縮小
  function radial(stops) {
    const key = 'rad|' + stops.map(s => s.join('/')).join('|');
    return get(key, 128, 128, (c) => { const gr = c.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [p, col, al] of stops) gr.addColorStop(p, `rgba(${col},${al})`); c.fillStyle = gr; c.fillRect(0, 0, 128, 128); });
  }
  return { get, put, putR, radial, atlas, get size() { return map.size; } };
})();
// 圓形柔光（取代「建一個放射狀漸層、畫一個圓」）：stops＝[[位置, 'r,g,b', 不透明度], ...]，alpha＝整體再乘的透明度
function glowDot(x, y, R, stops, alpha = 1) {
  if (!(R > 0)) return;
  const sp = SPRA.radial(stops);
  if (sp) { SPRA.put(sp, x, y, R * 2, R * 2, alpha); return; }
  const gr = g.createRadialGradient(x, y, 0, x, y, R); for (const [p, c, a] of stops) gr.addColorStop(p, `rgba(${c},${a * alpha})`);
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, R, 0, TAU); g.fill();
}
