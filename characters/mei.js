// =====================================================================
// 角色：冥（大鐮刀）—— 打完第 25 關加入的第 11 個角色
// 紫黑色特效（影）；武器是一把比人還高的大鐮刀：揮得慢一點，但範圍很大
//
// 普攻四段：橫掃（1）→ 回掃（1，前後都打得到）→ 上挑（2）→ 迴旋大斬（3，身體轉一圈、前後 150）
// 空中攻擊：鐮刀往下劈
// 技能「冥鐮投」：長按拖動選位置，放開 → 鐮刀旋轉著飛過去再飛回來（去、回各打 2；存 2 層，每 6 秒回 1 層）
// 特殊機制「魂火」（躲了就有效果、不用另外按鍵）：擦彈 → 一團魂火飛到 Boss 身上繞著牠轉（最多 5 團，各燒 8 秒）；黃光彈刀 → 3 團
//   每團魂火每 1.2 秒燒 Boss 1 點 —— 躲得越漂亮，Boss 身上燒得越多
// 奧義「黃泉送」：背後浮出一把巨大的鐮刀，橫掃整個畫面三次（5＋5＋8）
// =====================================================================
(() => {
const MAIN = '168,85,247', LIGHT = '233,213,255', DARK = '59,7,100', SOUL = '120,255,220';
const MSK = { cd: 6, cap: 2, range: 520, ahead: 300, sp: 1100, dmg: 2 };
const FIRE = { max: 5, life: 8, every: 1.2, dmg: 1 };
const REAP = [[.25, 5], [.6, 5], [1.0, 8]];

const MATKS = {
  n1: { keys: [[.1, 'sp3a', 'io'], [.2, 'sp3b', 'out'], [.36, 'sp3b', 'io']], hits: [[.11, .2, 1, 130, -64, 110]], lunge: [.11, .18, 180], cancel: .24, next: 'n2' },
  n2: { keys: [[.08, 'sp3b', 'io'], [.18, 'sp3a', 'out'], [.34, 'sp3a', 'io']], hits: [[.09, .18, 1, 120, -64, 110]], shots: [[.12, 'back']], cancel: .24, next: 'n3' },
  n3: { keys: [[.08, 'sp4a', 'io'], [.18, 'spAirA', 'out'], [.36, 'spAirA', 'io']], hits: [[.1, .2, 2, 120, -150, 160]], cancel: .26, next: 'n4' },
  n4: { keys: [[.1, 'sp3a', 'io'], [.22, 'sp3b', 'out'], [.34, 'sp3a', 'out'], [.6, 'sp3b', 'io']], hits: [], shots: [[.2, 'spin']], cancel: .48, next: null, heavy: true },
  air: { keys: [[.06, 'spAirA', 'io'], [.14, 'spAirB', 'out'], [.32, 'spAirB', 'io']], hits: [[.08, .28, 2, 120, -10, 120]], cancel: .32, next: null },
  cast: { keys: [[.06, 'sp3a', 'out'], [.16, 'sp3b', 'out'], [.28, 'sp3b', 'io']], hits: [], cancel: .2, next: null }
};
function atkSfx(id) { noiseBurst(.1, .14, 1400); tone(id === 'n4' ? 110 : 200, .1, 'sawtooth', .04, .5); }

// ---- 大鐮刀：長柄＋彎彎的大刀刃 ----
function scytheShape(x, y, ang, s, col, normal) {
  g.save(); g.translate(x, y); g.rotate(ang); g.scale(s, s);
  g.strokeStyle = normal ? '#2a1a34' : col; g.lineWidth = 3.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(-34, 0); g.lineTo(60, 0); g.stroke();
  g.fillStyle = normal ? '#e9e4f0' : col; g.beginPath(); g.moveTo(58, -3); g.quadraticCurveTo(40, -46, -6, -52); g.quadraticCurveTo(30, -34, 52, 4); g.closePath(); g.fill();
  if (normal) { g.strokeStyle = `rgb(${MAIN})`; g.lineWidth = 1.5; g.beginPath(); g.moveTo(54, -6); g.quadraticCurveTo(36, -40, 0, -48); g.stroke(); }
  g.restore();
}
function drawScythe(J, col) {
  const p = player, normal = col === '#f4f7ff', live = J === p.J;
  if (live && p.thrown) return;
  const [hx, hy] = J.aH; let ang = Math.atan2(J.tip[1] - hy, J.tip[0] - hx);
  if (live && !p.atk) ang = p.face > 0 ? -1.2 : PI + 1.2;
  g.save(); if (Math.cos(ang) < 0) { g.translate(hx, hy); g.scale(1, -1); g.translate(-hx, -hy); ang = -ang; }
  scytheShape(hx, hy, ang, 1, col, normal); g.restore();
}
function weaponGlow(J) { const [hx, hy] = J.aH, [tx, ty] = J.tip; g.strokeStyle = `rgba(${MAIN},.9)`; g.lineWidth = 7; g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx + (tx - hx) * 1.6, hy + (ty - hy) * 1.6); g.stroke(); }
function chargePt(J) { const [hx, hy] = J.aH, [tx, ty] = J.tip; return [hx + (tx - hx) * 1.6, hy + (ty - hy) * 1.6]; }

function hitAll(w, box) {
  for (const t of allTargets()) {
    if (w.hit.includes(t) || !overlap(box, t)) continue;
    w.hit.push(t); hitTarget(t, w.dmg, box, w.skill); hitFX(box, w.dmg >= 3, t);
  }
}
function shoot(kind) {
  const p = player;
  if (kind === 'back') hitAll({ hit: [], dmg: 1 }, { x: p.face > 0 ? p.x - 110 : p.x + p.w, y: p.y - 60, w: 110, h: 110 });
  else if (kind === 'spin') { const c = p.x + p.w / 2; hitAll({ hit: [], dmg: 3 }, { x: c - 150, y: p.y - 70, w: 300, h: 130 }); p.spinFx = .3; shake = Math.max(shake, 6); }
}

// ---- 魂火 ----
function addFire(n) {
  const p = player, b = boss; if (p.char !== 'mei' || state !== 'play' || !b || b.st === 'dead') return;
  for (let i = 0; i < n; i++) { p.fires.push({ life: FIRE.life, tick: FIRE.every, a: rand(0, TAU), x: p.x + p.w / 2, y: p.y + p.h / 2, fly: .35 }); if (p.fires.length > FIRE.max) p.fires.shift(); }
  tone(520, .1, 'sine', .05, 1.8); texts.push({ x: p.x + p.w / 2, y: p.y - 18, t: .7, m: .7, s: `魂火 ${p.fires.length}`, col: '160,255,220' });
}
function updateFires(dt) {
  const p = player, b = boss;
  for (const f of p.fires) {
    f.life -= dt; f.a += dt * 3;
    const tx = b.x + b.w / 2 + Math.cos(f.a) * (b.w * .6), ty = b.y + b.h / 2 + Math.sin(f.a) * (b.h * .35);
    if (f.fly > 0) { f.fly -= dt; const k = Math.min(1, dt * 8); f.x += (tx - f.x) * k; f.y += (ty - f.y) * k; }
    else { f.x = tx; f.y = ty; f.tick -= dt; if (f.tick <= 0) { f.tick = FIRE.every; if (b.st !== 'dead' && !(BD.immune && BD.immune(b))) { const hs = hitstop; hitTarget(b, FIRE.dmg, { x: f.x - 10, y: f.y - 10, w: 20, h: 20 }, true); hitstop = hs; } } }
    if (f.life <= 0) f.dead = true;
  }
  p.fires = p.fires.filter(f => !f.dead);
}

// ---- 技能「冥鐮投」----
function skillCast(mx, my) {
  const p = player; p.charges--; p.atk = null;
  const ox = p.x + p.w / 2, oy = p.y + p.h / 2 - 10; p.face = mx >= ox ? 1 : -1;
  p.thrown = { x: ox, y: oy, tx: clamp(mx, 20, VW - 20), ty: clamp(my, 60, GROUND - 30), ph: 'out', hit: [], rot: 0 };
  SFX.swing('n3');
}
function updateThrown(dt) {
  const p = player, T = p.thrown; T.rot += dt * 18;
  const ox = p.x + p.w / 2, oy = p.y + p.h / 2 - 10, gx = T.ph === 'out' ? T.tx : ox, gy = T.ph === 'out' ? T.ty : oy;
  const d = Math.hypot(gx - T.x, gy - T.y), s = Math.min(d, MSK.sp * dt);
  if (d > 1) { T.x += (gx - T.x) / d * s; T.y += (gy - T.y) / d * s; }
  hitAll({ hit: T.hit, dmg: MSK.dmg, skill: true }, { x: T.x - 50, y: T.y - 50, w: 100, h: 100 });
  if (Math.random() < .6) parts.push({ x: T.x + rand(-30, 30), y: T.y + rand(-30, 30), vx: 0, vy: -40, life: .3, max: .3, c: MAIN, r: rand(2, 3) });
  if (d < 14) { if (T.ph === 'out') { T.ph = 'back'; T.hit = []; } else p.thrown = null; }
}

// ---- 奧義「黃泉送」----
function meiBurst() {
  const p = player;
  p.mp = 0; p.atk = null;
  hitstop = .25; shake = 12; SFX.burst2();
  cutText.innerHTML = '<small>奧 義</small>黃泉送'; cutText.classList.remove('pink', 'gold', 'red', 'blue', 'orange', 'green'); cutText.classList.add('violet');
  cutText.style.transition = 'none'; cutText.style.opacity = 1; cutText.style.transform = 'translateX(-50%) scale(1.15)';
  setTimeout(() => { cutText.style.transition = 'opacity .5s, transform .5s'; cutText.style.opacity = 0; cutText.style.transform = 'translateX(-50%) scale(1)'; }, 650);
  flashEl.style.background = '#a855f7'; flashEl.style.transition = 'none'; flashEl.style.opacity = .5;
  setTimeout(() => { flashEl.style.transition = 'opacity .5s'; flashEl.style.opacity = 0; setTimeout(() => { flashEl.style.background = '#fff'; flashEl.style.transition = ''; }, 520); }, 60);
  p.reap = { t: 0, n: 0 };
}
function updateReap(dt) {
  const p = player, R = p.reap, b = boss; R.t += dt;
  while (R.n < REAP.length && R.t >= REAP[R.n][0]) {
    const dmg = REAP[R.n][1]; R.n++;
    if (b && b.st !== 'dead' && !(BD.immune && BD.immune(b))) hitTarget(b, dmg, { x: b.x, y: b.y, w: b.w, h: b.h }, true);
    shake = Math.max(shake, 10 + dmg); SFX.heavy(); pFlare(b.x + b.w / 2, b.y + b.h / 2, 260, MAIN, .3);
  }
  if (R.t >= 1.25) p.reap = null;
}

function updateMei(dt) {
  const p = player;
  if (p.char !== 'mei') return;
  if (p.charges < MSK.cap) { p.chargeT += dt; if (p.chargeT >= MSK.cd) { p.charges++; p.chargeT = 0; SFX.ready(); } } else p.chargeT = 0;
  updateFires(dt);
  if (p.thrown) updateThrown(dt);
  if (p.reap) updateReap(dt);
  if (p.spinFx > 0) p.spinFx -= dt;
}
function drawWorld() {
  const p = player;
  for (const f of p.fires) { glowDot(f.x, f.y, 24, [[0, SOUL, .6], [1, SOUL, 0]]); g.fillStyle = `rgba(${SOUL},.9)`; g.beginPath(); g.ellipse(f.x, f.y - 3, 5, 8, 0, 0, TAU); g.fill(); }
  if (p.thrown) scytheShape(p.thrown.x, p.thrown.y, p.thrown.rot, 1.2, '#f4f7ff', true);
  if (p.spinFx > 0) { const k = p.spinFx / .3; g.strokeStyle = `rgba(${MAIN},${k})`; g.lineWidth = 8; g.beginPath(); g.ellipse(p.x + p.w / 2, p.y + p.h / 2 - 6, 150, 50, 0, 0, TAU); g.stroke(); }
  if (p.reap) {                                                // 黃泉送：一把巨大的紫黑鐮刀橫掃整個畫面
    const R = p.reap; for (const [t0] of REAP) { const k = (R.t - t0 + .12) / .3; if (k < 0 || k > 1) continue; g.save(); g.globalAlpha = Math.sin(k * PI); g.fillStyle = `rgba(${DARK},.7)`; g.beginPath(); g.ellipse(VW / 2, GROUND - 200, VW * .6, 120, 0, PI * (1.1 - k * .2), PI * (1.9 + k * .1)); g.ellipse(VW / 2, GROUND - 160, VW * .55, 70, 0, PI * (1.9 + k * .1), PI * (1.1 - k * .2), true); g.fill(); g.strokeStyle = `rgba(${LIGHT},.9)`; g.lineWidth = 4; g.stroke(); g.restore(); }
  }
}

CHARACTERS.mei = {
  name: '冥',
  fx: 'shadow',
  tag: '紫・大鐮刀魂火',
  desc: '擦彈會讓魂火飛到 Boss 身上一直燒，彈刀一次 3 團',
  main: MAIN, deep: '59,7,100',
  scarf: '#7e22ce', blade: '#e9e4f0',
  look: { hair: '#e5e7eb', hairStyle: 'short', tie: '#a855f7', coat: '#1e1b2e', coat2: '#7e22ce', trim: '#e9d5ff', pants: '#0f0a19', boots: '#0b0812', belt: '#581c87', eye: '#c084fc', tails: 12 },
  speed: 1.0, swLen: 60, maxHp: 10,
  atks: MATKS, atkSfx, shoot, drawWeapon: drawScythe, weaponGlow, chargePt,
  burstColor: LIGHT, burstIn: [MAIN, '59,7,100'],
  onGraze() { addFire(1); },
  onDeflect() { addFire(3); },
  skill: {
    cap: MSK.cap, cd: MSK.cd, range: MSK.range, ahead: MSK.ahead,
    icon: '<path d="M6 21L16 4"/><path d="M16 4c-4 0-8 2-9 6 3-2 6-2 9-1"/>',
    busy: () => !!player.thrown,
    cast: skillCast
  },
  init(p) { p.fires = []; p.thrown = null; p.reap = null; p.spinFx = 0; },
  update: updateMei,
  override() { return false; },
  drawWorld,
  burst: meiBurst
};
})();
