// =====================================================================
// 角色：靈（符咒）—— 打完第 19 關加入的第 9 個角色
// 金色特效（雷）；武器是符紙：遠距離丟符，一張符打中 1
//
// 普攻四段：丟一張符（1）→ 一張（1）→ 兩張上下散開（1＋1）→ 蓄力丟出大張的雷符（3，穿透）
// 空中攻擊：往前下方丟兩張符
// 技能「結界」：長按拖動選位置，放開 → 在那裡張開一圈結界 3 秒（半徑 130），敵人在裡面每 0.4 秒受 1 點傷害（存 2 層，每 6 秒回 1 層）
// 特殊機制「符印」（躲了就有效果、不用另外按鍵）：
//   擦彈 → 你腳下留下一張發光的符印（最多 3 張，8 秒消失）；Boss 碰到符印 → 符印爆開 3 點並讓牠變慢 1 秒
//   黃光彈刀 → 場上所有符印不管多遠都立刻爆開（每張 3 點）
// 奧義「五雷正法」：天上連劈五道雷打在 Boss 身上（各 3）＋最後一道大雷（6）
// =====================================================================
(() => {
const MAIN = '250,204,21', LIGHT = '254,240,138', RED = '220,38,38', WHITE = '255,255,255';
const TAL = { spd: 1000, life: .55, dmg: 1 };
const KSK = { cd: 6, cap: 2, range: 560, ahead: 320, r: 130, t: 3, every: .4 };
const SEAL = { max: 3, life: 8, r: 70, dmg: 3, slow: 1, k: .6 };
const THUNDER = { n: 5, every: .22, dmg: 3, fin: 6 };

const TATKS = {
  n1: { keys: [[.06, 'sp1a', 'io'], [.12, 'sp1b', 'out'], [.28, 'sp1b', 'io']], hits: [], shots: [[.1, 'one']], cancel: .16, next: 'n2' },
  n2: { keys: [[.05, 'sp1a', 'io'], [.11, 'sp2b', 'out'], [.26, 'sp2b', 'io']], hits: [], shots: [[.09, 'one']], cancel: .15, next: 'n3' },
  n3: { keys: [[.06, 'sp1a', 'io'], [.12, 'sp1b', 'out'], [.34, 'sp1b', 'io']], hits: [], shots: [[.1, 'two']], cancel: .22, next: 'n4' },
  n4: { keys: [[.1, 'sp4a', 'io'], [.36, 'sp4a', 'lin'], [.42, 'sp4b', 'out'], [.66, 'sp4b', 'io']], hits: [], shots: [[.4, 'big']], charge: [.1, .36], cancel: .52, next: null, heavy: true },
  air: { keys: [[.05, 'spAirA', 'io'], [.11, 'spAirB', 'out'], [.26, 'spAirB', 'io']], hits: [], shots: [[.08, 'air']], cancel: .26, next: null },
  cast: { keys: [[.06, 'sp1a', 'out'], [.14, 'sp1b', 'out'], [.26, 'sp1b', 'io']], hits: [], cancel: .2, next: null }
};
function atkSfx() { noiseBurst(.05, .08, 5200); tone(980, .04, 'triangle', .03, 1.6); }

// ---- 符紙：手上一疊（黃紙紅字） ----
function talisman(x, y, ang, s, col) {
  g.save(); g.translate(x, y); g.rotate(ang);
  g.fillStyle = col || `rgb(${LIGHT})`; g.fillRect(-7 * s, -12 * s, 14 * s, 24 * s);
  if (!col) { g.strokeStyle = `rgb(${RED})`; g.lineWidth = 1.6 * s; g.beginPath(); g.moveTo(0, -9 * s); g.lineTo(0, 9 * s); g.moveTo(-4 * s, -4 * s); g.lineTo(4 * s, -4 * s); g.moveTo(-4 * s, 3 * s); g.lineTo(4 * s, 3 * s); g.stroke(); }
  g.restore();
}
function drawTal(J, col) {
  const normal = col === '#f4f7ff', [hx, hy] = J.aH, ang = Math.atan2(J.tip[1] - hy, J.tip[0] - hx) + PI / 2;
  talisman(hx, hy, ang, 1, normal ? null : col); talisman(hx + 3, hy - 2, ang + .25, 1, normal ? null : col);
}
function weaponGlow(J) { const [hx, hy] = J.aH; g.fillStyle = `rgba(${MAIN},.55)`; g.beginPath(); g.arc(hx, hy, 22, 0, TAU); g.fill(); }
function chargePt(J) { return J.aH; }

function aimAt() {                                             // 往前面的 Boss 瞄（在背後就往前丟）
  const p = player, [sx, sy] = p.J ? p.J.aH : [p.x + p.w / 2, p.y + 20], base = p.face > 0 ? 0 : PI;
  let a = base; const t = boss;
  if (t && t.st !== 'dead' && Math.sign(t.x + t.w / 2 - sx) === p.face) a = Math.atan2(t.y + t.h * .45 - sy, t.x + t.w / 2 - sx);
  return [sx, sy, base + clamp(wrapA(a - base), -1.1, 1.1)];
}
function throwTal(sx, sy, a, o) { player.tals.push(Object.assign({ x: sx, y: sy, vx: Math.cos(a) * TAL.spd, vy: Math.sin(a) * TAL.spd, ang: a, life: TAL.life, dmg: TAL.dmg, hit: [] }, o || {})); }
function shoot(kind) {
  const p = player, [sx, sy, a] = aimAt();
  if (kind === 'one') throwTal(sx, sy, a);
  else if (kind === 'two') { throwTal(sx, sy, a - .12); throwTal(sx, sy, a + .12); }
  else if (kind === 'air') { const d = a + .5 * p.face; throwTal(sx, sy, d - .1); throwTal(sx, sy, d + .1); }
  else if (kind === 'big') { throwTal(sx, sy, a, { dmg: 3, big: true, pierce: true, life: .7 }); p.vx = -p.face * 240; shake = Math.max(shake, 6); tone(180, .2, 'square', .08, .5); pFlare(sx, sy, 120, MAIN, .25); }
  pFlare(sx, sy, 40, MAIN, .1);
}
function updateTals(dt) {
  const p = player;
  for (const t of p.tals) {
    t.x += t.vx * dt; t.y += t.vy * dt; t.life -= dt;
    const hb = { x: t.x - (t.big ? 18 : 9), y: t.y - (t.big ? 18 : 9), w: t.big ? 36 : 18, h: t.big ? 36 : 18 };
    for (const e of allTargets()) {
      if (t.hit.includes(e) || !overlap(hb, e)) continue;
      t.hit.push(e); hitTarget(e, t.dmg, hb, false); hitFX(hb, t.big, e);
      if (!t.pierce) { t.dead = true; break; }
    }
    if (t.life <= 0 || t.y > GROUND || t.x < -40 || t.x > VW + 40) t.dead = true;
  }
  p.tals = p.tals.filter(t => !t.dead);
}

// ---- 符印 ----
function placeSeal(x) {
  const p = player; if (p.char !== 'ling' || state !== 'play') return;
  p.seals.push({ x: clamp(x, 20, VW - 20), life: SEAL.life });
  if (p.seals.length > SEAL.max) p.seals.shift();
  tone(1320, .08, 'triangle', .05); pRing(x, GROUND - 6, MAIN);
}
function popSeal(s) {
  const b = boss; s.dead = true;
  const box = { x: s.x - SEAL.r, y: GROUND - 160, w: SEAL.r * 2, h: 160 };
  if (b && b.st !== 'dead' && !(BD.immune && BD.immune(b))) { hitTarget(b, SEAL.dmg, box, true); window.enemySlowT = Math.max(window.enemySlowT, SEAL.slow); window.enemySlowK = SEAL.k; }
  bolt(s.x, 0, s.x, GROUND - 10, MAIN, 4, .25, 2); pFlare(s.x, GROUND - 40, 160, MAIN, .25); pRing(s.x, GROUND - 10, LIGHT);
  shake = Math.max(shake, 6); SFX.slam();
}
function updateSeals(dt) {
  const p = player, b = boss;
  for (const s of p.seals) {
    s.life -= dt; if (s.life <= 0) { s.dead = true; continue; }
    if (b && b.st !== 'dead' && s.x > b.x - SEAL.r * .5 && s.x < b.x + b.w + SEAL.r * .5 && b.y + b.h > GROUND - 120) popSeal(s);   // Boss 踩到（或身體壓在上面）
  }
  p.seals = p.seals.filter(s => !s.dead);
}

// ---- 技能「結界」----
function skillCast(mx) {
  const p = player; p.charges--; p.atk = null;
  p.wards.push({ x: clamp(mx, 40, VW - 40), t: KSK.t, tick: 0 });
  tone(660, .15, 'sine', .06, 1.5); pRing(mx, GROUND - 60, MAIN); pRing(mx, GROUND - 60, LIGHT, .08);
}
function updateWards(dt) {
  const p = player, b = boss;
  for (const w of p.wards) {
    w.t -= dt; w.tick -= dt;
    if (w.tick <= 0) { w.tick = KSK.every; const box = { x: w.x - KSK.r, y: GROUND - KSK.r * 2, w: KSK.r * 2, h: KSK.r * 2 }; for (const e of allTargets()) if (overlap(box, e)) { hitTarget(e, 1, box, true); } }
    if (w.t <= 0) w.dead = true;
  }
  p.wards = p.wards.filter(w => !w.dead);
}

// ---- 奧義「五雷正法」----
function lingBurst() {
  const p = player;
  p.mp = 0; p.atk = null;
  hitstop = .22; shake = 12; SFX.burst2();
  cutText.innerHTML = '<small>奧 義</small>五雷正法'; cutText.classList.remove('pink', 'green', 'red', 'blue', 'orange'); cutText.classList.add('gold');
  cutText.style.transition = 'none'; cutText.style.opacity = 1; cutText.style.transform = 'translateX(-50%) scale(1.15)';
  setTimeout(() => { cutText.style.transition = 'opacity .5s, transform .5s'; cutText.style.opacity = 0; cutText.style.transform = 'translateX(-50%) scale(1)'; }, 650);
  flashEl.style.background = '#fde047'; flashEl.style.transition = 'none'; flashEl.style.opacity = .5;
  setTimeout(() => { flashEl.style.transition = 'opacity .5s'; flashEl.style.opacity = 0; setTimeout(() => { flashEl.style.background = '#fff'; flashEl.style.transition = ''; }, 520); }, 60);
  p.thunder = { t: 0, n: 0 };
}
function updateThunder(dt) {
  const p = player, T = p.thunder, b = boss;
  T.t += dt;
  const ok = b && b.st !== 'dead' && !(BD.immune && BD.immune(b));
  while (T.n < THUNDER.n + 1 && T.t >= .15 + T.n * THUNDER.every + (T.n === THUNDER.n ? .2 : 0)) {
    const fin = T.n === THUNDER.n, x = b.x + b.w / 2 + (fin ? 0 : rand(-30, 30)), y = b.y + b.h / 2;
    if (ok) hitTarget(b, fin ? THUNDER.fin : THUNDER.dmg, { x: x - 30, y: y - 30, w: 60, h: 60 }, true);
    bolt(x, -20, x, b.y + b.h, fin ? WHITE : MAIN, fin ? 8 : 4, .3, 3); pFlare(x, y, fin ? 300 : 150, MAIN, .3);
    shake = Math.max(shake, fin ? 16 : 8); fin ? SFX.heavy() : SFX.slam();
    T.n++;
  }
  if (T.n > THUNDER.n) p.thunder = null;
}

function updateLing(dt) {
  const p = player;
  if (p.char !== 'ling') return;
  if (p.charges < KSK.cap) { p.chargeT += dt; if (p.chargeT >= KSK.cd) { p.charges++; p.chargeT = 0; SFX.ready(); } } else p.chargeT = 0;
  updateTals(dt); updateSeals(dt); updateWards(dt);
  if (p.thunder) updateThunder(dt);
}
function drawWorld() {
  const p = player;
  for (const w of p.wards) {                                  // 結界：金色的圓＋轉動的符文
    const a = Math.min(1, w.t / .3, (KSK.t - w.t) / .15);
    g.strokeStyle = `rgba(${MAIN},${.7 * a})`; g.lineWidth = 3; g.beginPath(); g.arc(w.x, GROUND - KSK.r, KSK.r, 0, TAU); g.stroke();
    g.fillStyle = `rgba(${MAIN},${.08 * a})`; g.fill();
    for (let i = 0; i < 6; i++) { const ang = timer * 1.5 + i * TAU / 6; talisman(w.x + Math.cos(ang) * KSK.r, GROUND - KSK.r + Math.sin(ang) * KSK.r, ang, .8); }
  }
  for (const s of p.seals) {                                  // 符印：地上發光的圓形符文
    const a = Math.min(1, s.life / .6);
    g.strokeStyle = `rgba(${MAIN},${.8 * a})`; g.lineWidth = 2.5; g.beginPath(); g.ellipse(s.x, GROUND - 3, SEAL.r * .7, 10, 0, 0, TAU); g.stroke();
    g.strokeStyle = `rgba(${RED},${.7 * a})`; g.lineWidth = 2; g.beginPath(); g.moveTo(s.x - 20, GROUND - 3); g.lineTo(s.x + 20, GROUND - 3); g.moveTo(s.x, GROUND - 10); g.lineTo(s.x, GROUND + 4); g.stroke();
    talisman(s.x, GROUND - 20 + Math.sin(timer * 4 + s.x) * 3, 0, .9);
  }
  for (const t of p.tals) { talisman(t.x, t.y, t.ang + PI / 2 + timer * 10, t.big ? 1.8 : 1); if (t.big) glowDot(t.x, t.y, 40, [[0, MAIN, .5], [1, MAIN, 0]]); }
}

CHARACTERS.ling = {
  name: '靈',
  fx: 'storm',
  tag: '金・符咒符印',
  desc: '擦彈在腳下留符印，Boss 踩到就爆；彈刀讓所有符印一起爆',
  main: MAIN, deep: '133,77,14',
  scarf: '#dc2626', blade: '#fef08a',
  look: { hair: '#1a1410', hairStyle: 'pony', tie: '#dc2626', coat: '#f5f0e6', coat2: '#dc2626', trim: '#facc15', pants: '#7f1d1d', boots: '#1c1917', belt: '#b45309', eye: '#ca8a04', tails: 12 },
  speed: 1.04, swLen: 30,
  atks: TATKS, atkSfx, shoot, drawWeapon: drawTal, weaponGlow, chargePt,
  burstColor: LIGHT, burstIn: [MAIN, '133,77,14'],
  onGraze() { placeSeal(player.x + player.w / 2); },
  onDeflect() { for (const s of player.seals.slice()) popSeal(s); player.seals = []; },
  skill: {
    cap: KSK.cap, cd: KSK.cd, range: KSK.range, ahead: KSK.ahead,
    icon: '<rect x="8" y="3" width="8" height="18" rx="1"/><path d="M12 6v12M10 10h4M10 14h4"/>',
    busy: () => false,
    cast: skillCast
  },
  init(p) { p.tals = []; p.seals = []; p.wards = []; p.thunder = null; },
  update: updateLing,
  override() { return false; },
  drawWorld,
  burst: lingBurst
};
})();
