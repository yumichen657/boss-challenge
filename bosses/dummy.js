// =====================================================================
// 練習木樁（角色欣賞用）：不會攻擊、打不死（血見底就補滿），會顯示最近 5 秒打了多少傷害
// 只在「角色欣賞」（game.html?view）出現，不是正式關卡
// =====================================================================
(() => {
const W = 70, H = 150;
function create() {
  return { x: 1010, y: GROUND - H, w: W, h: H, vx: 0, vy: 0, face: -1, hp: 300, maxHp: 300, phase: 1,
    st: 'idle', t: 0, flash: 0, wob: 0, wobV: 0, log: [], prevHp: 300, refill: 0 };
}
function update(dt) {
  const b = boss; if (!b) return;
  b.t += dt; b.flash = Math.max(0, b.flash - dt);
  // 被打會晃：彈簧（往回拉＋阻尼）
  b.wobV += (-b.wob * 60 - b.wobV * 6) * dt; b.wob += b.wobV * dt;
  b.log = b.log.filter(([t]) => timer - t < 5);           // 只留最近 5 秒的傷害紀錄
  if (b.refill > 0) { b.refill -= dt; if (b.refill <= 0) { b.hp = b.prevHp = b.maxHp; } }
}
function onDamage(b) {
  b.wobV += (player && player.x < b.x ? 1 : -1) * 2.2;
  if (b.hp < b.prevHp) b.log.push([timer, b.prevHp - b.hp]);   // 這一下打了多少
  b.prevHp = b.hp;
}
function onLethal(b) {                                     // 打不死：1 秒後補滿
  b.hp = 0; b.prevHp = 0;
  if (b.refill <= 0) { b.refill = 1; texts.push({ x: b.x + W / 2, y: b.y - 20, t: 1.2, m: 1.2, s: '1 秒後補滿', col: '255,217,138' }); }
  return true;
}
function draw() {
  const b = boss, cx = b.x + W / 2, base = GROUND;
  g.save(); g.translate(cx, base); g.rotate(clamp(b.wob, -.5, .5) * .35);
  // 影子
  g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(0, 2, 46, 8, 0, 0, 7); g.fill();
  // 木頭柱子
  const wood = g.createLinearGradient(-16, 0, 16, 0); wood.addColorStop(0, '#6b4423'); wood.addColorStop(.5, '#a87447'); wood.addColorStop(1, '#5a381c');
  g.fillStyle = wood; g.fillRect(-12, -H + 30, 24, H - 30);
  // 稻草身體（綁兩圈繩子）
  const straw = g.createLinearGradient(-30, 0, 30, 0); straw.addColorStop(0, '#c9a24b'); straw.addColorStop(.5, '#ecd08a'); straw.addColorStop(1, '#b38a36');
  g.fillStyle = b.flash > 0 ? '#fff4d8' : straw;
  g.beginPath(); g.ellipse(0, -H + 70, 30, 42, 0, 0, 7); g.fill();
  g.strokeStyle = '#7a4b23'; g.lineWidth = 4;
  for (const y of [-H + 52, -H + 90]) { g.beginPath(); g.moveTo(-29, y); g.quadraticCurveTo(0, y + 6, 29, y); g.stroke(); }
  // 橫木（手）
  g.fillStyle = wood; g.fillRect(-52, -H + 50, 104, 12);
  // 頭：麻布袋＋畫上去的臉
  g.fillStyle = b.flash > 0 ? '#fff' : '#e9dcc0'; g.beginPath(); g.arc(0, -H + 16, 20, 0, 7); g.fill();
  g.strokeStyle = '#6b4a2a'; g.lineWidth = 2.5;
  g.beginPath(); g.moveTo(-9, -H + 10); g.lineTo(-3, -H + 16); g.moveTo(-3, -H + 10); g.lineTo(-9, -H + 16); g.stroke();   // ✕ 眼睛
  g.beginPath(); g.moveTo(3, -H + 10); g.lineTo(9, -H + 16); g.moveTo(9, -H + 10); g.lineTo(3, -H + 16); g.stroke();
  g.beginPath(); g.arc(0, -H + 24, 5, .2, PI - .2); g.stroke();
  // 靶心
  g.strokeStyle = '#c0392b'; g.lineWidth = 3; g.beginPath(); g.arc(0, -H + 72, 12, 0, 7); g.stroke();
  g.fillStyle = '#c0392b'; g.beginPath(); g.arc(0, -H + 72, 4, 0, 7); g.fill();
  g.restore();
}
BOSSES.dummy = {
  name: '練習木樁',
  create, update, updateHazards() {}, draw, drawHazards() {}, hzBox: () => null, onDamage, onLethal,
  status: b => { const s = b.log.reduce((a, [, d]) => a + d, 0); return s ? `最近 5 秒：${Math.round(s * 10) / 10} 傷害` : '打打看！（不會反擊）'; },
  hint: () => ''
};
})();
