// =====================================================================
// 角色外觀：把骨架畫成「人」（取代火柴人的線條）
//
// 骨架（player.js 的 skeleton()）每一幀會算出關節位置：
//   hip 髖部、neck 脖子、head 頭、sh 肩膀、aE/aH 前手的手肘/手、bE/bH 後手、lK/lF 前腳的膝蓋/腳、rK/rF 後腳
// 這裡只負責「在關節之間畫上身體的形狀」，所以所有動畫、普攻連段都不用改
//
// 畫的順序（後面的先畫）：馬尾 → 後手 → 後腳 → 衣襬 → 身體 → 前腳 → 頭 → 前手 → 武器 → 握武器的手
// 每個角色的配色寫在角色檔案的 look（沒寫的部分用下面的預設）
// =====================================================================
const LOOK_DEFAULT = {
  skin: '#f1d2bd', hair: '#2b2233', hairStyle: 'short',   // hairStyle：'pony' 馬尾、'short' 短髮
  coat: '#3a3f58', coat2: '#6a7194', trim: '#e6e9f2',     // 外套、外套亮面、滾邊
  pants: '#23252e', boots: '#15161c', belt: '#6b4a2e', tie: '#d9dde8',
  eye: '#1a1420', tails: 12, quiver: false, mask: null    // tails：衣襬長度；quiver：背上有沒有箭筒；mask：蒙面布的顏色（刺客）
};

// ---- 小工具 ----
const v2 = { sub: (a, b) => [a[0] - b[0], a[1] - b[1]], add: (a, b) => [a[0] + b[0], a[1] + b[1]], mul: (a, k) => [a[0] * k, a[1] * k],
  norm: a => { const L = Math.hypot(a[0], a[1]) || 1; return [a[0] / L, a[1] / L]; }, lerp: (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k] };
function mixHex(c1, c2, k) {                               // 兩個顏色混合（後面的手腳用：混一點深藍色，看起來比較暗、在後面）
  const p = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), a = p(c1), b = p(c2);
  return `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * k)).join(',')})`;
}
// 一節四肢：兩端是圓的、從 w1 漸漸變細到 w2 的膠囊形
function limb(a, b, w1, w2, c) {
  const d = v2.norm(v2.sub(b, a)), n = [-d[1], d[0]], th = Math.atan2(n[1], n[0]);
  g.fillStyle = c; g.beginPath();
  g.moveTo(a[0] + n[0] * w1 / 2, a[1] + n[1] * w1 / 2); g.lineTo(b[0] + n[0] * w2 / 2, b[1] + n[1] * w2 / 2);
  g.arc(b[0], b[1], w2 / 2, th, th + PI, true);
  g.lineTo(a[0] - n[0] * w1 / 2, a[1] - n[1] * w1 / 2);
  g.arc(a[0], a[1], w1 / 2, th + PI, th, true);
  g.closePath(); g.fill();
}
function dot(p, r, c) { g.fillStyle = c; g.beginPath(); g.arc(p[0], p[1], r, 0, TAU); g.fill(); }

