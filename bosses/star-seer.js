// =====================================================================
// Boss：星宿占師（star-seer）—— 第 22 關
// 披著深藍星斗長袍、浮在半空的占星師，手上拿著一顆星盤（渾天儀）。
// 機制「星圖」：牠把星星從星盤彈到空中，一顆一顆停在你身邊（五到七顆），再照順序把星星連成星座 ——
//   每一條連線先出現細細的線（0.5 秒），接著變成光束（0.2 秒）。連線一條一條來，要看清楚下一條會連到哪裡。
//   連完的星座會留在天上 1 秒，然後化成流星砸向每顆星正下方的地面（看星星在哪就躲開）。
// 招式（前搖只用動作表現；每一招都從牠身上出來）：
//   星圖：星盤舉高、星星一顆一顆彈出去（五顆，第二階段七顆）→ 依序連線（第二階段更快）→ 星落
//   星環：星盤轉動，兩顆行星繞著牠轉一圈半（靠近牠會被撞），再一左一右貼著地面飛出去（跳）
//   天秤刺：杖往後拉 → 往前刺出（刺得很遠）；可以彈刀
//   星移：身體化成星光消失，在場地另一邊出現，原地留下一顆會爆開的星（走開）
//   流星雨：天上先亮起一排星，留一個缺口 → 流星砸下（站進缺口）；第二階段兩波，第二波的缺口在別的地方
// =====================================================================
(() => {
const WINDUP = { chart: .66, orbit: .6, thrust: .55, blink: .5, rain: .7 };
const RECOVER = { chart: .45, orbit: .45, thrust: .55, blink: .3, rain: .45 };
const CHAIN = [.78, .88];
const STAR = '255,240,180', NAVY = '60,80,170', CYAN = '140,220,255';
const PK = () => boss.phase === 2 ? .82 : 1;
const P2 = () => boss.phase === 2;
const ATTACKS1 = ['chart', 'orbit', 'thrust', 'blink', 'rain'];
const ATTACKS2 = ['chart', 'orbit', 'thrust', 'blink', 'rain', 'rain'];
const cx = () => boss.x + boss.w / 2, cy = () => boss.y + boss.h * .4;
const pcx = () => player.x + player.w / 2;
function segDist(px, py, x0, y0, x1, y1) { const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1, t = clamp(((px - x0) * dx + (py - y0) * dy) / L2, 0, 1); return Math.hypot(px - x0 - dx * t, py - y0 - dy * t); }
function hitSeg(x0, y0, x1, y1, r) {                           // 主角的身體（中心線）有沒有碰到一條線段
  const p = player, x = pcx();
  let d = Infinity; for (const y of [p.y + 6, p.y + p.h / 2, p.y + p.h - 6]) d = Math.min(d, segDist(x, y, x0, y0, x1, y1) - p.w / 2);
  return nearD(d, r);
}

function pickAttack() {
  const b = boss, list = (P2() ? ATTACKS2 : ATTACKS1).filter(a => a !== b.last);
  const F = window.__forceAtk;
  if (F && (b.fI || 0) < F.length) { b.fI = (b.fI || 0) + 1; return b.last = F[b.fI - 1]; }
  return b.last = list[Math.floor(Math.random() * list.length)];
}
function startAtk(a) {
  const b = boss; a = a || pickAttack();
  b.atk = a; b.face = pcx() > cx() ? 1 : -1;
  setBoss('tele_' + a, WINDUP[a] * PK());
}
function recover(a) { setBoss('recover', RECOVER[a] * PK()); }

// 星圖：星星停在你身邊（高、低交錯），保證任何時候都有地方躲
function makeChart() {
  const b = boss, n = P2() ? 7 : 5, c = clamp(pcx(), 300, VW - 300), pts = [];
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1, x = clamp(c + side * (60 + (i >> 1) * 90) + rand(-15, 15), 40, VW - 40);
    const y = i % 2 ? GROUND - rand(110, 150) : GROUND - rand(18, 36);       // 一顆貼地、一顆在頭上一點 → 連線斜斜穿過你站的高度：往高的那端走、或跳過低的那端
    pts.push({ x, y, t: 0, fx: cx(), fy: cy(), d: i * .16 });
  }
  b.stars = pts; b.lineI = 0; b.lineT = 0;
}

function update(dt) {
  const b = boss, p = player;
  b.flash -= dt; b.t -= dt;
  b.arm += ((b.armT ?? 0) - b.arm) * Math.min(1, dt * 12); b.armT = 0;
  b.spin += dt * (b.st === 'orbit_go' || b.st === 'tele_orbit' ? 6 : 1);
  b.fade += ((b.fadeT ?? 1) - b.fade) * Math.min(1, dt * 12); b.fadeT = 1;
  const toP = pcx() - cx(), faceP = () => { b.face = toP > 0 ? 1 : -1; };
  if (b.st.startsWith('tele') && !b.sub) { b.sub = 1; SFX.windup(b.tMax); }
  b.y = GROUND - b.h - 30 + Math.sin(timer * 1.8) * 8;

  switch (b.st) {
    case 'intro': if (b.t <= 0) setBoss('idle', .4); break;
    case 'idle': faceP(); if (b.t <= 0) setBoss('walk', rand(.15, .3)); break;
    case 'walk':
      faceP(); b.x = clamp(b.x + b.face * (Math.abs(toP) > 280 ? 1 : 0) * 170 * dt, 30, VW - 30 - b.w);
      if (b.t <= 0) startAtk();
      break;

    // ---- 星圖 ----
    case 'tele_chart': faceP(); b.armT = 2; if (b.t <= 0) { makeChart(); SFX.blink(); setBoss('chart_place', (P2() ? 7 : 5) * .16 + .35); } break;
    case 'chart_place':
      b.armT = 2;
      for (const s of b.stars) s.t += dt;
      if (b.t <= 0) { b.lineI = 0; b.lineT = 0; setBoss('chart_link', 30); }
      break;
    case 'chart_link': {
      b.armT = 1.6;
      const WARN = P2() ? .4 : .46, FIRE = .2;
      b.lineT += dt;
      const i = b.lineI, A = b.stars[i], B = b.stars[i + 1];
      if (B && b.lineT > WARN && b.lineT < WARN + FIRE && hitSeg(A.x, A.y, B.x, B.y, 14)) hurtPlayer(1, (A.x + B.x) / 2);
      if (B && b.lineT >= WARN && !b.lineFx) { b.lineFx = 1; tone(1400 - i * 120, .08, 'square', .04); }
      if (b.lineT >= WARN + FIRE) { b.lineI++; b.lineT = 0; b.lineFx = 0; if (b.lineI >= b.stars.length - 1) setBoss('chart_hold', .8); }
      break;
    }
    case 'chart_hold': b.armT = 1; if (b.t <= 0) {                // 星座化成流星：砸向每顆星正下方
      for (const s of b.stars) hazards.push({ type: 'meteor', x: s.x, y: s.y, tx: s.x, t: 0, fly: .35, sy: s.y });
      b.stars = null; SFX.dash(); recover('chart');
    } break;

    // ---- 星環 ----
    case 'tele_orbit': b.armT = 1; if (b.t <= 0) { b.orb = { a: 0, t: 0 }; setBoss('orbit_go', 1.4); } break;
    case 'orbit_go': {
      b.armT = 1; b.orb.t += dt; b.orb.a += dt * TAU * 1.5 / 1.4;
      for (const s of [0, PI]) { const a = b.orb.a + s, ox = cx() + Math.cos(a) * 170, oy = cy() + Math.sin(a) * 110; const d = Math.hypot(clamp(ox, p.x, p.x + p.w) - ox, clamp(oy, p.y, p.y + p.h) - oy); if (nearD(d, 30)) hurtPlayer(1, ox); }
      if (b.t <= 0) { for (const d of [-1, 1]) hazards.push({ type: 'planet', x: cx() + d * 170, dir: d, sp: 640 }); b.orb = null; SFX.dash(); recover('orbit'); }
      break;
    }

    // ---- 天秤刺 ----
    case 'tele_thrust': faceP(); b.armT = -.5; if (b.t <= 0) { setBoss('thrust_go', .2); SFX.swing('n3'); shake = 6; } break;
    case 'thrust_go': {
      b.armT = .1;
      const box = { x: b.face > 0 ? cx() : cx() - 380, y: GROUND - 170, w: 380, h: 80 };
      if (hitBox(p, box)) hurtPlayer(1, cx());
      if (b.t <= 0) recover('thrust');
      break;
    }

    // ---- 星移 ----
    case 'tele_blink': b.fadeT = .2; if (b.t <= 0) {
      hazards.push({ type: 'nova', x: cx(), t: 0, warn: .7 });
      const nx = clamp(pcx() + (pcx() < VW / 2 ? 1 : -1) * rand(380, 520), 40, VW - 40 - b.w);
      b.x = nx - b.w / 2; b.fade = 0; SFX.blink(); setBoss('blink_in', .3);
    } break;
    case 'blink_in': b.fadeT = 1; if (b.t <= 0) recover('blink'); break;

    // ---- 流星雨 ----
    case 'tele_rain': b.armT = 2.2; if (b.t <= 0) { b.wave = 0; rainWave(); b.rw = 1.35; setBoss('rain_go', 9); } break;
    case 'rain_go': b.armT = 2.2; b.rw -= dt; if (b.rw <= 0 && b.wave < (P2() ? 2 : 1)) rainWave(); if (b.wave >= (P2() ? 2 : 1) && !hazards.some(h => h.type === 'rainstar' || h.type === 'meteor')) recover('rain'); break;   // 第一波落下後再排第二波

    case 'recover': if (b.t <= 0) { if (Math.random() < CHAIN[P2() ? 1 : 0]) startAtk(); else setBoss('idle', P2() ? .15 : .3); } break;
    case 'roar':
      b.armT = 2; shake = Math.max(shake, 5);
      if (b.t < 1.3 && !b.sub2) { b.sub2 = 1; p.vx = (toP > 0 ? 1 : -1) * 520; p.vy = -300; p.ground = false; for (let i = 0; i < 3; i++) ring(cx(), cy(), STAR, i * .15); }
      if (b.t <= 0) { b.sub2 = 0; setBoss('idle', .2); }
      break;
    case 'dead': if (Math.random() < .5) parts.push({ x: cx() + rand(-40, 40), y: b.y + rand(0, b.h), vx: rand(-60, 60), vy: rand(-160, -40), life: .9, max: .9, c: STAR, r: rand(2, 4) }); break;
  }
}
function rainWave() {                                          // 天上一排星（間隔 120），留一個寬 260 的缺口
  const b = boss;
  const gap = b.wave === 0 ? clamp(pcx(), 160, VW - 160) : clamp(b.gap0 + (b.gap0 < VW / 2 ? 1 : -1) * 340, 160, VW - 160);
  b.gap0 = gap;
  for (let x = 40; x <= VW - 40; x += 120) if (Math.abs(x - gap) > 130) hazards.push({ type: 'rainstar', x, y: 110, t: 0, warn: .75, wave: b.wave });
  b.wave++;
}

function hzBox(h) {
  if (h.type === 'meteor' && h.boom > 0) return { x: h.tx - 55, y: GROUND - 110, w: 110, h: 110 };
  if (h.type === 'planet') return { x: h.x - 30, y: GROUND - 60, w: 60, h: 60 };
  if (h.type === 'nova' && h.act > 0) return { x: h.x - 120, y: GROUND - 240, w: 240, h: 240 };
  return null;
}
function updateHazards(dt) {
  const b = boss;
  for (const h of hazards) {
    if (h.dead) continue;
    if (h.type === 'meteor') {
      if (h.boom === undefined) {
        h.t += dt; const k = clamp(h.t / h.fly, 0, 1); h.y = h.sy + (GROUND - 20 - h.sy) * k * k;
        if (k >= 1) { h.boom = .14; shake = Math.max(shake, 6); SFX.slam(); dust(h.tx, GROUND, 10); }
      } else { h.boom -= dt; if (h.boom < -.25) h.dead = true; }
    } else if (h.type === 'planet') {
      h.x += h.dir * h.sp * dt; if (h.x < -60 || h.x > VW + 60) h.dead = true;
    } else if (h.type === 'nova') {
      h.t += dt; if (h.t >= h.warn && h.act === undefined) { h.act = .16; SFX.heavy(); shake = Math.max(shake, 8); }
      if (h.act !== undefined) { h.act -= dt; if (h.act < -.3) h.dead = true; }
    } else if (h.type === 'rainstar') {
      h.t += dt;
      if (h.t >= h.warn) { h.dead = true; hazards.push({ type: 'meteor', x: h.x, y: h.y, tx: h.x, t: 0, fly: .4, sy: h.y }); }
    }
    const box = hzBox(h);
    if (box && hitBox(player, box)) hurtPlayer(1, h.x);
  }
  hazards = hazards.filter(h => !h.dead);
}

// ---------------------------------------------------------------------
// 繪圖：深藍星斗長袍、兜帽下一張金色面具，手上一顆轉動的星盤
// ---------------------------------------------------------------------
function drawAstrolabe(x, y, r, a) {
  g.strokeStyle = '#e8c870'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
  g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.ellipse(0, 0, r, r * .35, 0, 0, TAU); g.stroke(); g.rotate(1.1); g.beginPath(); g.ellipse(0, 0, r, r * .35, 0, 0, TAU); g.stroke(); g.restore();
  glowDot(x, y, r * .8, [[0, STAR, .8], [1, STAR, 0]]);
}
function drawStar5(x, y, r) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, rr = i % 2 ? r * .45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); }
function draw() {
  const b = boss, wf = b.flash > 0 ? '#ffffff' : null;
  if (b.st === 'dead' && b.t < 1.6) g.globalAlpha = Math.max(0, b.t / 1.6);
  g.globalAlpha *= b.fade;
  // 星圖：星星、連線
  if (b.stars) {
    const n = b.stars.length;
    for (let i = 0; i < n - 1; i++) {
      const A = b.stars[i], B = b.stars[i + 1]; if (A.t < A.d + .25 || B.t < B.d + .25) continue;
      if (b.st === 'chart_link' && i === b.lineI) {
        const WARN = P2() ? .4 : .46, k = clamp(b.lineT / WARN, 0, 1), fire = b.lineT >= WARN;
        g.strokeStyle = fire ? `rgba(${STAR},.95)` : `rgba(${CYAN},${.3 + .5 * k})`; g.lineWidth = fire ? 16 : 1.5 + 2 * k; g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(B.x, B.y); g.stroke();
        if (fire) { g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 5; g.stroke(); }
      } else if (b.st !== 'chart_link' || i < b.lineI) { g.strokeStyle = `rgba(${CYAN},${b.st === 'chart_place' ? 0 : .35})`; g.lineWidth = 2; g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(B.x, B.y); g.stroke(); }
      else if (i === b.lineI + 1) { g.setLineDash([4, 8]); g.strokeStyle = `rgba(${CYAN},.25)`; g.lineWidth = 1.5; g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(B.x, B.y); g.stroke(); g.setLineDash([]); }   // 下一條：淡淡的虛線預告
    }
    for (const s of b.stars) {
      const k = clamp((s.t - s.d) / .25, 0, 1); if (s.t < s.d) continue;
      const x = s.fx + (s.x - s.fx) * EASE.out(k), y = s.fy + (s.y - s.fy) * EASE.out(k);
      glowDot(x, y, 30, [[0, STAR, .7], [1, STAR, 0]]); g.fillStyle = `rgb(${STAR})`; drawStar5(x, y, 10);
    }
  }
  if (b.orb) for (const s of [0, PI]) { const a = b.orb.a + s, ox = cx() + Math.cos(a) * 170, oy = cy() + Math.sin(a) * 110; glowDot(ox, oy, 46, [[0, CYAN, .5], [1, CYAN, 0]]); g.fillStyle = s ? '#7aa8e8' : '#e8a070'; g.beginPath(); g.arc(ox, oy, 26, 0, TAU); g.fill(); }
  if (b.st === 'tele_orbit') { g.strokeStyle = `rgba(${CYAN},.3)`; g.lineWidth = 2; g.beginPath(); g.ellipse(cx(), cy(), 170, 110, 0, 0, TAU); g.stroke(); }
  if (b.st === 'thrust_go' || b.st === 'tele_thrust') {}
  const tele = b.st.startsWith('tele'), k = tele ? clamp(1 - b.t / b.tMax, 0, 1) : 0;
  g.save(); g.translate(cx(), b.y + b.h); g.scale(b.face, 1);
  // 長袍（下擺飄著、上面有星星）
  g.fillStyle = wf || '#1c2458'; g.beginPath(); g.moveTo(-26, -160); g.lineTo(-48, 0); for (let i = 0; i <= 6; i++) g.lineTo(-48 + i * 16, Math.sin(timer * 3 + i) * 6 - (i % 2) * 8); g.lineTo(26, -160); g.closePath(); g.fill();
  if (!wf) { g.fillStyle = `rgba(${STAR},.8)`; for (const [x, y] of [[-20, -40], [10, -80], [-6, -120], [22, -30], [-30, -100]]) drawStar5(x, y, 3); }
  g.fillStyle = wf || '#2a3478'; g.beginPath(); g.moveTo(-28, -196); g.quadraticCurveTo(0, -232, 28, -196); g.lineTo(32, -150); g.lineTo(-32, -150); g.closePath(); g.fill();
  g.fillStyle = wf || '#e8c870'; g.beginPath(); g.ellipse(6, -180, 14, 17, 0, 0, TAU); g.fill();
  g.fillStyle = `rgba(30,40,100,${.8})`; g.fillRect(4, -184, 5, 3); g.fillRect(12, -184, 5, 3);
  // 杖＋星盤
  g.save(); g.translate(20, -130); g.rotate(-b.arm * .8);
  g.strokeStyle = wf || '#c8a860'; g.lineWidth = 5; g.beginPath(); g.moveTo(-40, 0); g.lineTo(100, 0); g.stroke();
  drawAstrolabe(110, 0, 20 + 6 * k, b.spin);
  g.restore();
  g.restore(); g.globalAlpha = 1;
  if (b.st === 'thrust_go') { const x0 = cx() + b.face * 60, x1 = cx() + b.face * 380; g.strokeStyle = `rgba(${STAR},.9)`; g.lineWidth = 10; g.beginPath(); g.moveTo(x0, GROUND - 130); g.lineTo(x1, GROUND - 130); g.stroke(); }
}
function drawHazards() {
  for (const h of hazards) {
    if (h.type === 'meteor') {
      if (h.boom === undefined) { g.fillStyle = `rgba(20,20,60,.4)`; g.beginPath(); g.ellipse(h.tx, GROUND - 2, 55, 8, 0, 0, TAU); g.fill(); g.strokeStyle = `rgba(${STAR},.5)`; g.lineWidth = 8; g.beginPath(); g.moveTo(h.x, h.y - 60); g.lineTo(h.x, h.y); g.stroke(); glowDot(h.x, h.y, 36, [[0, STAR, .9], [1, STAR, 0]]); }
      else { const a = clamp((h.boom + .25) / .39, 0, 1); glowDot(h.tx, GROUND - 40, 90 * a + 20, [[0, STAR, .8 * a], [1, CYAN, 0]]); }
    } else if (h.type === 'planet') { glowDot(h.x, GROUND - 30, 46, [[0, CYAN, .5], [1, CYAN, 0]]); g.fillStyle = h.dir > 0 ? '#7aa8e8' : '#e8a070'; g.beginPath(); g.arc(h.x, GROUND - 30, 26, 0, TAU); g.fill(); }
    else if (h.type === 'nova') {
      if (h.act === undefined) { const k = h.t / h.warn; g.fillStyle = `rgb(${STAR})`; drawStar5(h.x, GROUND - 120, 14 + 10 * k); g.strokeStyle = `rgba(${STAR},${.3 + .6 * k})`; g.lineWidth = 2; g.beginPath(); g.arc(h.x, GROUND - 120, 120 * (1.2 - .2 * k), 0, TAU); g.stroke(); }
      else { const a = clamp((h.act + .3) / .46, 0, 1); glowDot(h.x, GROUND - 120, 140, [[0, '255,255,255', .9 * a], [1, STAR, 0]]); }
    } else if (h.type === 'rainstar') { const k = h.t / h.warn; glowDot(h.x, h.y, 22 + 10 * k, [[0, STAR, .5 + .4 * k], [1, STAR, 0]]); g.fillStyle = `rgb(${STAR})`; drawStar5(h.x, h.y, 6 + 4 * k); g.strokeStyle = `rgba(${STAR},${.15 + .25 * k})`; g.lineWidth = 1; g.beginPath(); g.moveTo(h.x, h.y); g.lineTo(h.x, GROUND); g.stroke(); }
  }
}

