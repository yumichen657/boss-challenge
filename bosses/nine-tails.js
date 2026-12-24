// =====================================================================
// Boss：九尾・玉藻（nine-tails）—— 第 12 關
// 機制「尾數」：身後 9 條尾巴＝出大招的本錢。尾掃、魅惑波用 1 條，狐火柱、幻影突用 2 條，九尾天狐用 4 條；
//   尾巴每 3.2 秒（第二階段 2.6 秒）長回 1 條。尾巴用光 → 「力竭」倒地 4.5 秒，這段時間受到的傷害 ×1.5，起來後 9 條長回來。
//   黃光彈刀成功會再打斷 2 條尾巴 → 越會彈刀，越快把牠打到力竭。
// 招式（前搖只用動作表現）：
//   尾掃・低：尾巴壓低拖在地上 → 貼地橫掃（跳）    尾掃・高：尾巴高高舉起 → 頭上橫掃（不要跳）
//   狐火柱：尾巴裡飛出一排狐火停在空中 → 從牠身邊往外一根一根落成火柱（看狐火停在哪就躲到兩根中間）；第二階段補一排落在剛才的空隙
//   幻影突：分出四隻（第二階段五隻）影子狐狸（打不到），停在場邊發亮後一隻一隻衝過整個場地：貼地跑的（跳）、在半空飛的（不要跳）
//   魅惑波：地上滾過來的粉紅月牙（跳）           狐步：爪子突進（可以彈刀）
//   九尾天狐（第二階段）：飛到半空，九條尾巴各射出一道光，像扇子一樣慢慢轉 → 站在兩道光中間跟著轉
// =====================================================================
(() => {
const WINDUP = { sweepLo: .62, sweepHi: .62, fire: .7, phantom: .66, charm: .55, lunge: .5, tenko: 1.0 };
const RECOVER = { sweepLo: .5, sweepHi: .5, fire: .45, phantom: .45, charm: .38, lunge: .65, tenko: .8 };
const COST = { sweepLo: 1, sweepHi: 1, fire: 2, phantom: 2, charm: 1, lunge: 0, tenko: 4 };
const CHAIN = [.62, .82];
const TAILS = 9, REGROW = [3.2, 2.6], SPENT = 4.5;
const FOX = '255,176,90', FIRE = '140,205,255', PINK = '255,120,190';
const PK = () => boss.phase === 2 ? .8 : 1;
const P2 = () => boss.phase === 2;
const ATTACKS1 = ['sweepLo', 'sweepHi', 'fire', 'phantom', 'charm', 'lunge'];
const ATTACKS2 = ['sweepLo', 'sweepHi', 'fire', 'phantom', 'charm', 'lunge', 'tenko', 'tenko'];
const cx = () => boss.x + boss.w / 2, cy = () => boss.y + boss.h * .45;
const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2;
function segDist(px, py, x0, y0, x1, y1) { const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1, t = clamp(((px - x0) * dx + (py - y0) * dy) / L2, 0, 1); return Math.hypot(px - x0 - dx * t, py - y0 - dy * t); }

function pickAttack() {
  const b = boss, list = (P2() ? ATTACKS2 : ATTACKS1).filter(a => a !== b.last && !(a === 'tenko' && b.tenkoCd > 0));
  const F = window.__forceAtk;                              // 測試用：自動遊玩可以指定前幾招
  if (F && (b.fI || 0) < F.length) { b.fI = (b.fI || 0) + 1; return b.last = F[b.fI - 1]; }
  return b.last = list[Math.floor(Math.random() * list.length)];
}
function startAtk() {
  const b = boss, a = pickAttack();
  b.atk = a; b.face = pcx() > cx() ? 1 : -1;
  if (a === 'tenko') { b.tenkoCd = 14; setBoss('tenko_rise', .6); b.fromX = b.x; b.fromY = b.y; return; }
  setBoss('tele_' + a, WINDUP[a] * PK());
}
function spend(a) { const b = boss; b.tails = Math.max(0, b.tails - Math.min(b.tails, COST[a] || 0)); }
function recover(a) {
  const b = boss;
  if (b.tails <= 0) { goSpent(); return; }
  setBoss('recover', RECOVER[a] * PK());
}
function goSpent() {
  const b = boss; setBoss('spent', SPENT); b.vx = 0; b.y = GROUND - b.h; shake = 10; SFX.slam();
  texts.push({ x: cx(), y: b.y - 30, t: 1.4, m: 1.4, s: '力竭！', col: '255,214,140', big: true });
  for (let i = 0; i < 18; i++) parts.push({ x: cx() + rand(-60, 60), y: b.y + rand(20, b.h), vx: rand(-40, 40), vy: rand(-140, -60), life: 1, max: 1, c: FOX, r: rand(2, 4) });
}

function update(dt) {
  const b = boss, p = player;
  b.flash -= dt; b.t -= dt;
  b.tenkoCd = Math.max(0, (b.tenkoCd || 0) - dt);
  b.sway += dt;
  b.arm += ((b.armT ?? 0) - b.arm) * Math.min(1, dt * 10);
  b.armT = 0; b.tailPose = 0;                                // 每格重新決定姿勢
  if (b.st !== 'spent' && b.st !== 'dead' && b.tails < TAILS) {   // 尾巴慢慢長回來
    b.regrow += dt;
    if (b.regrow >= REGROW[P2() ? 1 : 0]) { b.regrow = 0; b.tails++; flare(cx() - b.face * 40, b.y + 40, 40, FOX, .2); }
  }
  const toP = pcx() - cx(), faceP = () => { b.face = toP > 0 ? 1 : -1; };
  if (b.st.startsWith('tele') && !b.sub) { b.sub = 1; SFX.windup(b.tMax); }

  switch (b.st) {
    case 'intro': if (b.t <= 0) setBoss('idle', .4); break;
    case 'idle':
      faceP();
      if (b.tails <= 0) { goSpent(); break; }
      if (b.t <= 0) setBoss('walk', rand(.15, .35));
      break;
    case 'walk': {                                             // 飄著移動，保持中距離（約 260）
      faceP();
      const want = Math.abs(toP) > 300 ? 1 : Math.abs(toP) < 200 ? -1 : 0;
      b.x = clamp(b.x + b.face * want * (P2() ? 210 : 170) * dt, 20, VW - 20 - b.w);
      if (b.t <= 0) startAtk();
      break;
    }

    // ---- 尾掃：低（尾巴拖地，跳）／高（尾巴舉高，不要跳） ----
    case 'tele_sweepLo': case 'tele_sweepHi': {
      const hi = b.st === 'tele_sweepHi';
      b.tailPose = hi ? 2 : -1; b.armT = hi ? .8 : -.4;
      if (b.t <= 0) { b.hi = hi; spend(hi ? 'sweepHi' : 'sweepLo'); setBoss('sweep', .38); SFX.dash(); shake = 5; }
      break;
    }
    case 'sweep': {
      b.tailPose = b.hi ? 2.5 : -1.5; b.armT = b.hi ? 1 : -.6;
      const k = 1 - b.t / b.tMax, front = cx() + b.face * (120 + 900 * k);
      b.sw = { x0: front - b.face * 240, x1: front, hi: b.hi };
      const box = b.hi ? { x: Math.min(b.sw.x0, b.sw.x1), y: GROUND - 220, w: 240, h: 100 } : { x: Math.min(b.sw.x0, b.sw.x1), y: GROUND - 78, w: 240, h: 78 };
      if (hitBox(p, box)) hurtPlayer(1, front);
      if (Math.random() < .7) parts.push({ x: front, y: b.hi ? GROUND - rand(120, 220) : GROUND - rand(0, 70), vx: b.face * rand(60, 200), vy: rand(-60, 20), life: .4, max: .4, c: FOX, r: rand(2, 4) });
      if (b.t <= 0) { b.sw = null; recover(b.hi ? 'sweepHi' : 'sweepLo'); }
      break;
    }

    // ---- 狐火柱：狐火停在空中 → 從近到遠落成火柱 ----
    case 'tele_fire': b.armT = 1; b.tailPose = 1; if (b.t <= 0) { spend('fire'); castFire(pcx(), 0); if (P2()) b.fire2 = .75; setBoss('fire_cast', P2() ? 1.1 : .6); } break;
    case 'fire_cast':
      b.armT = 1; b.tailPose = 1;
      if (b.fire2 > 0 && (b.fire2 -= dt) <= 0) castFire(b.fireX0 + 150, .05);
      if (b.t <= 0) recover('fire');
      break;

    // ---- 幻影突：三隻影子狐狸一隻一隻衝過場地 ----
    case 'tele_phantom': b.armT = .6; b.tailPose = 1; if (b.t <= 0) { spend('phantom'); castPhantom(); setBoss('phantom_wait', P2() ? 3.2 : 2.8); } break;
    case 'phantom_wait': b.armT = .3; b.tailPose = .5; if (b.t <= 0 || !hazards.some(h => h.type === 'fox')) recover('phantom'); break;

    // ---- 魅惑波：粉紅月牙貼地滾過來 ----
    case 'tele_charm': faceP(); b.armT = .5; if (b.t <= 0) {
      spend('charm');
      hazards.push({ type: 'charm', x: cx() + b.face * 50, dir: b.face, sp: P2() ? 520 : 460, h: 64, t: 0 });
      hazards.push({ type: 'charm', x: cx() + b.face * 50, dir: b.face, sp: P2() ? 520 : 460, h: 64, t: 0, delay: P2() ? .45 : .6 });
      SFX.swing('n2'); recover('charm');
    } break;

    // ---- 狐步：爪子突進（可以彈刀） ----
    case 'tele_lunge': faceP(); b.armT = -.8; if (b.t <= 0) { setBoss('lunge_go', .22); b.vx = b.face * 1900; SFX.dash(); } break;
    case 'lunge_go': {
      b.armT = 1.2; b.x = clamp(b.x + b.vx * dt, 20, VW - 20 - b.w);
      const claw = { x: b.face > 0 ? b.x + b.w - 20 : b.x - 70, y: b.y + 40, w: 90, h: 110 };
      if (hitBox(p, claw)) hurtPlayer(1, cx());
      if (b.t <= 0) { b.vx = 0; recover('lunge'); }
      break;
    }

    // ---- 九尾天狐（第二階段）：飛到半空，九道光像扇子一樣轉 ----
    case 'tenko_rise': {
      const k = EASE.out(1 - b.t / b.tMax), tx = VW / 2 - b.w / 2, ty = 90;
      b.x = b.fromX + (tx - b.fromX) * k; b.y = b.fromY + (ty - b.fromY) * k; b.tailPose = 3; b.armT = 1;
      if (b.t <= 0) { spend('tenko'); b.beamA = rand(0, PI / 9); b.beamW = (Math.random() < .5 ? -1 : 1) * .2; setBoss('tele_tenko', WINDUP.tenko * PK()); }
      break;
    }
    case 'tele_tenko': b.tailPose = 3; b.armT = 1; if (b.t <= 0) { setBoss('tenko', 2.6); shake = 8; SFX.roar(); } break;
    case 'tenko': {
      b.tailPose = 3; b.armT = 1.2;
      b.beamA += b.beamW * dt;
      if (b.t < 1.3 && !b.flipped && P2()) { b.flipped = true; b.beamW = -b.beamW; }   // 中途反轉一次（看得到光在轉向）
      const ox = cx(), oy = b.y + 60;
      for (const a of beamAngles(b)) {
        const x1 = ox + Math.cos(a) * 1700, y1 = oy + Math.sin(a) * 1700;
        const d = Math.min(segDist(pcx(), p.y + 6, ox, oy, x1, y1), segDist(pcx(), pcy(), ox, oy, x1, y1), segDist(pcx(), p.y + p.h - 6, ox, oy, x1, y1));
        if (nearD(d, 24 + 12)) { hurtPlayer(1, ox); break; }
      }
      if (b.t <= 0) { b.flipped = false; setBoss('tenko_end', .5); b.fromX = b.x; b.fromY = b.y; }
      break;
    }
    case 'tenko_end': {
      const k = EASE.out(1 - b.t / b.tMax);
      b.y = b.fromY + (GROUND - b.h - b.fromY) * k; b.tailPose = 1;
      if (b.t <= 0) { b.y = GROUND - b.h; recover('tenko'); }
      break;
    }

    case 'recover': b.armT = -.2; if (b.t <= 0) { if (b.tails <= 0) goSpent(); else if (Math.random() < CHAIN[P2() ? 1 : 0]) startAtk(); else setBoss('idle', P2() ? .15 : .3); } break;
    case 'spent':                                             // 力竭：倒在地上，尾巴全部垂下
      b.tailPose = -2; b.armT = -1;
      if (Math.random() < dt * 8) parts.push({ x: cx() + rand(-50, 50), y: b.y + rand(40, b.h), vx: rand(-20, 20), vy: rand(-60, -30), life: .8, max: .8, c: FOX, r: rand(2, 3), puff: 1 });
      if (b.t <= 0) { b.tails = TAILS; b.regrow = 0; for (let i = 0; i < 3; i++) ring(cx(), cy(), FOX, i * .1); SFX.roar(); setBoss('idle', .3); }
      break;
    case 'roar':
      b.armT = 1; b.tailPose = 3; shake = Math.max(shake, 5);
      if (b.t < 1.3 && !b.sub2) { b.sub2 = 1; p.vx = (toP > 0 ? 1 : -1) * 520; p.vy = -300; p.ground = false; for (let i = 0; i < 3; i++) ring(cx(), cy(), PINK, i * .15); }
      if (b.t <= 0) { b.tails = TAILS; setBoss('idle', .2); }
      break;
    case 'dead': b.tailPose = -2; if (Math.random() < .5) parts.push({ x: cx() + rand(-60, 60), y: b.y + rand(0, b.h), vx: rand(-60, 60), vy: rand(-160, -40), life: .9, max: .9, c: FOX, r: rand(2, 4) }); break;
  }
  if (!['tenko_rise', 'tele_tenko', 'tenko', 'tenko_end', 'dead'].includes(b.st)) b.y = GROUND - b.h;

  // 平常碰到身體只會被推開
  const body = { x: b.x + 18, y: b.y + 30, w: b.w - 36, h: b.h - 30 };
  if (overlap(p, body) && !['dead', 'intro', 'spent', 'tenko', 'tele_tenko', 'tenko_rise', 'tenko_end'].includes(b.st) && p.dashT <= 0 && p.y + p.h > b.y + 50) {
    if (pcx() < cx()) p.x = Math.min(p.x, body.x - p.w); else p.x = Math.max(p.x, body.x + body.w);
    p.x = clamp(p.x, 8, VW - 8 - p.w);
  }
}
function beamAngles(b) {                                     // 九道光：往下半圈平均分開（每道差 20 度），整組慢慢轉
  const out = [];
  for (let i = 0; i < 9; i++) { let a = (b.beamA + i * PI / 9) % PI; if (a < 0) a += PI; out.push(a); }
  return out;
}

// 狐火：從尾巴飛出去停在空中，再從近到遠落下成火柱（每根寬 100，兩根之間空 200）
function castFire(px, delay0) {
  const b = boss, xs = [];
  const x0 = px; b.fireX0 = x0;
  for (let k = -5; k <= 5; k++) { const x = x0 + k * 300; if (x > 40 && x < VW - 40) xs.push(x); }
  xs.sort((u, v) => Math.abs(u - cx()) - Math.abs(v - cx()));
  xs.forEach((x, i) => hazards.push({ type: 'orb', x: cx() - b.face * 30, y: b.y + 50, sx: cx() - b.face * 30, sy: b.y + 50, tx: x, ty: 170, t: 0, fly: .35, warn: .8 + delay0 + i * .09 }));
  SFX.charge();
}
// 幻影突：三隻影子狐狸，從牠身上飛到場邊，發亮後一隻一隻衝過去（貼地跑＝跳過；半空飛＝站著別跳）
function castPhantom() {
  const b = boss, n = P2() ? 5 : 4, lanes = [], gap = P2() ? .48 : .55;
  for (let i = 0; i < n; i++) lanes.push(Math.random() < .5 ? 'lo' : 'hi');
  if (lanes.every(l => l === lanes[0])) lanes[1] = lanes[0] === 'lo' ? 'hi' : 'lo';   // 至少一高一低
  lanes.forEach((lane, i) => {
    const side = i % 2 === 0 ? (pcx() < VW / 2 ? 1 : -1) : (pcx() < VW / 2 ? -1 : 1);   // 從你那一邊的對面先衝過來
    const sx = side > 0 ? VW + 40 : -40;
    hazards.push({ type: 'fox', lane, dir: side > 0 ? -1 : 1, x: cx(), y: b.y + 60, fx: cx(), fy: b.y + 60, ex: sx - (side > 0 ? 60 : -60), t: 0, fly: .4, wait: .45 + i * gap, sp: P2() ? 1250 : 1100 });
  });
  burst(cx(), cy(), 12); SFX.blink();
}
function burst(x, y, n) { spark(x, y, n, FOX, 500, PI); }
const FOXY = { lo: GROUND - 34, hi: GROUND - 190 };

function hzBox(h) {
  if (h.type === 'pillar') return h.act > 0 ? { x: h.x - 50, y: 0, w: 100, h: GROUND } : null;
  if (h.type === 'fox' && h.go) return h.lane === 'lo' ? { x: h.x - 44, y: GROUND - 62, w: 88, h: 62 } : { x: h.x - 46, y: GROUND - 228, w: 92, h: 76 };
  if (h.type === 'charm' && !(h.delay > 0)) return { x: h.x - 22, y: GROUND - h.h, w: 44, h: h.h };
  return null;
}
function updateHazards(dt) {
  for (const h of hazards) {
    if (h.dead) continue;
    if (h.type === 'orb') {
      h.t += dt;
      const k = Math.min(1, h.t / h.fly), e = EASE.out(k);
      h.x = h.sx + (h.tx - h.sx) * e; h.y = h.sy + (h.ty - h.sy) * e - Math.sin(k * PI) * 60;
      if (h.t >= h.warn) { h.dead = true; hazards.push({ type: 'pillar', x: h.tx, act: .32, life: .5 }); shake = Math.max(shake, 4); if (Math.random() < .5) SFX.slam(); }
    } else if (h.type === 'pillar') {
      h.act -= dt; h.life -= dt;
      if (h.act > 0 && Math.random() < .9) parts.push({ x: h.x + rand(-40, 40), y: GROUND - rand(0, 500), vx: rand(-30, 30), vy: rand(-300, -120), life: .4, max: .4, c: FIRE, r: rand(2, 5) });
      if (h.life <= 0) h.dead = true;
    } else if (h.type === 'fox') {
      h.t += dt;
      if (!h.go) {
        const k = Math.min(1, h.t / h.fly), e = EASE.out(k);
        h.x = h.fx + (h.ex - h.fx) * e; h.y = h.fy + (FOXY[h.lane] - h.fy) * e;
        if (h.t >= h.fly + h.wait) { h.go = true; SFX.dash(); }
      } else {
        h.x += h.dir * h.sp * dt; h.y = FOXY[h.lane];
        if (Math.random() < .8) parts.push({ x: h.x - h.dir * 40, y: h.y + rand(-20, 20), vx: -h.dir * rand(40, 120), vy: rand(-40, 40), life: .35, max: .35, c: FOX, r: rand(2, 4) });
        if (h.x < -120 || h.x > VW + 120) h.dead = true;
      }
    } else if (h.type === 'charm') {
      if (h.delay > 0) { h.delay -= dt; continue; }
      h.t += dt; h.x += h.dir * h.sp * dt;
      if (h.x < -40 || h.x > VW + 40) h.dead = true;
    }
    const box = hzBox(h);
    if (box && hitBox(player, box)) hurtPlayer(1, h.x);
  }
  hazards = hazards.filter(h => !h.dead);
}

// ---------------------------------------------------------------------
// 繪圖
// ---------------------------------------------------------------------
function drawTail(i, n, b, fade) {                          // 一條尾巴：從腰後長出、彎彎的、越到尾端越粗再收尖，尾端白色
  const pose = b.tailPose, sw = Math.sin(b.sway * 2.2 + i * .7) * .12;
  const spread = (i - (n - 1) / 2) / ((n - 1) / 2 || 1);         // -1 ～ 1
  let a = -PI / 2 - .9 - spread * .9 + sw;                       // 平常：往後上方像扇子張開
  if (pose >= 2) a = -PI / 2 - spread * 1.1 + sw;                // 舉高
  if (pose >= 3) a = -PI / 2 - spread * 1.45 + sw;               // 九尾全開
  if (pose < 0) a = PI - .25 - spread * .25 + sw * .5;           // 壓低拖地
  if (pose <= -2) a = PI - .05 + spread * .15;                   // 力竭：全部垂在地上
  const L = (pose >= 3 ? 150 : 125) + (i % 3) * 8, bx = -18, by = -96;
  const mx = bx + Math.cos(a + .35) * L * .55, my = by + Math.sin(a + .35) * L * .55, ex = bx + Math.cos(a) * L, ey = by + Math.sin(a) * L;
  g.globalAlpha = fade;
  g.strokeStyle = b.flash > 0 ? '#fff' : '#e8913f'; g.lineWidth = 20; g.lineCap = 'round';
  g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(mx, my, ex, ey); g.stroke();
  g.strokeStyle = '#ffd29a'; g.lineWidth = 9; g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(mx, my, ex, ey); g.stroke();
  g.fillStyle = '#fff8ec'; g.beginPath(); g.arc(ex, ey, 12, 0, TAU); g.fill();
  g.globalAlpha = 1;
}
function draw() {
  const b = boss, spent = b.st === 'spent';
  if (b.st === 'dead' && b.t < 1.6) g.globalAlpha = Math.max(0, b.t / 1.6);
  // 九尾天狐：九道光（前搖時是細細的預告線）
  if (b.st === 'tele_tenko' || b.st === 'tenko') {
    const ox = cx(), oy = b.y + 60, on = b.st === 'tenko';
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const a of beamAngles(b)) {
      const x1 = ox + Math.cos(a) * 1700, y1 = oy + Math.sin(a) * 1700;
      if (on) {
        g.strokeStyle = `rgba(${FOX},.35)`; g.lineWidth = 56; g.beginPath(); g.moveTo(ox, oy); g.lineTo(x1, y1); g.stroke();
        g.strokeStyle = 'rgba(255,240,210,.9)'; g.lineWidth = 18; g.beginPath(); g.moveTo(ox, oy); g.lineTo(x1, y1); g.stroke();
      } else {
        const k = 1 - b.t / b.tMax;
        g.strokeStyle = `rgba(${FOX},${.15 + .35 * k})`; g.lineWidth = 3 + 6 * k; g.beginPath(); g.moveTo(ox, oy); g.lineTo(x1, y1); g.stroke();
      }
    }
    g.restore();
  }
  // 尾掃：大尾巴掃過的光弧
  if (b.sw) {
    const y = b.sw.hi ? GROUND - 170 : GROUND - 40, x0 = b.sw.x0, x1 = b.sw.x1;
    g.save(); g.globalCompositeOperation = 'lighter';
    const gr = g.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, `rgba(${FOX},0)`); gr.addColorStop(1, `rgba(${FOX},.85)`);
    g.fillStyle = gr; g.beginPath(); g.ellipse((x0 + x1) / 2, y, Math.abs(x1 - x0) / 2, b.sw.hi ? 48 : 38, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,248,230,.9)'; g.beginPath(); g.arc(x1, y, 26, 0, TAU); g.fill();
    g.restore();
  }
  const tele = b.st.startsWith('tele'), k = tele ? clamp(1 - b.t / b.tMax, 0, 1) : 0;
  g.save(); g.translate(cx(), b.y + b.h); g.scale(b.face, 1);
  if (spent) { g.translate(0, 0); g.rotate(-.08); g.scale(1, .82); }
  if (tele) g.rotate(-.06 * k);
  // 尾巴（在身體後面）：用掉的尾巴只剩淡淡的影子
  const n = TAILS;
  for (let i = 0; i < n; i++) drawTail(i, n, b, i < b.tails ? 1 : .12);
  const wf = b.flash > 0 ? '#ffffff' : null;
  // 和服：白色長袍、紅色腰帶、寬袖
  g.fillStyle = wf || '#f4efe6';
  g.beginPath(); g.moveTo(-34, 0); g.lineTo(-24, -120); g.lineTo(24, -120); g.lineTo(38, 0); g.closePath(); g.fill();
  g.fillStyle = wf || '#c8323c'; g.fillRect(-27, -92, 54, 16);
  g.fillStyle = wf || '#e9b04b'; g.fillRect(-27, -84, 54, 3);
  g.strokeStyle = 'rgba(200,50,60,.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-4, -120); g.lineTo(6, 0); g.stroke();
  // 袖子（手臂）：b.arm 1＝舉起、-1＝壓低
  const arm = b.arm;
  g.fillStyle = wf || '#ffffff';
  g.save(); g.translate(18, -112); g.rotate(.6 - arm * 1.2); g.beginPath(); g.moveTo(-8, 0); g.lineTo(16, 0); g.lineTo(26, 62); g.lineTo(-4, 58); g.closePath(); g.fill();
  g.fillStyle = '#c8323c'; g.fillRect(-4, 54, 30, 6); g.fillStyle = '#ffe7cf'; g.beginPath(); g.arc(12, 66, 6, 0, TAU); g.fill(); g.restore();
  g.fillStyle = wf || '#ece6db';
  g.save(); g.translate(-18, -112); g.rotate(-.5 + arm * .7); g.beginPath(); g.moveTo(-16, 0); g.lineTo(8, 0); g.lineTo(4, 58); g.lineTo(-26, 62); g.closePath(); g.fill(); g.restore();
  // 頭：黑色長髮、白色狐面、耳朵
  g.fillStyle = '#1a1420'; g.beginPath(); g.moveTo(-20, -150); g.quadraticCurveTo(-34, -110, -26, -70); g.lineTo(-10, -112); g.closePath(); g.fill();
  g.fillStyle = wf || '#fbf7f0'; g.beginPath(); g.ellipse(0, -142, 17, 20, 0, 0, TAU); g.fill();
  g.beginPath(); g.moveTo(8, -140); g.lineTo(26, -132); g.lineTo(8, -128); g.closePath(); g.fill();   // 狐面的鼻尖
  g.fillStyle = '#1a1420'; g.beginPath(); g.moveTo(-17, -150); g.quadraticCurveTo(0, -170, 17, -150); g.lineTo(14, -158); g.quadraticCurveTo(0, -166, -14, -158); g.closePath(); g.fill();
  for (const s of [-1, 1]) { g.fillStyle = wf || '#fbf7f0'; g.beginPath(); g.moveTo(s * 6, -158); g.lineTo(s * 16, -186); g.lineTo(s * 18, -154); g.closePath(); g.fill(); g.fillStyle = '#e8913f'; g.beginPath(); g.moveTo(s * 9, -160); g.lineTo(s * 15, -178); g.lineTo(s * 16, -158); g.closePath(); g.fill(); }
  const eye = spent ? .2 : tele ? .6 + .4 * k : .5;
  g.strokeStyle = `rgba(200,40,60,${.6 + .4 * eye})`; g.lineWidth = 3; g.beginPath(); g.moveTo(2, -146); g.lineTo(12, -149); g.moveTo(-10, -146); g.lineTo(-4, -148); g.stroke();
  g.fillStyle = '#c8323c'; g.beginPath(); g.arc(0, -132, 2.5, 0, TAU); g.fill();
  g.restore(); g.globalAlpha = 1;
  // 狐火在手上（狐火柱的前搖：手舉高、手心的藍火越來越大）
  if (b.st === 'tele_fire' || b.st === 'fire_cast') glowDot(cx() + b.face * 26, b.y + 30, 30 + 30 * k, [[0, '255,255,255', .9], [.35, FIRE, .7], [1, FIRE, 0]]);
  if (b.st === 'tele_charm') glowDot(cx() + b.face * 30, b.y + 70, 26 + 20 * k, [[0, '255,255,255', .8], [.4, PINK, .6], [1, PINK, 0]]);
  if (spent) for (let i = 0; i < 3; i++) { const a = timer * 5 + i * 2.1; g.fillStyle = '#ffe48a'; g.beginPath(); g.arc(cx() + Math.cos(a) * 30, b.y + 30 + Math.sin(a) * 8, 4, 0, TAU); g.fill(); }
}