// ---- 畫一個人 ----
// mono：給一個顏色就整個人畫成那個顏色（殘影、錯位用）；不給就是正常配色
function drawBody(J, mono) {
  const p = player, f = p.face, L = Object.assign({}, LOOK_DEFAULT, TH().look);
  const C = k => mono || L[k];                                   // 前面的部位
  const B = k => mono || mixHex(L[k], '#0a0c18', .4);            // 後面的部位（比較暗）
  const up = v2.norm(v2.sub(J.neck, J.hip));                      // 身體往上的方向
  const fw = [-up[1] * f, up[0] * f];                             // 身體往前（臉朝的方向），跟 up 垂直
  const at = (o, a, b) => [o[0] + fw[0] * a + up[0] * b, o[1] + fw[1] * a + up[1] * b];   // 以 o 為原點：往前 a、往上 b
  const speed = clamp(Math.abs(p.vx) / 300 + Math.abs(p.vy) / 900, 0, 1.4), sway = Math.sin(timer * 9) * (1 + speed);
  g.lineCap = 'round'; g.lineJoin = 'round';

  // 1. 馬尾：從後腦往後飄，跑越快飄越高
  if (L.hairStyle === 'pony') {
    const k = Math.min(1, speed), base = at(J.head, -5, 2.5), ctrl = at(J.head, -9 - k * 6, -1 + k * 4), tip = at(J.head, -8 - k * 13, -17 + k * 15 + sway);   // 站著時往下垂、跑越快越往後飄
    g.fillStyle = C('hair');
    for (let i = 0; i <= 10; i++) { const t = i / 10, q = v2.lerp(v2.lerp(base, ctrl, t), v2.lerp(ctrl, tip, t), t); g.beginPath(); g.arc(q[0], q[1], 3.3 * (1 - t) + .9, 0, TAU); g.fill(); }
    if (!mono) dot(base, 1.8, L.tie);                             // 髮圈
  }
  // 2. 箭筒（背在背上）
  if (L.quiver) {
    const top = at(J.sh, -5.5, 4), bot = at(J.hip, -6.5, 1);
    if (!mono) { g.strokeStyle = '#e8fff6'; g.lineWidth = 1.2; for (const k of [-1.5, 0, 1.5]) { const s = v2.add(top, v2.mul(fw, k)); const e = v2.add(s, v2.mul(v2.norm(v2.sub(top, bot)), 6)); g.beginPath(); g.moveTo(s[0], s[1]); g.lineTo(e[0], e[1]); g.stroke(); } }
    limb(top, bot, 5, 4.2, C('belt'));
  }
  // 3. 後手（袖子＋手）
  limb(J.sh, J.bE, 5.2, 4.6, B('coat')); limb(J.bE, J.bH, 4.6, 3.8, B('coat')); dot(J.bH, 2.2, B('skin'));
  // 4. 後腳（褲子＋靴子）
  leg(J.hip, J.rK, J.rF, B, f);
  // 5. 衣襬：從腰往下、往後飄
  if (L.tails > 0) {
    const w0 = at(J.hip, 3.6, 2), w1 = at(J.hip, -4.4, 2);
    const tip = at(J.hip, -4 - 5 * speed - sway * .6, -L.tails + speed * 4);
    g.fillStyle = B('coat'); g.beginPath(); g.moveTo(w0[0], w0[1]);
    g.quadraticCurveTo(...at(J.hip, 1, -L.tails * .7), tip[0], tip[1]); g.lineTo(w1[0], w1[1]); g.closePath(); g.fill();
  }
  // 6. 身體（外套）：腰窄、胸寬，肩膀圓
  const cb = v2.sub(J.neck, v2.mul(up, 2.5));                   // 胸口
  g.fillStyle = C('coat'); g.beginPath();
  g.moveTo(...at(J.hip, -4.3, -1)); g.lineTo(...at(J.hip, 4.1, -1));
  g.quadraticCurveTo(...at(J.hip, 5.6, 9), ...at(cb, 4.8, 0));
  g.quadraticCurveTo(...at(J.neck, 1, 3), ...at(cb, -5.2, 0));
  g.closePath(); g.fill();
  if (!mono) {
    g.strokeStyle = L.coat2; g.lineWidth = 2; g.beginPath(); g.moveTo(...at(cb, 3.6, -1)); g.lineTo(...at(J.hip, 3.2, 1)); g.stroke();   // 外套前襟的亮面
    g.strokeStyle = L.trim; g.lineWidth = 1.2; g.beginPath(); g.moveTo(...at(J.neck, -2.5, -1)); g.lineTo(...at(cb, 3, -3)); g.lineTo(...at(J.neck, 2.5, -.5)); g.stroke();   // 領口
    g.strokeStyle = L.belt; g.lineWidth = 2.4; g.beginPath(); g.moveTo(...at(J.hip, -4.4, 2.5)); g.lineTo(...at(J.hip, 4.3, 2.5)); g.stroke();   // 腰帶
  }
  // 7. 前腳
  leg(J.hip, J.lK, J.lF, C, f);
  // 8. 頭：後腦的頭髮 → 臉 → 瀏海 → 眼睛
  const hr = BONE.hr;
  dot(at(J.head, -1, .6), hr + .6, C('hair'));
  dot(at(J.head, 1.3, -.5), hr - .7, C('skin'));
  const au = Math.atan2(up[1], up[0]);
  g.fillStyle = C('hair'); g.beginPath(); g.arc(J.head[0], J.head[1], hr + .5, au - 1.45, au + 1.45); g.closePath(); g.fill();   // 頭頂的頭髮
  g.beginPath(); g.moveTo(...at(J.head, 1, hr)); g.lineTo(...at(J.head, hr + 1.2, -.5)); g.lineTo(...at(J.head, 3, 2)); g.closePath(); g.fill();   // 瀏海往前翹
  if (L.hairStyle === 'short') {                                  // 短髮：後腦幾撮翹起來的頭髮
    for (const [a, b, c2] of [[-4, 5, -10], [-6, 1, -11.5], [-5, -3, -9]]) { g.beginPath(); g.moveTo(...at(J.head, a + 3, b + 1)); g.lineTo(...at(J.head, c2, b - 1 + sway * .3)); g.lineTo(...at(J.head, a + 3, b - 3)); g.closePath(); g.fill(); }
  }
  if (!mono) {
    const e = at(J.head, 3.4, -.8);
    g.fillStyle = L.eye; g.beginPath(); g.ellipse(e[0], e[1], 1, 1.6, Math.atan2(fw[1], fw[0]), 0, TAU); g.fill();
    dot(at(J.head, 3.8, -.2), .45, '#fff');                      // 眼睛的反光
    if (L.mask) {                                                 // 蒙面：遮住下半張臉的布（刺客）
      g.fillStyle = L.mask; g.beginPath();
      g.moveTo(...at(J.head, -2.5, -2.2)); g.lineTo(...at(J.head, hr + .9, -2.5)); g.lineTo(...at(J.head, hr - .6, -hr + .8)); g.lineTo(...at(J.head, -1.5, -hr)); g.closePath(); g.fill();   // 在眼睛下面
      g.strokeStyle = L.tie; g.lineWidth = .7; g.beginPath(); g.moveTo(...at(J.head, -2.2, -2.3)); g.lineTo(...at(J.head, hr + .6, -2.6)); g.stroke();
    }
  }
  // 9. 前手、武器、握著武器的手
  limb(J.sh, J.aE, 5.4, 4.8, C('coat')); limb(J.aE, J.aH, 4.8, 4, C('coat'));
  if (!mono) { const cuff = v2.lerp(J.aE, J.aH, .78); limb(cuff, v2.lerp(J.aE, J.aH, .86), 4.6, 4.4, L.trim); }   // 袖口
  if (TH().drawWeapon) TH().drawWeapon(J, mono || '#f4f7ff'); else drawSword(J, mono);
  dot(J.aH, 2.4, C('skin'));
}
function leg(hip, knee, foot, C, f) {
  limb(hip, knee, 7, 6, C('pants'));
  limb(knee, foot, 6, 5, C('pants'));
  limb(v2.lerp(knee, foot, .4), foot, 6, 5.6, C('boots'));        // 靴子
  limb(foot, [foot[0] + f * 4.6, foot[1] + .6], 4.6, 3.6, C('boots'));   // 腳掌朝前
}
function drawSword(J, mono) {
  const [hx, hy] = J.aH, [tx, ty] = J.tip, d = v2.norm([tx - hx, ty - hy]), n = [-d[1], d[0]];
  const pommel = [hx - d[0] * 6, hy - d[1] * 6], base = [hx + d[0] * 3, hy + d[1] * 3];
  limb(pommel, base, 2.6, 2.6, mono || '#2a2233');                // 劍柄
  g.fillStyle = mono || TH().blade; g.beginPath();                // 劍身：從護手到劍尖漸漸變細
  g.moveTo(base[0] + n[0] * 2.2, base[1] + n[1] * 2.2); g.lineTo(tx, ty); g.lineTo(base[0] - n[0] * 2.2, base[1] - n[1] * 2.2); g.closePath(); g.fill();
  if (!mono) { g.strokeStyle = `rgba(${TH().main},.7)`; g.lineWidth = .8; g.beginPath(); g.moveTo(base[0], base[1]); g.lineTo(tx - d[0] * 4, ty - d[1] * 4); g.stroke(); }   // 劍身中間的血槽
  limb([base[0] + n[0] * 5, base[1] + n[1] * 5], [base[0] - n[0] * 5, base[1] - n[1] * 5], 2.6, 2.6, mono || '#e8c46a');   // 護手（金色）
}

