// =====================================================================
// 角色：紫鳶
// 粉紅色特效；技能「影印・瞬」：放印記 → 再按一次瞬移斬擊（存 2 層）
// 奧義「紫電解放」：技能補滿 3 層、傷害 ×1.5 十秒
// =====================================================================
// ---- 紫鳶的技能「影印・瞬」----
// 第一次按：在範圍內放下印記（消耗 1 層，最多存 2 層，每 5 秒回 1 層）
// 印記存在時技能圖示會亮起來，再按一次：極快地瞬移到印記，路徑上的敵人受到傷害
const SK = { cd: 5, cap: 2, range: 420, ahead: 300, markLife: 6, dashDmg: 3, markDmg: 1 };
POSES.casta = pose({ hx: 4, t: PI - .3, aU: 1.75, aL: 1.6, sw: 2.9, bU: -1.1, bL: -.8, lT: .7, lS: .3, rT: -.6, rS: -.4 });
ATKS.cast = { keys: [[.05, 'casta', 'out'], [.2, 'casta', 'io']], hits: [], cancel: .2, next: null };

function placeMark(mx, my) {
  const p = player, [cx, cy] = playerCenter();
  p.charges--;
  p.mark = { x: mx, y: my, life: SK.markLife, age: 0 };
  p.atk = null; startAtk('cast');
  if (Math.abs(mx - cx) > 4) p.face = mx > cx ? 1 : -1;   // 轉身面向印記
  // 一道粉紅色的光從手上射到印記
  const [hx, hy] = p.J ? p.J.aH : [cx, cy];
  bolt(hx, hy, mx, my, '244,114,182', 2.5, .22, 2);                // 一道粉紅色閃電射到印記
  inkSplash(mx, my, p.face, 10, false); pFlare(mx, my, 90, '244,114,182', .25); pSpark(mx, my, 12, '249,168,212', 500, PI);
  SFX.mark();
  const mb = { x: mx - 30, y: my - 30, w: 60, h: 60 };
  for (const t of allTargets()) if (overlap(mb, t)) hitTarget(t, SK.markDmg, mb);   // 印記放在敵人身上：小傷害
}
function startSkillDash() {
  const p = player, m = p.mark;
  const x1 = clamp(m.x - p.w / 2, 8, VW - 8 - p.w), y1 = Math.min(m.y - p.h * .55, GROUND - p.h);
  const dist = Math.hypot(x1 - p.x, y1 - p.y);
  p.sdash = { x0: p.x, y0: p.y, x1, y1, t: 0, dur: clamp(dist / 3200, .06, .14), hit: [] };
  p.face = x1 >= p.x ? 1 : -1;
  p.atk = null; p.dashT = 0; p.vx = p.vy = 0;   // 技能沒有無敵（要自己躲）
  p.mark = null; SFX.blink();
}
function updateSkillDash(dt) {
  const p = player, d = p.sdash;
  d.t += dt;
  const k = EASE.out(clamp(d.t / d.dur, 0, 1));
  p.x = d.x0 + (d.x1 - d.x0) * k; p.y = d.y0 + (d.y1 - d.y0) * k;
  // 路徑上碰到敵人（Boss 或分身）就造成傷害（每個目標只算一次）
  const box = { x: Math.min(d.x0, p.x) - 10, y: Math.min(d.y0, p.y) - 10, w: Math.abs(p.x - d.x0) + p.w + 20, h: Math.abs(p.y - d.y0) + p.h + 20 };
  for (const t of allTargets()) {
    if (d.hit.includes(t) || !overlap(box, t)) continue;
    d.hit.push(t);
    const hb = { x: clamp(p.x, t.x, t.x + t.w - 20), y: p.y, w: 20, h: p.h };
    hitTarget(t, SK.dashDmg, hb); hitFX(hb, true, t);
  }
  if (d.t >= d.dur) {
    // 一道沿著路徑的長斬擊線
    const cx0 = d.x0 + p.w / 2, cy0 = d.y0 + p.h / 2, cx1 = p.x + p.w / 2, cy1 = p.y + p.h / 2;
    parts.push({ cut: true, x: (cx0 + cx1) / 2, y: (cy0 + cy1) / 2, ang: Math.atan2(cy1 - cy0, cx1 - cx0), len: Math.hypot(cx1 - cx0, cy1 - cy0) + 80, life: .22, max: .22 });
    bolt(cx0, cy0, cx1, cy1, '244,114,182', 3.5, .3, 3); bolt(cx0, cy0, cx1, cy1, '252,215,235', 1.5, .2, 1);   // 路徑上留下粉紅色閃電
    pFlare(cx1, cy1, 110, '244,114,182', .25); pSpark(cx1, cy1, 18, '249,168,212', 700, PI);
    p.sdash = null; p.vy = p.ground ? 0 : -180; p.vx = p.face * 120; p.jumps = Math.max(p.jumps, 1);
  }
}
// ---- 紫鳶的奧義「紫電解放」：技能直接補到 3 層（不會超過 3），10 秒內傷害 ×1.5 ----
function yuanBurst() {
  const p = player;
  p.mp = 0; p.charges = 3; p.chargeT = 0; p.buffT = 10;
  hitstop = .35; shake = 12; SFX.burst2();
  cutText.innerHTML = '<small>奧 義</small>紫電解放'; cutText.classList.remove('green', 'orange', 'red', 'gold'); cutText.classList.add('pink');
  cutText.style.transition = 'none'; cutText.style.opacity = 1; cutText.style.transform = 'translateX(-50%) scale(1.15)';
  setTimeout(() => { cutText.style.transition = 'opacity .5s, transform .5s'; cutText.style.opacity = 0; cutText.style.transform = 'translateX(-50%) scale(1)'; }, 650);
  flashEl.style.background = '#f472b6'; flashEl.style.transition = 'none'; flashEl.style.opacity = .7;
  setTimeout(() => { flashEl.style.transition = 'opacity .5s'; flashEl.style.opacity = 0; setTimeout(() => { flashEl.style.background = '#fff'; flashEl.style.transition = ''; }, 520); }, 60);
  const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
  for (let i = 0; i < 3; i++) pRing(cx, cy, '249,168,212', i * .12);
  inkSplash(cx, cy, 1, 18, true); inkSplash(cx, cy, -1, 18, true);
  pFlare(cx, cy, 260, '244,114,182', .5);
  for (let i = 0; i < 6; i++) {                          // 天上劈下六道粉紅色的雷
    const x = cx + rand(-320, 320), gy = surfaceY(x);
    setTimeout(() => { if (state !== 'play') return; bolt(x + rand(-60, 60), -20, x, gy, '244,114,182', 4, .35, 3); pFlare(x, gy - 6, 120, '249,168,212', .3); pSpark(x, gy - 6, 14, '251,182,220', 700, .9, -PI / 2); shake = Math.max(shake, 6); tone(80, .25, 'sawtooth', .08, .5); }, 120 + i * 90);
  }
}
function updateYuan(dt) {
  const p = player;
  if (p.char !== 'yuan') return;
  if (p.charges < SK.cap) { p.chargeT += dt; if (p.chargeT >= SK.cd) { p.charges++; p.chargeT = 0; SFX.ready(); } } else p.chargeT = 0;
  if (p.mark) { p.mark.life -= dt; p.mark.age += dt; if (p.mark.life <= 0) p.mark = null; }
  p.buffT = Math.max(0, p.buffT - dt);
  if (p.buffT > 0 && Math.random() < dt * 5 && p.J) {   // 強化中：身邊偶爾劈出小電弧
    const [hx, hy] = p.J.hip, a = rand(0, TAU), r = rand(22, 40);
    bolt(hx + Math.cos(a) * 8, hy - 14 + Math.sin(a) * 8, hx + Math.cos(a) * r, hy - 14 + Math.sin(a) * r, '249,168,212', 1.4, .12, 0);
  }
  if (p.buffT > 0 && Math.random() < dt * 30)   // 強化中：身上冒粉紅色光點
    parts.push({ x: p.x + rand(0, p.w), y: p.y + rand(10, p.h), vx: rand(-20, 20), vy: rand(-110, -50), life: .5, max: .5, c: '249,168,212', r: rand(1.5, 3) });
}
function drawMark() {
  const p = player, m = p && p.mark; if (!m) return;
  const blink = m.life < 1.2 && Math.floor(m.life * 8) % 2 === 0, a = blink ? .35 : 1, s = Math.min(1, m.age / .12);
  // 主角到印記的虛線（提示可以瞬移過去）
  g.save(); g.setLineDash([6, 8]); g.lineDashOffset = -timer * 60; g.strokeStyle = `rgba(249,168,212,${.35 * a})`; g.lineWidth = 2;
  g.beginPath(); g.moveTo(p.x + p.w / 2, p.y + p.h / 2); g.lineTo(m.x, m.y); g.stroke(); g.restore();
  g.save(); g.translate(m.x, m.y); g.scale(s, s); g.globalAlpha = a;
  const gl = g.createRadialGradient(0, 0, 0, 0, 0, 46); gl.addColorStop(0, 'rgba(244,114,182,.55)'); gl.addColorStop(1, 'rgba(244,114,182,0)');
  g.fillStyle = gl; g.fillRect(-46, -46, 92, 92);
  g.strokeStyle = '#fbcfe8'; g.lineWidth = 2.5;
  g.rotate(timer * 2.2); g.beginPath(); g.arc(0, 0, 26, 0, 7); g.stroke();
  for (let i = 0; i < 4; i++) { g.rotate(PI / 2); g.fillStyle = '#fce7f3'; g.fillRect(-2, -33, 4, 9); }
  g.rotate(-timer * 4.4); g.fillStyle = '#ec4899'; g.beginPath(); g.moveTo(0, -15); g.lineTo(10, 0); g.lineTo(0, 15); g.lineTo(-10, 0); g.closePath(); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 3.5, 0, 7); g.fill();
  g.restore();
  for (let i = 0; i < 5; i++) {                          // 繞著印記轉的光點
    const an = timer * 3 + i * TAU / 5, rx = m.x + Math.cos(an) * 38 * s, ry = m.y + Math.sin(an) * 14 * s - 4;
    g.fillStyle = `rgba(253,224,240,${.8 * a})`; g.beginPath(); g.arc(rx, ry, 2.2, 0, 7); g.fill();
  }
}