function drawFox(h) {                                        // 影子狐狸：半透明橘紅色，跑的時候拉出殘影
  const y = h.y, dir = h.dir, go = h.go;
  const glow = go ? 1 : Math.min(1, Math.max(0, (h.t - h.fly) / Math.max(.01, h.wait)));
  g.save(); g.translate(h.x, y); g.scale(dir, 1);
  if (go) { g.globalAlpha = .25; g.translate(-60, 0); foxShape(h.lane); g.translate(30, 0); g.globalAlpha = .45; foxShape(h.lane); g.translate(30, 0); }
  g.globalAlpha = .9; foxShape(h.lane, glow);
  g.restore(); g.globalAlpha = 1;
}
function foxShape(lane, glow = 1) {
  g.fillStyle = `rgba(255,${130 + 60 * glow},${80 + 40 * glow},.95)`;
  g.beginPath(); g.ellipse(0, 0, 46, 20, 0, 0, TAU); g.fill();            // 身體
  g.beginPath(); g.moveTo(34, -8); g.lineTo(62, -4); g.lineTo(36, 10); g.closePath(); g.fill();   // 頭
  g.beginPath(); g.moveTo(40, -10); g.lineTo(46, -30); g.lineTo(52, -8); g.closePath(); g.fill();   // 耳朵
  g.beginPath(); g.moveTo(-40, -4); g.quadraticCurveTo(-80, -40, -96, -10); g.quadraticCurveTo(-70, -10, -40, 8); g.closePath(); g.fill();   // 尾巴
  g.strokeStyle = 'rgba(255,240,220,.9)'; g.lineWidth = 3;
  if (lane === 'lo') { g.beginPath(); g.moveTo(-20, 16); g.lineTo(-30, 32); g.moveTo(22, 16); g.lineTo(32, 32); g.stroke(); }    // 跑的腳
  else { g.beginPath(); g.moveTo(-20, 14); g.lineTo(-40, 22); g.moveTo(22, 14); g.lineTo(2, 22); g.stroke(); }                   // 飛的時候腳往後收
  g.fillStyle = '#fff'; g.beginPath(); g.arc(50, -4, 3, 0, TAU); g.fill();
}
function drawHazards() {
  for (const h of hazards) {
    if (h.type === 'orb') {                                   // 狐火：藍白色火球，地上有一條淡淡的落點
      const a = .25 + .25 * Math.sin(timer * 20);
      if (h.t > h.fly) { g.fillStyle = `rgba(${FIRE},${a})`; g.fillRect(h.tx - 50, GROUND - 4, 100, 6); g.fillStyle = `rgba(${FIRE},${a * .25})`; g.fillRect(h.tx - 3, h.y, 6, GROUND - h.y); }
      glowDot(h.x, h.y, 34, [[0, '255,255,255', 1], [.3, FIRE, .8], [1, FIRE, 0]]);
    } else if (h.type === 'pillar') {                         // 火柱：從天上直貫地面
      const k = clamp(h.life / .5, 0, 1);
      g.save(); g.globalCompositeOperation = 'lighter';
      const gr = g.createLinearGradient(h.x - 60, 0, h.x + 60, 0);
      gr.addColorStop(0, `rgba(${FIRE},0)`); gr.addColorStop(.3, `rgba(${FIRE},${.7 * k})`); gr.addColorStop(.5, `rgba(255,255,255,${.9 * k})`); gr.addColorStop(.7, `rgba(${FIRE},${.7 * k})`); gr.addColorStop(1, `rgba(${FIRE},0)`);
      g.fillStyle = gr; g.fillRect(h.x - 60, 0, 120, GROUND);
      g.restore();
    } else if (h.type === 'fox') drawFox(h);
    else if (h.type === 'charm' && !(h.delay > 0)) {          // 魅惑波：貼地滾動的粉紅月牙
      g.save(); g.translate(h.x, GROUND - h.h / 2); g.scale(h.dir, 1); g.globalCompositeOperation = 'lighter';
      g.fillStyle = `rgba(${PINK},.85)`; g.beginPath(); g.arc(0, 0, h.h / 2, -PI / 2, PI / 2); g.arc(-10, 0, h.h / 2 - 6, PI / 2, -PI / 2, true); g.fill();
      g.fillStyle = 'rgba(255,230,245,.9)'; g.beginPath(); g.arc(0, 0, h.h / 2 - 4, -1, 1); g.arc(-6, 0, h.h / 2 - 10, 1, -1, true); g.fill();
      g.restore();
    }
  }
}

