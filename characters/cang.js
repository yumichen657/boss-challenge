// =====================================================================
// 角色：蒼鐮（鎖鐮）—— 打完第 13 關加入的第 7 個角色
// 藍色特效；武器是鎖鐮：近身用鐮刀砍，鎖鏈甩出去打中距離
//
// 普攻四段：鐮刀橫切（1）→ 兩連切（1＋1）→ 甩鎖鏈（2，打得到 220 遠）→ 鎖鏈繞身旋轉（3，前後都打得到）
// 技能「鐮投」：長按拖動選位置，放開 → 鐮刀連著鎖鏈飛出去；打中敵人 2 點傷害，並把自己拉到敵人身邊（存 2 層，每 5 秒回 1 層）
// 特殊機制「纏鎖」（躲了就有效果）：擦彈（移動中讓攻擊貼身過去）＝ 1 道鎖、黃光彈刀＝ 2 道鎖，鎖會纏在 Boss 身上；
//   纏滿 3 道 → 自動「絞」：四面八方的鎖鏈一起收緊，Boss 受 5 點傷害並變慢 2.5 秒（動作、攻擊都 ×0.55）
// 奧義「千鎖縛」：場邊射出六條鎖鏈把 Boss 綁住 2.6 秒（完全停住），期間連續絞緊（3＋3＋3＋4）
// =====================================================================
(() => {
const MAIN = '59,130,246', LIGHT = '191,219,254', WHITE = '255,255,255';
const CSK = { cd: 5, cap: 2, range: 540, ahead: 300, dmg: 2, speed: 1900, pull: 1500 };
const LOCK = { max: 3, dmg: 5, slow: 2.5, k: .55 };
const BIND = { t: 2.6, ticks: [[.35, 3], [.8, 3], [1.25, 3], [1.9, 4]] };

// 攻擊表（姿勢借用長槍的：sp1a 收、sp1b 刺出、sp3a 舉到背後、sp3b 掃到前下方、sp4a 壓低、sp4b 往前）
const KATKS = {
  n1: { keys: [[.08, 'sp3a', 'io'], [.15, 'sp3b', 'out'], [.3, 'sp3b', 'io']], hits: [[.1, .16, 1, 112, -50, 90]], lunge: [.1, .15, 220], cancel: .18, next: 'n2' },
  n2: { keys: [[.05, 'sp1a', 'io'], [.1, 'sp1b', 'out'], [.15, 'sp3a', 'io'], [.21, 'sp3b', 'out'], [.36, 'sp3b', 'io']],
        hits: [[.06, .11, 1, 112, -40, 70], [.16, .22, 1, 118, -52, 92]], lunge: [.16, .2, 200], cancel: .25, next: 'n3' },
  n3: { keys: [[.1, 'sp4a', 'io'], [.2, 'sp4b', 'out'], [.42, 'sp4b', 'io']], hits: [[.17, .26, 2, 220, -40, 60]], shots: [[.15, 'whip']], cancel: .3, next: 'n4' },
  n4: { keys: [[.08, 'sp3a', 'io'], [.2, 'sp3b', 'out'], [.32, 'sp3a', 'io'], [.44, 'sp3b', 'out'], [.62, 'sp3b', 'io']], hits: [], shots: [[.12, 'spin']], cancel: .5, next: null, heavy: true },
  air: { keys: [[.06, 'spAirA', 'io'], [.13, 'spAirB', 'out'], [.3, 'spAirB', 'io']], hits: [[.08, .24, 1, 110, -10, 100]], cancel: .3, next: null },
  cast: { keys: [[.06, 'sp1a', 'out'], [.14, 'sp1b', 'out'], [.26, 'sp1b', 'io']], hits: [], cancel: .2, next: null }
};
function atkSfx(id) { noiseBurst(.07, .12, 3600); tone(id === 'n3' || id === 'n4' ? 380 : 720, .06, 'triangle', .04, 1.6); }

// ---- 鎖鐮的畫法：手上握著短柄鐮刀；甩鎖鏈時畫出一條鏈子連到前面的秤錘 ----
function chainOut() {
  const p = player, a = p.atk;
  if (p.hook) return { x: p.hook.x, y: p.hook.y };
  if (!a) return null;
  if (a.id === 'n3' && a.t > .12 && a.t < .32) { const k = clamp((a.t - .12) / .1, 0, 1); return { x: p.x + p.w / 2 + p.face * 230 * k, y: p.y + p.h / 2 - 12 }; }
  if (a.id === 'n4' && a.t > .1 && a.t < .52) { const ang = (a.t - .1) * 18; return { x: p.x + p.w / 2 + Math.cos(ang) * 150 * p.face, y: p.y + p.h / 2 - 6 + Math.sin(ang) * 46 }; }
  return null;
}
function drawSickle(J, col) {
  const p = player, normal = col === '#f4f7ff', live = J === p.J;
  const [hx, hy] = J.aH;
  let dx = J.tip[0] - hx, dy = J.tip[1] - hy; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
  const nx = -dy, ny = dx, ex = hx + dx * 26, ey = hy + dy * 26;
  g.lineCap = 'round';
  g.strokeStyle = normal ? '#3b2a1e' : col; g.lineWidth = 3; g.beginPath(); g.moveTo(hx - dx * 6, hy - dy * 6); g.lineTo(ex, ey); g.stroke();   // 柄
  g.fillStyle = normal ? '#e2e8f0' : col; g.beginPath();                                                                                 // 彎刃
  g.moveTo(ex, ey); g.quadraticCurveTo(ex + nx * 20 + dx * 8, ey + ny * 20 + dy * 8, ex + nx * 30 - dx * 10, ey + ny * 30 - dy * 10);
  g.quadraticCurveTo(ex + nx * 14 + dx * 2, ey + ny * 14 + dy * 2, ex - dx * 2, ey - dy * 2); g.closePath(); g.fill();
  const c = live && chainOut();
  if (c) {                                                                                                                                // 鎖鏈＋秤錘
    g.strokeStyle = normal ? `rgba(${LIGHT},.9)` : col; g.lineWidth = 2; g.setLineDash([5, 4]);
    g.beginPath(); g.moveTo(hx, hy); g.lineTo(c.x, c.y); g.stroke(); g.setLineDash([]);
    g.fillStyle = normal ? `rgb(${MAIN})` : col; g.beginPath(); g.arc(c.x, c.y, 7, 0, TAU); g.fill();
  }
}
function weaponGlow(J) {
  const [hx, hy] = J.aH, [tx, ty] = J.tip;
  g.strokeStyle = `rgba(${MAIN},.9)`; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx + (tx - hx) * 1.2, hy + (ty - hy) * 1.2); g.stroke();
}
function chargePt(J) { const [hx, hy] = J.aH, [tx, ty] = J.tip; return [hx + (tx - hx) * 1.2, hy + (ty - hy) * 1.2]; }

function hitAll(w, box) {
  for (const t of allTargets()) {
    if (w.hit.includes(t) || !overlap(box, t)) continue;
    w.hit.push(t); hitTarget(t, w.dmg, box, w.skill); hitFX(box, w.dmg >= 3, t);
  }
}
function shoot(kind) {
  const p = player;
  if (kind === 'whip') { pSpark(p.x + p.w / 2 + p.face * 200, p.y + p.h / 2 - 12, 8, LIGHT, 500, .5, p.face > 0 ? 0 : PI); tone(900, .05, 'square', .03); }
  else if (kind === 'spin') p.spin = { t: 0, hit: [] };     // 鎖鏈繞身：0.4 秒內打到周圍 150 的敵人（3 點，只算一次）
}

// ---- 纏鎖：擦彈 1 道、彈刀 2 道，滿 3 道自動絞 ----
function addLock(n) {
  const p = player; if (p.char !== 'cang' || state !== 'play' || !boss || boss.st === 'dead') return;
  p.locks = Math.min(LOCK.max, (p.locks || 0) + n);
  texts.push({ x: p.x + p.w / 2, y: p.y - 18, t: .7, m: .7, s: `纏 ${p.locks}`, col: LIGHT });
  tone(520 + p.locks * 160, .08, 'triangle', .05);
  if (p.locks >= LOCK.max) strangle();
}
function strangle() {
  const p = player, b = boss; p.locks = 0;
  const bx = b.x + b.w / 2, by = b.y + b.h / 2;
  if (!(BD.immune && BD.immune(b))) hitTarget(b, LOCK.dmg, { x: bx - 20, y: by - 20, w: 40, h: 40 }, true);
  window.enemySlowT = Math.max(window.enemySlowT, LOCK.slow); window.enemySlowK = LOCK.k;
  p.chainFx = { t: .55, pts: [[0, 0], [VW, 0], [0, GROUND], [VW, GROUND]] };
  pFlare(bx, by, 220, MAIN, .3); pRing(bx, by, LIGHT); pRing(bx, by, WHITE, .08); shake = Math.max(shake, 10);
  texts.push({ x: bx, y: b.y - 30, t: 1.2, m: 1.2, s: '絞！', col: LIGHT, big: true });
  tone(220, .25, 'sawtooth', .07, .5); noiseBurst(.2, .18, 1200);
}

// ---- 技能「鐮投」：飛出去，打中就把自己拉過去 ----
function skillCast(mx, my) {
  const p = player;
  p.charges--; p.atk = null; p.dashT = 0;
  const ox = p.x + p.w / 2, oy = p.y + p.h / 2 - 10, dx = mx - ox, dy = my - oy, L = Math.hypot(dx, dy) || 1;
  p.face = dx >= 0 ? 1 : -1;
  p.hook = { x: ox, y: oy, vx: dx / L * CSK.speed, vy: dy / L * CSK.speed, left: Math.min(L, CSK.range), ph: 'out', tgt: null };
  SFX.swing('n3'); tone(700, .08, 'triangle', .05, 1.5);
}
function updateHook(dt) {
  const p = player, H = p.hook;
  if (H.ph === 'out') {
    const step = Math.min(H.left, CSK.speed * dt); H.x += H.vx / CSK.speed * step; H.y += H.vy / CSK.speed * step; H.left -= step;
    for (const t of allTargets()) {
      if (!overlap({ x: H.x - 14, y: H.y - 14, w: 28, h: 28 }, t)) continue;
      if (!(t === boss && BD.immune && BD.immune(t))) { hitTarget(t, CSK.dmg, { x: H.x - 14, y: H.y - 14, w: 28, h: 28 }, true); hitFX({ x: H.x - 14, y: H.y - 14, w: 28, h: 28 }, false, t); }
      H.ph = 'pull'; H.tgt = t; pSpark(H.x, H.y, 10, LIGHT, 500, PI); tone(400, .1, 'square', .05);
      break;
    }
    if (H.ph === 'out' && H.left <= 0) H.ph = 'back';
    return false;
  }
  if (H.ph === 'back') {                                     // 沒打中：收回來
    const ox = p.x + p.w / 2, oy = p.y + p.h / 2 - 10, dx = ox - H.x, dy = oy - H.y, L = Math.hypot(dx, dy);
    if (L < 40) { p.hook = null; return false; }
    H.x += dx / L * 2200 * dt; H.y += dy / L * 2200 * dt; return false;
  }
  // 打中：把自己拉到敵人旁邊（拉的時候自己控制位置）
  const t = H.tgt, side = p.x + p.w / 2 < t.x + t.w / 2 ? -1 : 1;
  const tx = clamp(side < 0 ? t.x - p.w - 10 : t.x + t.w + 10, 8, VW - 8 - p.w), ty = Math.min(H.y - p.h / 2, GROUND - p.h);
  const dx = tx - p.x, dy = ty - p.y, L = Math.hypot(dx, dy);
  if (L < 30) { p.hook = null; p.vx = 0; p.vy = -200; p.ground = false; p.jumps = Math.max(p.jumps, 1); p.face = -side; return true; }
  const s = Math.min(L, CSK.pull * dt); p.x += dx / L * s; p.y += dy / L * s; p.vx = p.vy = 0;
  if (Math.random() < .7) parts.push({ x: p.x + p.w / 2, y: p.y + rand(0, p.h), vx: rand(-30, 30), vy: rand(-30, 30), life: .25, max: .25, c: MAIN, r: rand(2, 3) });
  return true;
}

// ---- 奧義「千鎖縛」 ----
function cangBurst() {
  const p = player, b = boss;
  p.mp = 0; p.atk = null; p.hook = null; p.dashT = 0;
  hitstop = .25; shake = 12; SFX.burst2();
  cutText.innerHTML = '<small>奧 義</small>千鎖縛'; cutText.classList.remove('pink', 'green', 'orange', 'gold', 'red'); cutText.classList.add('blue');
  cutText.style.transition = 'none'; cutText.style.opacity = 1; cutText.style.transform = 'translateX(-50%) scale(1.15)';
  setTimeout(() => { cutText.style.transition = 'opacity .5s, transform .5s'; cutText.style.opacity = 0; cutText.style.transform = 'translateX(-50%) scale(1)'; }, 650);
  flashEl.style.background = '#60a5fa'; flashEl.style.transition = 'none'; flashEl.style.opacity = .55;
  setTimeout(() => { flashEl.style.transition = 'opacity .5s'; flashEl.style.opacity = 0; setTimeout(() => { flashEl.style.background = '#fff'; flashEl.style.transition = ''; }, 520); }, 60);
  p.bind = { t: 0, done: 0 };
  if (b && b.st !== 'dead' && !(BD.immune && BD.immune(b))) { b.exhaust = Math.max(b.exhaust || 0, BIND.t); b.exMax = BIND.t; }
}
function updateBind(dt) {
  const p = player, B = p.bind, b = boss;
  B.t += dt;
  while (B.done < BIND.ticks.length && B.t >= BIND.ticks[B.done][0]) {
    const d = BIND.ticks[B.done][1]; B.done++;
    if (b && b.st !== 'dead' && !(BD.immune && BD.immune(b))) { const bx = b.x + b.w / 2, by = b.y + b.h / 2; hitTarget(b, d, { x: bx - 30, y: by - 30, w: 60, h: 60 }, true); pFlare(bx, by, 140 + d * 20, MAIN, .25); shake = Math.max(shake, 6 + d); tone(300 + B.done * 80, .1, 'square', .05); }
  }
  if (B.t >= BIND.t) p.bind = null;
}

function updateCang(dt) {
  const p = player;
  if (p.char !== 'cang') return;
  if (p.charges < CSK.cap) { p.chargeT += dt; if (p.chargeT >= CSK.cd) { p.charges++; p.chargeT = 0; SFX.ready(); } } else p.chargeT = 0;
  if (p.spin) {
    p.spin.t += dt;
    const cxp = p.x + p.w / 2, cyp = p.y + p.h / 2;
    hitAll({ hit: p.spin.hit, dmg: 3 }, { x: cxp - 150, y: cyp - 60, w: 300, h: 120 });
    if (p.spin.t > .4) p.spin = null;
  }
  if (p.chainFx) { p.chainFx.t -= dt; if (p.chainFx.t <= 0) p.chainFx = null; }
  if (p.bind) updateBind(dt);
}
function drawChainLine(x0, y0, x1, y1, a) {                  // 一條鎖鏈（虛線＋亮邊）
  g.strokeStyle = `rgba(${MAIN},${.55 * a})`; g.lineWidth = 6; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
  g.strokeStyle = `rgba(${LIGHT},${a})`; g.lineWidth = 2.4; g.setLineDash([9, 6]); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.setLineDash([]);
}
function drawWorld() {
  const p = player, b = boss; if (!b) return;
  const bx = b.x + b.w / 2, by = b.y + b.h / 2;
  if (p.locks > 0 && b.st !== 'dead') {                       // 纏在 Boss 身上的鎖（一道一圈）
    for (let i = 0; i < p.locks; i++) {
      const yy = by - 30 + i * 30, a = timer * 3 + i;
      g.strokeStyle = `rgba(${LIGHT},.85)`; g.lineWidth = 3; g.setLineDash([8, 5]);
      g.beginPath(); g.ellipse(bx, yy, b.w * .62, 12, Math.sin(a) * .1, 0, TAU); g.stroke(); g.setLineDash([]);
    }
  }
  if (p.chainFx) { const a = clamp(p.chainFx.t / .55, 0, 1); for (const [x, y] of p.chainFx.pts) drawChainLine(x, y, bx, by, a); }
  if (p.bind) {                                               // 千鎖縛：六條鎖鏈從場邊綁住 Boss
    const a = Math.min(1, p.bind.t / .15) * Math.min(1, (BIND.t - p.bind.t) / .3);
    for (const [x, y] of [[0, 120], [VW, 120], [0, GROUND - 20], [VW, GROUND - 20], [VW * .3, 0], [VW * .7, 0]]) drawChainLine(x, y, bx, by, a);
  }
  if (p.hook) { const [hx, hy] = [p.x + p.w / 2, p.y + p.h / 2 - 10]; drawChainLine(hx, hy, p.hook.x, p.hook.y, 1); g.fillStyle = '#e2e8f0'; g.beginPath(); g.arc(p.hook.x, p.hook.y, 9, 0, TAU); g.fill(); }
  if (p.spin) { const cxp = p.x + p.w / 2, cyp = p.y + p.h / 2; g.strokeStyle = `rgba(${LIGHT},${.7 * (1 - p.spin.t / .4)})`; g.lineWidth = 5; g.beginPath(); g.ellipse(cxp, cyp, 150, 46, 0, 0, TAU); g.stroke(); }
}

CHARACTERS.cang = {
  name: '蒼鐮',
  fx: 'wind',
  tag: '藍・鎖鐮纏絞',
  desc: '擦彈、彈刀會把鎖纏在 Boss 身上，纏滿 3 道自動絞緊、讓牠變慢',
  main: MAIN, deep: '30,58,138',
  scarf: '#3b82f6', blade: '#e2e8f0',
  look: { hair: '#1e293b', hairStyle: 'short', tie: '#60a5fa', coat: '#1e3a8a', coat2: '#3b82f6', trim: '#bfdbfe', pants: '#0f172a', boots: '#111827', belt: '#1e40af', eye: '#38bdf8', tails: 10 },
  speed: 1.08, swLen: 44,
  atks: KATKS, atkSfx, shoot, drawWeapon: drawSickle, weaponGlow, chargePt,
  burstColor: LIGHT, burstIn: [MAIN, '30,58,138'],
  onGraze() { addLock(1); },
  onDeflect() { addLock(2); },
  skill: {
    cap: CSK.cap, cd: CSK.cd, range: CSK.range, ahead: CSK.ahead,
    icon: '<path d="M6 18c6-1 10-6 11-12"/><path d="M17 6c2 1 3 3 3 5"/><path d="M4 20l3-3"/>',
    busy: () => !!player.hook,
    cast: skillCast
  },
  init(p) { p.hook = null; p.locks = 0; p.spin = null; p.chainFx = null; p.bind = null; },
  update: updateCang,
  override(dt) { if (player.hook) return updateHook(dt); return false; },
  drawWorld,
  burst: cangBurst
};
})();