CHARACTERS.yuan = {
  name: '紫鳶',
  fx: 'storm',                                                     // 特效風格（js/charfx.js）
  tag: '粉・印記瞬斬',
  desc: '猛男玩這個',
  main: '236,72,153', deep: '131,24,67',
  scarf: '#f472b6', blade: '#fff1f7',
  // 外觀（js/body.js，圖片版載入失敗時才用）：白金色盔甲、粉紅色頭髮，跟 3D 模型一樣
  sprite: { url: 'sprites/yuan' },                       // 預先算好的圖片（js/sprites.js；tools/bake-sprites.js 從下面的 3D 模型算出來）；網址加 ?live3d 改回即時 3D
  model: { url: 'models/yuan.json', yaw: 75, bladeColor: 0xfff1f7, edgeColor: 0xf9a8d4 },   // 3D 模型（js/model3d.js）；換成自己的 .vrm 只要改 url
  look: { hair: '#f5a3c0', hairStyle: 'pony', tie: '#fbbf24', coat: '#f1eff6', coat2: '#ec4899', trim: '#f2c14e', pants: '#1f2433', boots: '#f1eff6', belt: '#d4a73c', eye: '#10b981', tails: 14 },
  burstColor: '251,207,232', burstIn: ['244,114,182', '131,24,67'],
  mpRate: () => player.buffT > 0 ? 0 : .8,               // 奧義充能比較慢（×0.8）；紫電解放的 10 秒內不充能（不能一直連放）
  skill: {
    cap: SK.cap, cd: SK.cd, range: SK.range, ahead: SK.ahead,
    armed: () => !!player.mark,
    busy: () => !!player.sdash,
    cast: placeMark,
    recast: startSkillDash
  },
  init(p) { p.mark = null; p.sdash = null; },
  update: updateYuan,                                    // 每一格都會呼叫（回充技能、印記倒數）
  override(dt) { if (!player.sdash) return false; updateSkillDash(dt); return true; },   // 瞬移中由角色自己控制位置
  drawWorld: drawMark,                                   // 在場景裡畫額外的東西（印記）
  burst: yuanBurst
};