function paintBG(c) {                                        // 夜晚的神社：紫色夜空、大滿月、遠處鳥居、兩排燈籠
  let gr = c.createLinearGradient(0, 0, 0, GROUND);
  gr.addColorStop(0, '#1b1030'); gr.addColorStop(.6, '#3a1d45'); gr.addColorStop(1, '#5a2a4a');
  c.fillStyle = gr; c.fillRect(0, 0, VW, VH);
  const mg = c.createRadialGradient(1080, 170, 20, 1080, 170, 260); mg.addColorStop(0, 'rgba(255,236,210,.95)'); mg.addColorStop(.35, 'rgba(255,220,190,.5)'); mg.addColorStop(1, 'rgba(255,200,170,0)');
  c.fillStyle = mg; c.fillRect(800, 0, 560, 440);
  c.fillStyle = '#fff1df'; c.beginPath(); c.arc(1080, 170, 92, 0, TAU); c.fill();
  c.fillStyle = 'rgba(30,14,40,.55)';                                // 遠山
  c.beginPath(); c.moveTo(0, GROUND); for (let x = 0; x <= VW; x += 30) c.lineTo(x, 520 - Math.abs(Math.sin(x / 300)) * 120 - Math.sin(x / 90) * 14); c.lineTo(VW, GROUND); c.fill();
  const torii = (x, s, col) => {                                     // 鳥居
    c.fillStyle = col; c.fillRect(x - 70 * s, GROUND - 240 * s, 14 * s, 240 * s); c.fillRect(x + 56 * s, GROUND - 240 * s, 14 * s, 240 * s);
    c.fillRect(x - 96 * s, GROUND - 250 * s, 192 * s, 16 * s); c.fillRect(x - 80 * s, GROUND - 212 * s, 160 * s, 11 * s);
  };
  torii(260, 1.3, 'rgba(120,30,45,.75)'); torii(720, .8, 'rgba(90,25,40,.6)'); torii(1200, 1.1, 'rgba(110,28,44,.7)');
  for (let i = 0; i < 12; i++) {                                     // 燈籠
    const x = 60 + i * 120, y = GROUND - 90;
    c.fillStyle = 'rgba(40,20,30,.8)'; c.fillRect(x - 2, y, 4, 90);
    const lg = c.createRadialGradient(x, y - 14, 2, x, y - 14, 46); lg.addColorStop(0, 'rgba(255,190,120,.55)'); lg.addColorStop(1, 'rgba(255,160,90,0)');
    c.fillStyle = lg; c.fillRect(x - 46, y - 60, 92, 92);
    c.fillStyle = '#e8873f'; c.fillRect(x - 11, y - 28, 22, 28); c.fillStyle = '#3a1a20'; c.fillRect(x - 12, y - 30, 24, 4); c.fillRect(x - 12, y - 2, 24, 4);
  }
  gr = c.createLinearGradient(0, GROUND, 0, VH); gr.addColorStop(0, '#4a2a3a'); gr.addColorStop(1, '#22121c');
  c.fillStyle = gr; c.fillRect(0, GROUND, VW, VH - GROUND);
  c.fillStyle = 'rgba(255,200,150,.25)'; c.fillRect(0, GROUND, VW, 3);
}
function drawBack() {                                         // 飄落的櫻花瓣
  for (let i = 0; i < 16; i++) {
    const y = (i * 97 + timer * (22 + i % 4 * 6)) % VH, x = (i * 211.7 + timer * 18) % VW + Math.sin(timer * .8 + i) * 24;
    g.fillStyle = `rgba(255,190,215,${.25 + (i % 3) * .1})`; g.beginPath(); g.ellipse(x, y, 4, 2.4, timer + i, 0, TAU); g.fill();
  }
}

