// =====================================================================
// 精靈圖角色：用預先算好的圖片畫角色（圖片由 tools/bake-sprites.js 從 3D 模型算出來）
//
// 做法：
// 1. 角色檔案寫 sprite: { url: 'sprites/yuan' } → 載入 sprites/yuan.json（每一格的姿勢）＋ sprites/yuan.webp（所有格子排成一張大圖）
// 2. 每一幀拿主角現在的姿勢（player.pose 的 10 個角度）跟每一格比，挑「最像」的那一格來畫
//    → 比法：每個角度轉成 (cos, sin) 再算距離（劍的角度、身體權重比較重）；換格要「明顯比較像」才換，減少閃動
// 3. 圖片是面向右算的、髖部在格子裡的固定位置 → 貼到遊戲裡髖部的位置，面向左就左右翻轉
// 4. 介面跟 js/model3d.js 的 M3D 一樣（ready／draw／blit／tint／snapshot／release），js/player.js 兩種都能用
// 圖片還沒載入好、或角色沒有 sprite 設定 → 照舊畫 2D 的人
// 判定完全不看圖片，只是換外觀
// =====================================================================
(() => {
const W = [1.0, 1.0, 1.0, .45, .45, .7, .6, .7, .6, 1.4];      // 比姿勢時每個角度的權重（t aU aL bU bL lT lS rT rS sw）
const sets = {};                                               // 角色 id → { meta, img, emb, cur }
const live3d = /[?&]live3d\b/.test(location.search);
const BONE_2D = Object.assign({}, BONE);                       // 原本 2D 骨架的長度

function load(id, url) {
  const S = sets[id] = { ready: false, cur: 0 };
  fetch(url + '.json').then(r => r.json()).then(meta => {
    S.meta = meta;
    S.emb = meta.poses.map(a => a.map((v, i) => [Math.cos(v) * W[i], Math.sin(v) * W[i]]));
    const img = new Image();
    img.onload = () => { S.img = img; S.ready = true; if (charId === id) applyBones(id); };
    img.src = url + '.webp';
  }).catch(e => console.warn(`角色「${id}」的精靈圖載入失敗，改用 2D`, e));
}
function applyBones(id) {                                      // 2D 骨架的長度跟模型一樣，殘影、劍光才會對得上
  const S = sets[id];
  Object.assign(BONE, BONE_2D); if (S && S.ready && S.meta.bone) Object.assign(BONE, S.meta.bone);
}
function dist(S, k, P) {
  const e = S.emb[k], K = S.meta.keys; let d = 0;
  for (let i = 0; i < K.length; i++) { const v = P[K[i]]; const dx = Math.cos(v) * W[i] - e[i][0], dy = Math.sin(v) * W[i] - e[i][1]; d += dx * dx + dy * dy; }
  return d;
}
let last = null;
function draw(J) {
  const S = sets[charId]; if (!S || !S.ready) return false;
  const P = player.pose; let best = 0, bd = Infinity;
  for (let k = 0; k < S.emb.length; k++) { const d = dist(S, k, P); if (d < bd) { bd = d; best = k; } }
  if (best !== S.cur && dist(S, S.cur, P) < bd * 1.15 + .002) best = S.cur;   // 差不多像就不換格（減少閃動）
  S.cur = best;
  const m = S.meta, [hx, hy] = J.hip;
  last = { S, k: best, face: player.face, hx, hy, x: hx - m.box.left, y: hy - m.box.up, w: m.box.left + m.box.right, h: m.box.up + m.box.down };
  return true;
}
function cell(L) { const m = L.S.meta; return [(L.k % m.cols) * m.cw, Math.floor(L.k / m.cols) * m.ch, m.cw, m.ch]; }
function put(src, sx, sy, sw, sh, L, dx = 0) {                // 貼到遊戲畫布：面向左就以髖部為中心左右翻轉
  g.save(); g.translate(L.hx + dx, 0); g.scale(L.face, 1);
  g.drawImage(src, sx, sy, sw, sh, -L.S.meta.box.left, L.y, L.w, L.h); g.restore();
}
function cellCv(L) {                                          // 每一格第一次用到時切成一張小畫布（之後直接貼小畫布，不用每次從大圖裡找）
  const S = L.S; S.cells = S.cells || [];
  let c = S.cells[L.k];
  if (!c) { const [sx, sy, sw, sh] = cell(L); c = S.cells[L.k] = document.createElement('canvas'); c.width = sw; c.height = sh; c.getContext('2d').drawImage(S.img, sx, sy, sw, sh, 0, 0, sw, sh); }
  return c;
}
function blit(alpha) {
  if (!last) return;
  const c = cellCv(last), a = g.globalAlpha; g.globalAlpha = a * alpha; put(c, 0, 0, c.width, c.height, last); g.globalAlpha = a;
}
const tintCv = document.createElement('canvas'), tintG = tintCv.getContext('2d');
function colored(rgb, c = tintCv, cg = tintG) {                // 把這一格染成單色（衝擊幀、殘影用）
  const [sx, sy, sw, sh] = cell(last);
  if (c.width !== sw || c.height !== sh) { c.width = sw; c.height = sh; }
  cg.globalCompositeOperation = 'copy'; cg.drawImage(cellCv(last), 0, 0);
  cg.globalCompositeOperation = 'source-atop'; cg.fillStyle = `rgb(${rgb})`; cg.fillRect(0, 0, sw, sh);
  return c;
}
function tint(rgb, alpha, dx = 0) {
  if (!last) return;
  const c = colored(rgb), a = g.globalAlpha; g.globalAlpha = alpha; put(c, 0, 0, c.width, c.height, last, dx); g.globalAlpha = a;
}
// 殘影：同一格、同一個顏色的染色圖只做一次，之後重複用（以前每個殘影都重新開畫布染色：
// 玄燕的燕返三斬一秒會產生上百個殘影 → 每幀好幾次「畫到小畫布再貼回來」，手機顯示卡要一直切換畫布，會頓）
function snapshot(rgb) {
  if (!last) return null;
  const S = last.S, key = last.k + '|' + rgb;
  S.tinted = S.tinted || new Map();
  let c = S.tinted.get(key);
  if (!c) {
    if (S.tinted.size > 300) S.tinted.clear();                 // 保險：太多就清掉重來
    c = document.createElement('canvas'); colored(rgb, c, c.getContext('2d')); S.tinted.set(key, c);
  }
  const L = Object.assign({}, last);
  return { cv: c, x: last.x, y: last.y, w: last.w, h: last.h, L };
}
function release() {}                                          // 染色圖是共用的，不用還

window.SPR = {
  ready: () => !!(sets[charId] && sets[charId].ready),
  draw, blit, tint, snapshot, release,
  drawSnap(sn, alpha) { const a = g.globalAlpha; g.globalAlpha = a * alpha; put(sn.cv, 0, 0, sn.cv.width, sn.cv.height, sn.L); g.globalAlpha = a; },
  onCharChange: id => applyBones(id)
};
if (!live3d) for (const id in CHARACTERS) { const s = CHARACTERS[id].sprite; if (s) load(id, s.url); }
})();
