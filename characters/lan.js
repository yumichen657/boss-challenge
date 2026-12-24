// =====================================================================
// 角色：青嵐（弓箭手）
// 會射箭，很酷 =====================================================================
(() => {
const MAIN = '52,211,153', LIGHT = '167,243,208', WHITE = '255,255,255';
const LSK = { cd: 6, cap: 2, range: 620, ahead: 380, boomDmg: 3, boomR: 120 };
const ARROW = { spd: 1500, heavySpd: 2200, life: .6 };
const RAIN = { time: 2.4, every: .09, spread: 60 };

// ---- 姿勢（角度規則：0 朝下、π/2 朝前、π 朝上；前手拿弓、後手拉弦） ----
Object.assign(POSES, {
  bwA: pose({ hx: -1, t: PI - .06, aU: 1.57, aL: 1.57, sw: 1.57, bU: -1.45, bL: 1.62, lT: .5, lS: .12, rT: -.45, rS: -.2 }),        // 拉滿弓
  bwB: pose({ hx: -3, t: PI - .02, aU: 1.6, aL: 1.6, sw: 1.6, bU: -1.9, bL: -2.4, lT: .48, lS: .12, rT: -.45, rS: -.2 }),            // 放箭：後手往後甩
  bwC: pose({ hx: -4, hy: -22, t: PI + .08, aU: 1.52, aL: 1.52, sw: 1.52, bU: -1.65, bL: 1.72, lT: .85, lS: .1, rT: -.75, rS: -.95 }),  // 蓄力：重心壓低、往後仰
  bwD: pose({ hx: -9, hy: -23, t: PI + .2, aU: 1.7, aL: 1.75, sw: 1.75, bU: -2.1, bL: -2.6, lT: .7, lS: .15, rT: -.75, rS: -.85 }),     // 貫穿箭的後座力
  bwAirA: pose({ t: PI - .15, aU: 1.05, aL: 1.0, sw: 1.0, bU: -1.9, bL: 1.1, lT: .95, lS: .1, rT: -.3, rS: -1.0 }),                   // 空中：往前下方瞄
  bwAirB: pose({ t: PI - .1, aU: 1.1, aL: 1.05, sw: 1.05, bU: -2.3, bL: -2.6, lT: .95, lS: .1, rT: -.3, rS: -1.0 }),
  bwSky: pose({ hy: -25, t: PI + .05, aU: 2.95, aL: 3.0, sw: 3.0, bU: 2.6, bL: -.2, lT: .4, lS: .05, rT: -.35, rS: -.2 })            // 奧義：朝天空射
});
// 攻擊表：keys 跟劍士一樣是 [時間, 姿勢, 速度曲線]；hits 是空的（不近戰），改用 shots＝[時間, 箭的種類]
const LATKS = {
  n1: { keys: [[.07, 'bwA', 'out'], [.12, 'bwB', 'out'], [.3, 'bwB', 'io']], hits: [], shots: [[.075, 'n']], cancel: .16, next: 'n2' },
  n2: { keys: [[.06, 'bwA', 'out'], [.11, 'bwB', 'out'], [.28, 'bwB', 'io']], hits: [], shots: [[.065, 'n']], cancel: .15, next: 'n3' },
  n3: { keys: [[.06, 'bwA', 'out'], [.1, 'bwB', 'out'], [.15, 'bwA', 'out'], [.2, 'bwB', 'out'], [.38, 'bwB', 'io']], hits: [], shots: [[.065, 'n'], [.155, 'n']], cancel: .24, next: 'n4' },
  n4: { keys: [[.12, 'bwC', 'io'], [.4, 'bwC', 'lin'], [.45, 'bwD', 'out'], [.72, 'bwD', 'io']], hits: [], shots: [[.41, 'heavy']], charge: [.1, .4], cancel: .56, next: null, heavy: true },
  air: { keys: [[.05, 'bwAirA', 'out'], [.1, 'bwAirB', 'out'], [.26, 'bwAirB', 'io']], hits: [], shots: [[.055, 'air']], cancel: .26, next: null },
  cast: { keys: [[.05, 'bwA', 'out'], [.1, 'bwB', 'out'], [.3, 'bwB', 'io']], hits: [], cancel: .15, next: null },
  sky: { keys: [[.08, 'bwSky', 'out'], [.4, 'bwSky', 'io']], hits: [], cancel: .4, next: null }
};

// ---- 弓的位置：前手的方向＝弓朝的方向 ----
function bowFrame(J) {
  const [ex, ey] = J.aE, [hx, hy] = J.aH;
  let dx = hx - ex, dy = hy - ey; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
  return { hx, hy, dx, dy, nx: -dy, ny: dx };
}
function drawing() {   // 正在拉弓（第一箭射出去之前）
  const p = player, a = p.atk; if (!a) return false;
  const A = LATKS[a.id]; if (!A || !A.shots) return false;
  return A.shots.some((s, i) => !a.shot[i] && a.t > .02);
}
function drawBow(J, col) {
  const { hx, hy, dx, dy, nx, ny } = bowFrame(J), R = 24, normal = col === '#f4f7ff';
  const top = [hx + nx * R - dx * 7, hy + ny * R - dy * 7], bot = [hx - nx * R - dx * 7, hy - ny * R - dy * 7];
  const pull = J === player.J && drawing();
  // 弦：拉弓時拉到後手，平常是直的
  g.strokeStyle = normal ? 'rgba(230,255,245,.85)' : col; g.lineWidth = 1.2; g.beginPath(); g.moveTo(top[0], top[1]);
  if (pull) g.lineTo(J.bH[0], J.bH[1]); g.lineTo(bot[0], bot[1]); g.stroke();
  // 搭在弦上的箭
  if (pull) {
    const ax = hx + dx * 18, ay = hy + dy * 18;
    g.strokeStyle = normal ? '#e8fff6' : col; g.lineWidth = 1.6; g.beginPath(); g.moveTo(J.bH[0], J.bH[1]); g.lineTo(ax, ay); g.stroke();
    g.fillStyle = normal ? `rgb(${MAIN})` : col; g.beginPath(); g.moveTo(ax + dx * 7, ay + dy * 7); g.lineTo(ax + nx * 3, ay + ny * 3); g.lineTo(ax - nx * 3, ay - ny * 3); g.closePath(); g.fill();
  }
  // 弓身：兩段反曲的弧
  g.strokeStyle = normal ? '#1f6b52' : col; g.lineWidth = 3.4; g.lineCap = 'round';
  g.beginPath(); g.moveTo(top[0], top[1]); g.quadraticCurveTo(hx + dx * 15, hy + dy * 15, bot[0], bot[1]); g.stroke();
  if (normal) {
    g.strokeStyle = `rgb(${LIGHT})`; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(top[0], top[1]); g.quadraticCurveTo(hx + dx * 15, hy + dy * 15, bot[0], bot[1]); g.stroke();
    g.fillStyle = '#f3d27a';                                 // 弓兩端的金色裝飾
    for (const [x, y] of [top, bot]) { g.beginPath(); g.arc(x, y, 2.4, 0, 7); g.fill(); }
  }
}
function weaponGlow(J) {
  const { hx, hy, dx, dy, nx, ny } = bowFrame(J), R = 24;
  g.strokeStyle = `rgba(${MAIN},.9)`; g.lineWidth = 7; g.lineCap = 'round';
  g.beginPath(); g.moveTo(hx + nx * R - dx * 7, hy + ny * R - dy * 7); g.quadraticCurveTo(hx + dx * 15, hy + dy * 15, hx - nx * R - dx * 7, hy - ny * R - dy * 7); g.stroke();
}
function chargePt(J) { const { hx, hy, dx, dy } = bowFrame(J); return [hx + dx * 24, hy + dy * 24]; }

// ---- 箭 ----
function twang(heavy) { tone(heavy ? 160 : 260, heavy ? .22 : .1, 'triangle', heavy ? .12 : .07, .45); noiseBurst(heavy ? .14 : .05, heavy ? .12 : .05, heavy ? 1500 : 3500); }
function aimAngle(down) {   // 往鎖定的目標瞄；沒有目標就往前（空中往前下方）；角度限制在面前 ±65°
  const p = player, [sx, sy] = p.J ? p.J.aH : [p.x + p.w / 2, p.y + 20], base = p.face > 0 ? 0 : PI;
  let a = base + (down ? .55 * p.face : 0);
  const lk = lockTarget();
  if (lk && lk.dir === p.face) { const t = lk.t; a = Math.atan2(t.y + t.h * .45 - sy, t.x + t.w / 2 - sx); }
  const rel = clamp(wrapA(a - base), -1.13, 1.13);
  return [sx, sy, base + rel];
}
function fire(sx, sy, a, o) {
  const spd = o.spd || ARROW.spd;
  player.arrows.push(Object.assign({ x: sx, y: sy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, ang: a, life: ARROW.life, dmg: 1, hit: [], stuck: 0 }, o));
}
function shoot(kind) {
  const p = player;
  if (kind === 'heavy') {                                    // 蓄力貫穿箭：又快又大、穿過所有敵人
    const [sx, sy, a] = aimAngle(false);
    fire(sx, sy, a, { dmg: 3, heavy: true, pierce: true, spd: ARROW.heavySpd, life: .7 });
    p.vx = -p.face * 300;                                     // 後座力
    pFlare(sx, sy, 130, MAIN, .25); pSpark(sx, sy, 16, LIGHT, 700, .5, a); parts.push({ ring: true, x: sx, y: sy, life: .35, max: .35, c: MAIN, r: 6 });
    shake = Math.max(shake, 7); twang(true);
  } else if (kind === 'air') {                               // 空中：兩支散開的箭往前下方
    const [sx, sy, a] = aimAngle(true);
    fire(sx, sy, a - .1, {}); fire(sx, sy, a + .1, {});
    pFlare(sx, sy, 60, MAIN, .14); twang(false);
  } else {
    const [sx, sy, a] = aimAngle(false);
    fire(sx, sy, a, {});
    pFlare(sx, sy, 55, MAIN, .12); pSpark(sx, sy, 4, LIGHT, 400, .4, a); twang(false);
  }
}
function arrowHit(ar, t) {
  const hb = { x: ar.x - 10, y: ar.y - 10, w: 20, h: 20 };
  // 箭雨：一秒會打中十幾下，每一下原本都會「打擊停頓」0.05 秒 → 整段奧義一直頓一下頓一下（卡頓感）
  // → 箭雨打中不停頓、不震動畫面（傷害、數字、特效照舊）
  const hs = hitstop, sh = shake;
  hitTarget(t, ar.dmg, hb, ar.rain);
  if (ar.rain) { hitstop = hs; shake = sh; }
  if (ar.rain) {                                             // 箭雨：特效小一點、不停頓（不然一直卡）
    const x = clamp(ar.x, t.x, t.x + t.w), y = clamp(ar.y, t.y, t.y + t.h);
    pSpark(x, y, 6, MAIN, 450, .7, -PI / 2); pFlare(x, y, 50, LIGHT, .12); pGlint(x + rand(-10, 10), y, MAIN, 0, -60, .35);
  } else hitFX(hb, ar.heavy, t);
}
function boom(x, y) {                                        // 爆裂箭爆炸：範圍傷害＋炸掉範圍內的劍氣
  const R = LSK.boomR, box = { x: x - R, y: y - R, w: R * 2, h: R * 2 };
  for (const t of allTargets()) {
    const nx = clamp(x, t.x, t.x + t.w), ny = clamp(y, t.y, t.y + t.h);
    if (Math.hypot(nx - x, ny - y) <= R) hitTarget(t, LSK.boomDmg, { x: nx - 10, y: ny - 10, w: 20, h: 20 });
  }
  pFlare(x, y, 260, MAIN, .35); pFlare(x, y, 120, WHITE, .2);
  parts.push({ ring: true, big: true, x, y, life: .45, max: .45, c: MAIN }); parts.push({ ring: true, big: true, x, y, life: .6, max: .45, c: LIGHT });
  pSpark(x, y, 34, LIGHT, 1000, PI); pSpark(x, y, 14, WHITE, 600, PI);
  for (let i = 0; i < 12; i++) pGlint(x + rand(-R, R) * .7, y + rand(-R, R) * .7, MAIN, rand(-80, 80), rand(-160, -30), rand(.35, .7));
  for (let i = 0; i < 10; i++) { const a = rand(0, TAU), s = rand(200, 700); parts.push({ ink: true, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 150, life: rand(.3, .6), max: .6, c: i % 3 ? MAIN : '6,95,70', r: rand(3, 8), grav: 1, seed: Math.random() * 9 }); }
  shake = Math.max(shake, 10);
  tone(70, .35, 'sine', .3, .5); noiseBurst(.3, .25, 900);
}
function updateArrows(dt) {
  const p = player;
  for (const ar of p.arrows) {
    if (ar.stuck) { ar.stuck += dt; if (ar.stuck > .5) ar.dead = true; continue; }
    ar.x += ar.vx * dt; ar.y += ar.vy * dt; ar.life -= dt;
    if (ar.bomb) {                                           // 爆裂箭：飛到落點（或碰到敵人、地面）就爆
      const reached = (ar.tx - ar.x) * ar.vx + (ar.ty - ar.y) * ar.vy <= 0;
      if (reached || ar.y >= GROUND || allTargets().some(t => overlap({ x: ar.x - 6, y: ar.y - 6, w: 12, h: 12 }, t))) { boom(ar.x, Math.min(ar.y, GROUND - 4)); ar.dead = true; }
      else if (Math.random() < .8) parts.push({ x: ar.x, y: ar.y, vx: rand(-30, 30), vy: rand(-30, 30), life: .3, max: .3, c: MAIN, r: rand(2, 4) });
      continue;
    }
    const tip = { x: ar.x - 6, y: ar.y - 6, w: 12, h: 12 };
    if (!ar.noHit) for (const t of allTargets()) {
      if (ar.hit.includes(t) || !overlap(tip, t)) continue;
      ar.hit.push(t); arrowHit(ar, t);
      if (!ar.pierce) { ar.dead = true; break; }
    }
    if (ar.dead) continue;
    if (ar.y >= GROUND || PLATS.some(pl => ar.vy > 0 && ar.x > pl.x && ar.x < pl.x + pl.w && ar.y > pl.y && ar.y < pl.y + 14)) {   // 插在地上
      ar.y = Math.min(ar.y, GROUND); ar.stuck = .001; pSpark(ar.x, ar.y, 4, LIGHT, 250, .7, -PI / 2);
    } else if (ar.life <= 0 || ar.x < -60 || ar.x > VW + 60 || ar.y < -200) ar.dead = true;
  }
  p.arrows = p.arrows.filter(a => !a.dead);
}
function drawArrows() {
  for (const ar of player.arrows) {
    const k = ar.stuck ? 1 - ar.stuck / .5 : 1, len = ar.heavy ? 70 : ar.rain ? 60 : 42;
    g.save(); g.translate(ar.x, ar.y); g.rotate(ar.ang); g.globalAlpha = k;
    if (!ar.stuck) {                                         // 飛行中：後面拖一條光痕
      const tl = ar.heavy ? 220 : ar.rain ? 150 : ar.bomb ? 120 : 90, w = ar.heavy ? 7 : ar.bomb ? 6 : 3;
      const gr = g.createLinearGradient(-tl, 0, 0, 0); gr.addColorStop(0, `rgba(${MAIN},0)`); gr.addColorStop(1, `rgba(${ar.bomb ? '255,240,170' : LIGHT},.9)`);
      g.fillStyle = gr; g.beginPath(); g.moveTo(-tl, 0); g.lineTo(-6, -w); g.lineTo(0, 0); g.lineTo(-6, w); g.closePath(); g.fill();
    }
    g.strokeStyle = '#eafff6'; g.lineWidth = ar.heavy ? 3 : 2; g.beginPath(); g.moveTo(-len, 0); g.lineTo(0, 0); g.stroke();   // 箭桿
    g.fillStyle = ar.bomb ? '#ffe9a0' : `rgb(${MAIN})`; const hw = ar.heavy ? 6 : 4;
    g.beginPath(); g.moveTo(ar.heavy ? 14 : 9, 0); g.lineTo(-2, -hw); g.lineTo(-2, hw); g.closePath(); g.fill();   // 箭頭
    g.fillStyle = `rgb(${LIGHT})`; g.beginPath(); g.moveTo(-len, 0); g.lineTo(-len - 9, -5); g.lineTo(-len + 6, 0); g.lineTo(-len - 9, 5); g.closePath(); g.fill();   // 箭羽
    if (ar.heavy && !ar.stuck) { g.strokeStyle = `rgba(${WHITE},.7)`; g.lineWidth = 1.5; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(-20, 0, 9, 14, 0, s > 0 ? -1.2 : PI - 1.2, s > 0 ? 1.2 : PI + 1.2); g.stroke(); } }   // 貫穿箭的風圈
    g.restore();
  }
}

// ---- 技能「嵐羽爆矢」：往後跳開，同時把爆裂箭射到落點 ----
function lanSkill(mx, my) {
  const p = player, [sx, sy] = p.J ? p.J.aH : [p.x + p.w / 2, p.y + 20];
  p.charges--;
  p.face = mx >= p.x + p.w / 2 ? 1 : -1;
  p.atk = null; startAtk('cast');
  p.vx = -p.face * 460; p.vy = Math.min(p.vy, -480); p.ground = false; p.hopT = .3;   // 往後跳
  const a = Math.atan2(my - sy, mx - sx);
  p.arrows.push({ x: sx, y: sy, vx: Math.cos(a) * 1700, vy: Math.sin(a) * 1700, ang: a, life: 1, dmg: 0, hit: [], stuck: 0, bomb: true, tx: mx, ty: my });
  pFlare(sx, sy, 80, MAIN, .2); pSpark(sx, sy, 10, LIGHT, 500, .5, a); dust(p.x + p.w / 2, p.y + p.h, 6);
  twang(true);
}

// ---- 奧義「萬箭天墜」 ----
function lanBurst() {
  const p = player;
  p.mp = 0; p.rain = { t: RAIN.time + .35, next: .35 };
  p.atk = null; startAtk('sky'); if (p.ground) { p.vy = -620; p.ground = false; }
  hitstop = .3; shake = 12; SFX.burst2();
  cutText.innerHTML = '<small>奧 義</small>萬箭天墜'; cutText.classList.remove('pink', 'orange', 'red', 'gold'); cutText.classList.add('green');
  cutText.style.transition = 'none'; cutText.style.opacity = 1; cutText.style.transform = 'translateX(-50%) scale(1.15)';
  setTimeout(() => { cutText.style.transition = 'opacity .5s, transform .5s'; cutText.style.opacity = 0; cutText.style.transform = 'translateX(-50%) scale(1)'; }, 650);
  flashEl.style.background = '#6ee7b7'; flashEl.style.transition = 'none'; flashEl.style.opacity = .65;
  setTimeout(() => { flashEl.style.transition = 'opacity .5s'; flashEl.style.opacity = 0; setTimeout(() => { flashEl.style.background = '#fff'; flashEl.style.transition = ''; }, 520); }, 60);
  const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
  for (let i = 0; i < 3; i++) pRing(cx, cy, LIGHT, i * .12);
  pFlare(cx, cy, 240, MAIN, .45);
  // 往天上射的那一箭
  p.arrows.push({ x: cx, y: p.y, vx: 0, vy: -2600, ang: -PI / 2, life: .5, dmg: 0, hit: [], stuck: 0, heavy: true, noHit: true });   // 只是演出，不會打到東西
}
function rainTarget() {   // 箭雨追著誰打：最近的「打得動」的目標（本體無敵時改打分身）
  const p = player, ts = allTargets(); if (!ts.length) return null;
  const ok = ts.filter(t => !(t === boss && BD.immune && BD.immune(t)));
  const list = ok.length ? ok : ts, px = p.x + p.w / 2;
  return list.reduce((a, t) => Math.abs(t.x + t.w / 2 - px) < Math.abs(a.x + a.w / 2 - px) ? t : a);
}
function updateLan(dt) {
  const p = player;
  if (p.char !== 'lan') return;
  if (p.charges < LSK.cap) { p.chargeT += dt; if (p.chargeT >= LSK.cd) { p.charges++; p.chargeT = 0; SFX.ready(); } } else p.chargeT = 0;
  if (p.hopT > 0) { p.hopT -= dt; p.vx = -p.face * 460 * Math.max(0, p.hopT / .3); }   // 技能的後跳：不受搖桿影響
  if (p.rain) {
    p.rain.t -= dt; p.rain.next -= dt;
    while (p.rain.next <= 0 && p.rain.t > 0) {
      p.rain.next += RAIN.every;
      const t = rainTarget(), x = t ? t.x + t.w / 2 + rand(-RAIN.spread, RAIN.spread) : clamp(p.x + p.face * 300 + rand(-200, 200), 40, VW - 40);
      const a = PI / 2 + rand(-.14, .14);
      p.arrows.push({ x: x - Math.cos(a) * 300, y: -40, vx: Math.cos(a) * 2100, vy: Math.sin(a) * 2100, ang: a, life: 1.2, dmg: 1, hit: [], stuck: 0, rain: true });
      if (Math.random() < .3) tone(rand(500, 800), .06, 'triangle', .03, .6);
    }
    if (p.rain.t <= 0) p.rain = null;
  }
  updateArrows(dt);
}

CHARACTERS.lan = {
  name: '青嵐',
  fx: 'wind',                                                     // 特效風格（js/charfx.js）
  tag: '綠・弓箭遠程',
  desc: '可以射箭，很酷',
  main: MAIN, deep: '6,95,70',
  scarf: '#10b981', blade: '#eafff6',
  // 外觀（js/body.js）：綠色短上衣、深綠短髮、背著箭筒
  look: { hair: '#1d3b31', hairStyle: 'short', coat: '#14532d', coat2: '#34d399', trim: '#d1fae5', pants: '#3b3226', boots: '#2a2018', belt: '#8a5a2b', eye: '#065f46', tails: 7, quiver: true },
  burstColor: LIGHT, burstIn: [MAIN, '6,78,59'],
  lockRange: 700, lockV: 360,                            // 弓箭手可以鎖定更遠的敵人
  atks: LATKS, shoot, drawWeapon: drawBow, weaponGlow, chargePt,
  skill: {
    cap: LSK.cap, cd: LSK.cd, range: LSK.range, ahead: LSK.ahead,
    icon: '<path d="M4 20L16 8"/><path d="M11 6h7v7"/><circle cx="18" cy="6" r="2.5"/><path d="M4 16v4h4"/>',
    cast: lanSkill
  },
  init(p) { p.arrows = []; p.rain = null; p.hopT = 0; },
  update: updateLan,
  drawWorld: drawArrows,
  burst: lanBurst
};
})();