// ---- 特殊機制「迅雷」（2026-12-25 加；躲了就有效果、不用另外按鍵）----
// 擦彈 → 2 秒「迅雷」（黃光彈刀 → 3 秒）：這段時間用閃避穿過 Boss，閃電劈牠 3 點（每次閃避算一次）
(() => {
const C = CHARACTERS.yuan, up = C.update, dw = C.drawWorld, PINK = '244,114,182', LT = '251,207,232';
const RAIJIN = { t: 2, deflect: 3, dmg: 3 };
function charge(t) { const p = player; if (p.char !== 'yuan' || state !== 'play') return; p.raijin = Math.max(p.raijin || 0, t); tone(1100, .08, 'square', .04); pRing(p.x + p.w / 2, p.y + p.h / 2, PINK); }
C.onGraze = () => charge(RAIJIN.t);
C.onDeflect = () => charge(RAIJIN.deflect);
C.update = dt => {
  up && up(dt);
  const p = player; if (p.char !== 'yuan') return;
  if (p.raijin > 0) {
    p.raijin -= dt;
    if (p.dashT > 0 && !p.rjHit && boss && boss.st !== 'dead' && overlap(p, boss) && !(BD.immune && BD.immune(boss))) {   // 閃避穿過 Boss：劈下一道雷
      p.rjHit = true; const x = boss.x + boss.w / 2;
      hitTarget(boss, RAIJIN.dmg, { x: x - 30, y: boss.y, w: 60, h: boss.h }, true);
      bolt(x, -20, x, boss.y + boss.h, PINK, 5, .3, 3); pFlare(x, boss.y + boss.h / 2, 200, PINK, .3); shake = Math.max(shake, 8); SFX.slam();
    }
  }
  if (p.dashT <= 0) p.rjHit = false;
};
C.drawWorld = () => {
  dw && dw();
  const p = player; if (!(p.raijin > 0)) return;
  for (let i = 0; i < 3; i++) { const a = timer * 9 + i * TAU / 3; bolt(p.x + p.w / 2, p.y + p.h / 2, p.x + p.w / 2 + Math.cos(a) * 26, p.y + p.h / 2 + Math.sin(a) * 30, LT, 1.5, .05, 0); }
};
C.desc = '擦彈後 2 秒內，閃避穿過 Boss 會劈下閃電';
})();