function onDamage(b) {
  if (b.hp <= b.maxHp / 2 && b.phase === 1) { b.phase = 2; b.sw = null; setBoss('roar', 1.6); b.y = GROUND - b.h; hazards = hazards.filter(h => h.type === 'charm'); SFX.roar(); }
}
function create() {
  return { x: 1060, y: GROUND - 190, w: 100, h: 190, vx: 0, vy: 0, face: -1, hp: 360, maxHp: 360, phase: 1,
    st: 'intro', t: 1.2, flash: 0, last: '', arm: 0, tails: TAILS, regrow: 0, sway: 0, tailPose: 0 };
}

BOSSES['nine-tails'] = {
  deflect: dfl({ tele: ['tele_lunge', 'tele_sweepLo', 'tele_sweepHi'], atk: ['lunge_go', 'sweep'],
    rest: b => { b.sw = null; b.vx = 0; b.tails = Math.max(0, b.tails - 2); b.y = GROUND - b.h; setBoss('idle', .5); texts.push({ x: cx(), y: b.y - 20, t: 1, m: 1, s: '尾巴 −2', col: FOX }); } }),
  name: '九尾・玉藻', name2: '九尾・天狐',
  create, update, updateHazards, draw, drawHazards, hzBox, onDamage,
  paintBG, drawBack, noSnow: true, band: ['#4a2a3a', '#22121c'],
  dmgMul: b => b.st === 'spent' ? 1.5 : 1,
  status: b => b.st === 'spent' ? '力竭！傷害 ×1.5' : `尾巴 ${b.tails} / ${TAILS}`,
  debug: { go: a => { startAttackDebug(a); } },
  hint: b => b.phase === 2
    ? '提示：九尾天狐的九道光會慢慢轉，站在兩道光中間跟著走；尾巴用光牠就會力竭倒地'
    : '提示：尾巴壓低拖地＝貼地橫掃（跳），尾巴舉高＝頭上橫掃（別跳）；看狐火停在哪，就躲到兩根火柱中間'
};
function startAttackDebug(a) { const b = boss; b.atk = a; b.face = pcx() > cx() ? 1 : -1; if (a === 'tenko') { b.fromX = b.x; b.fromY = b.y; setBoss('tenko_rise', .6); } else setBoss('tele_' + a, WINDUP[a] * PK()); }
})();