// ---- 特殊機制「順風」（2026-12-25 加；躲了就有效果、不用另外按鍵）----
// 擦彈 → 接下來 3 支箭變成順風箭（會轉彎追 Boss、傷害 2）；黃光彈刀 → 5 支
(() => {
const C = CHARACTERS.lan, up = C.update, dw = C.drawWorld, G = '52,211,153', GL = '167,243,208';
function charge(n) { const p = player; if (p.char !== 'lan' || state !== 'play') return; p.windN = Math.min(6, (p.windN || 0) + n); tone(900, .08, 'triangle', .04, 1.5); texts.push({ x: p.x + p.w / 2, y: p.y - 18, t: .7, m: .7, s: `順風 ${p.windN}`, col: GL }); }
C.onGraze = () => charge(3);
C.onDeflect = () => charge(5);
C.update = dt => {
  const p = player, before = p.char === 'lan' ? p.arrows.length : 0;
  up && up(dt);
  if (p.char !== 'lan') return;
  for (const ar of p.arrows) {                                 // 新射出去的普通箭：變成順風箭
    if (ar.seen) continue; ar.seen = true;
    if (p.windN > 0 && ar.dmg > 0 && !ar.rain && !ar.bomb && !ar.noHit) { ar.wind = true; ar.dmg = Math.max(ar.dmg, 2); ar.life += .3; p.windN--; }
  }
  const b = boss;
  if (b && b.st !== 'dead') for (const ar of p.arrows) if (ar.wind && !ar.stuck) {   // 轉彎追 Boss
    const tx = b.x + b.w / 2, ty = b.y + b.h / 2, sp = Math.hypot(ar.vx, ar.vy) || 1, want = Math.atan2(ty - ar.y, tx - ar.x), cur = Math.atan2(ar.vy, ar.vx);
    const na = cur + clamp(wrapA(want - cur), -6 * dt, 6 * dt); ar.vx = Math.cos(na) * sp; ar.vy = Math.sin(na) * sp; ar.ang = na;
    if (Math.random() < .5) leaf(ar.x, ar.y, G, -ar.vx * .05, -ar.vy * .05);
  }
};
C.drawWorld = () => { dw && dw(); const p = player; if (p.windN > 0) for (let i = 0; i < p.windN; i++) { const a = timer * 4 + i * TAU / p.windN; g.fillStyle = `rgb(${GL})`; g.beginPath(); g.ellipse(p.x + p.w / 2 + Math.cos(a) * 28, p.y + p.h / 2 + Math.sin(a) * 12, 5, 2, a, 0, TAU); g.fill(); } };
C.desc = '擦彈後接下來 3 支箭會轉彎追 Boss、傷害 2';
})();