function paintBG(c) {                                         // 觀星台：滿天星斗、銀河、石造的觀星台
  let gr = c.createLinearGradient(0, 0, 0, GROUND);
  gr.addColorStop(0, '#04061a'); gr.addColorStop(.7, '#0e1640'); gr.addColorStop(1, '#1e2858');
  c.fillStyle = gr; c.fillRect(0, 0, VW, VH);
  const mw = c.createLinearGradient(0, 400, VW, 0); mw.addColorStop(0, 'rgba(160,170,255,0)'); mw.addColorStop(.5, 'rgba(160,170,255,.14)'); mw.addColorStop(1, 'rgba(160,170,255,0)');
  c.fillStyle = mw; c.fillRect(0, 0, VW, GROUND);
  for (let i = 0; i < 160; i++) { const x = (i * 97.13) % VW, y = (i * 53.7) % 600; c.fillStyle = `rgba(255,250,230,${.25 + (i % 5) * .12})`; c.fillRect(x, y, i % 7 ? 1.5 : 2.5, i % 7 ? 1.5 : 2.5); }
  c.fillStyle = 'rgba(20,24,50,.95)'; c.fillRect(0, 620, VW, 120); c.fillRect(140, 520, 120, 100); c.fillRect(1180, 540, 110, 80);
  c.strokeStyle = 'rgba(200,180,120,.4)'; c.lineWidth = 2; c.beginPath(); c.arc(200, 500, 40, 0, TAU); c.ellipse(200, 500, 40, 14, .5, 0, TAU); c.stroke();
  gr = c.createLinearGradient(0, GROUND, 0, VH); gr.addColorStop(0, '#262c50'); gr.addColorStop(1, '#0a0c1c');
  c.fillStyle = gr; c.fillRect(0, GROUND, VW, VH - GROUND);
  c.fillStyle = 'rgba(200,200,255,.25)'; c.fillRect(0, GROUND, VW, 3);
}