// ---- 殘影用的剪影：每個殘影只在出現時畫一次（存成小圖），之後每幀直接貼 ----
// 以前每一幀把每個殘影重畫一遍（畫到另一張畫布再貼回來）；玄燕燕返三斬時同時有十幾個殘影 → 一幀切換十幾次畫布，手機會頓
const silPool = [];
function silSnap(J, rgb) {
  const T = g.getTransform(), k = Math.hypot(T.a, T.b) || 1, pad = 30;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const q in J) { x0 = Math.min(x0, J[q][0]); y0 = Math.min(y0, J[q][1]); x1 = Math.max(x1, J[q][0]); y1 = Math.max(y1, J[q][1]); }
  x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
  const cw = Math.ceil((x1 - x0) * k), ch = Math.ceil((y1 - y0) * k);
  if (cw <= 0 || ch <= 0 || cw > 2000 || ch > 2000) return null;
  const c = silPool.pop() || document.createElement('canvas');
  if (c.width < cw || c.height < ch) { c.width = Math.max(c.width, cw); c.height = Math.max(c.height, ch); }   // 只會變大
  const G = c.getContext('2d'); G.setTransform(1, 0, 0, 1, 0, 0); G.clearRect(0, 0, cw, ch); G.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);
  const main = g; g = G; try { drawBody(J, `rgb(${rgb})`); } finally { g = main; }
  return { cv: c, cw, ch, x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
function silDraw(s, alpha) { const a = g.globalAlpha; g.globalAlpha = a * alpha; g.drawImage(s.cv, 0, 0, s.cw, s.ch, s.x, s.y, s.w, s.h); g.globalAlpha = a; }
function silRelease(s) { if (s && silPool.length < 40) silPool.push(s.cv); }

// ---- 單色剪影（殘影、衝擊幀錯位、閃避無敵幀用）----
// 直接用半透明顏色畫，手腳重疊的地方會變深；所以先畫在另一張畫布上（不透明），再整張半透明貼回來
const silCv = document.createElement('canvas'), silG = silCv.getContext('2d');
function silhouette(J, rgb, alpha) {
  const main = g, T = main.getTransform();
  if (silCv.width < main.canvas.width || silCv.height < main.canvas.height) { silCv.width = Math.max(silCv.width, main.canvas.width); silCv.height = Math.max(silCv.height, main.canvas.height); }   // 只會變大（主畫面、離屏畫布大小不同，不要每幀重開）
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;                  // 只清、只貼人周圍那一塊（比較省效能）
  for (const k in J) { const q = T.transformPoint(new DOMPoint(J[k][0], J[k][1])); x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }
  const pad = 30 * T.a, bx = Math.max(0, Math.floor(x0 - pad)), by = Math.max(0, Math.floor(y0 - pad));
  const bw = Math.min(main.canvas.width, Math.ceil(x1 + pad)) - bx, bh = Math.min(main.canvas.height, Math.ceil(y1 + pad)) - by;
  if (bw <= 0 || bh <= 0) return;
  silG.setTransform(1, 0, 0, 1, 0, 0); silG.clearRect(bx, by, bw, bh); silG.setTransform(T);
  g = silG; try { drawBody(J, `rgb(${rgb})`); } finally { g = main; }
  main.save(); main.setTransform(1, 0, 0, 1, 0, 0); main.globalAlpha = alpha;
  main.drawImage(silCv, bx, by, bw, bh, bx, by, bw, bh); main.restore();
}