function onDamage(b) {
  if (b.hp <= b.maxHp / 2 && b.phase === 1) { b.phase = 2; b.stars = null; b.orb = null; b.fade = 1; setBoss('roar', 1.6); hazards = []; SFX.roar(); }
}
function create() {
  return { x: 1000, y: GROUND - 230, w: 80, h: 200, face: -1, hp: 360, maxHp: 360, phase: 1,
    st: 'intro', t: 1.2, flash: 0, last: '', arm: 0, spin: 0, fade: 1, stars: null, orb: null };
}

BOSSES['star-seer'] = {
  deflect: dfl({ tele: ['tele_thrust'], atk: ['thrust_go'], rest: b => setBoss('idle', .5) }),
  name: '星宿占師', name2: '星宿占師・天象',
  create, update, updateHazards, draw, drawHazards, hzBox, onDamage,
  paintBG, noSnow: true, band: ['#262c50', '#0a0c1c'],
  immune: b => b.st === 'tele_blink' && b.t < .15,
  status: b => b.stars ? `星圖：第 ${Math.min(b.lineI + 1, b.stars.length - 1)} / ${b.stars.length - 1} 條連線` : '星宿占師',
  debug: { go: a => startAtk(a) },
  hint: b => b.phase === 2
    ? '提示：流星雨先看天上那排星的缺口，站進缺口；第二波缺口會換到另一邊'
    : '提示：星圖的連線一條一條來，細線出現 0.5 秒後才變成光束；下一條會先用虛線預告。連完後星星會往正下方砸'
};
})();
