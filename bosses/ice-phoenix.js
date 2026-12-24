// =====================================================================
// Boss：冰凰（ice-phoenix）—— 第 20 關
// 冰藍色的鳳凰，長長的冰晶尾羽，大部分時間飛在半空（跳起來打得到）。
// 機制「寒氣」：場上冷到會結冰 —— 站在地上不動，身邊的霜圈會越結越滿（每秒 1）；
//   走動、跳起來霜就會退掉。霜圈滿了（1.8 秒）→ 凍僵 1.2 秒：身上結一層冰、走路只剩 4 成速度（不扣血，但很危險）。
//   第二階段的「暴風雪」裡結霜加倍。冰凰俯衝被黃光彈刀 → 摔在地上（力竭 3 秒，站著就打得到）。
// 招式（前搖只用動作表現；每一招都從牠身上出來）：
//   冰羽：雙翅往後收 → 一揮射出五根（第二階段七根）大冰羽，插在你和你兩邊每隔 190 的地上（看影子，站到兩根中間）
//   俯衝：飛高、身體往你那邊斜 → 斜斜衝到你剛才站的地方，貼著地面滑過去（跳）再飛起來；可以彈刀
//   冰稜：降落、雙翅張開 → 地上一道冰稜從牠腳下往兩邊長出去（跳）；第二階段 0.45 秒後再一道
//   霜息：在你頭上吐出寒氣，地上一圈霜 0.7 秒後凍成冰柱（走出霜圈）；三圈，一圈追著你（第二階段四圈）
//   暴風雪（第二階段）：翅膀拍出橫向的大風雪 3 秒（往一邊推你，結霜加倍），風裡夾著冰羽
// =====================================================================
(() => {
const WINDUP = { feather: .62, dive: .66, ridge: .58, frost: .5, storm: .7 };
const RECOVER = { feather: .45, dive: .55, ridge: .45, frost: .4, storm: .45 };
const CHAIN = [.68, .82];
const COLD = { rate: 1, melt: 1.2, max: 1.8, freeze: 1.2, slow: .6 }, HOVER = GROUND - 285;
const ICE = '170,225,255', DEEP = '80,150,230', WHITE = '240,250,255';
const PK = () => boss.phase === 2 ? .82 : 1;
const P2 = () => boss.phase === 2;
const ATTACKS1 = ['feather', 'dive', 'ridge', 'frost'];
const ATTACKS2 = ['feather', 'dive', 'ridge', 'frost', 'storm', 'storm'];
const cx = () => boss.x + boss.w / 2, cy = () => boss.y + boss.h / 2;
const pcx = () => player.x + player.w / 2;

function pickAttack() {
  const b = boss, list = (P2() ? ATTACKS2 : ATTACKS1).filter(a => a !== b.last);
  const F = window.__forceAtk;
  if (F && (b.fI || 0) < F.length) { b.fI = (b.fI || 0) + 1; return b.last = F[b.fI - 1]; }
  return b.last = list[Math.floor(Math.random() * list.length)];
}
function startAtk(a) {
  const b = boss; a = a || pickAttack();
  b.atk = a; b.face = pcx() > cx() ? 1 : -1;
  if (a === 'frost') b.left = P2() ? 4 : 3;
  setBoss('tele_' + a, WINDUP[a] * PK());
}
function recover(a) { setBoss('recover', RECOVER[a] * PK()); }

function update(dt) {
  const b = boss, p = player;
  b.flash -= dt; b.t -= dt;
  b.flap += dt * (b.st === 'storm_go' ? 14 : 7);
  b.wing += ((b.wingT ?? 0) - b.wing) * Math.min(1, dt * 10); b.wingT = 0;
  b.tilt += ((b.tiltT ?? 0) - b.tilt) * Math.min(1, dt * 10); b.tiltT = 0;
  const toP = pcx() - cx(), faceP = () => { b.face = toP > 0 ? 1 : -1; };
  if (b.st.startsWith('tele') && !b.sub) { b.sub = 1; SFX.windup(b.tMax); }
  const flyTo = (x, y, k) => { b.x += (x - b.w / 2 - b.x) * Math.min(1, dt * k); b.y += (y - b.y) * Math.min(1, dt * k); };

  // 寒氣：地上不動就結霜
  if (!['dead', 'intro'].includes(b.st) && state === 'play') {
    if (b.frozen > 0) { b.frozen -= dt; p.x = clamp(p.x - p.vx * dt * COLD.slow, 8, VW - 8 - p.w); if (b.frozen <= 0) { b.cold = 0; SFX.shatter(); for (let i = 0; i < 14; i++) parts.push({ x: pcx() + rand(-16, 16), y: p.y + rand(0, p.h), vx: rand(-200, 200), vy: rand(-260, -60), life: .6, max: .6, c: ICE, r: rand(2, 4), grav: 1 }); } }
    else if (p.ground && Math.abs(p.vx) < 40 && p.dashT <= 0) { b.cold += dt * COLD.rate * (b.st === 'storm_go' ? 2 : 1); if (b.cold >= COLD.max) { b.frozen = COLD.freeze; SFX.blink(); texts.push({ x: pcx(), y: p.y - 20, t: .8, m: .8, s: '凍僵！', col: ICE }); } }
    else b.cold = Math.max(0, b.cold - dt * COLD.melt);
  }

  switch (b.st) {
    case 'intro': flyTo(1000, HOVER, 3); if (b.t <= 0) setBoss('idle', .4); break;
    case 'idle': faceP(); flyTo(clamp(pcx() - b.face * 260, 140, VW - 140), HOVER + Math.sin(timer * 2) * 12, 2); if (b.t <= 0) setBoss('walk', rand(.2, .4)); break;
    case 'walk': faceP(); flyTo(clamp(pcx() - b.face * 240, 140, VW - 140), HOVER + Math.sin(timer * 2) * 12, 2.5); if (b.t <= 0) startAtk(); break;

    // ---- 冰羽 ----
    case 'tele_feather': faceP(); b.wingT = -1; flyTo(cx(), HOVER - 40, 3); if (b.t <= 0) {
      const n = P2() ? 7 : 5;
      for (let i = 0; i < n; i++) { const tx = clamp(pcx() + (i - (n - 1) / 2) * 190, 30, VW - 30); hazards.push({ type: 'feather', x: cx(), y: cy(), fx: cx(), fy: cy(), tx, t: 0, fly: .62 + Math.abs(i - (n - 1) / 2) * .05, stuck: 0 }); }
      SFX.swing('n3'); b.wing = 1.2; recover('feather');
    } break;

    // ---- 俯衝 ----
    case 'tele_dive': faceP(); b.wingT = -.8; b.tiltT = .7; flyTo(clamp(pcx() - b.face * 420, 120, VW - 120), HOVER - 90, 4); if (b.t <= 0) {
      b.dx0 = cx(); b.dy0 = b.y; b.dx1 = clamp(pcx(), 60, VW - 60); setBoss('dive_go', .32); SFX.dash();
    } break;
    case 'dive_go': {                                          // 斜衝到地面
      const k = clamp(1 - b.t / b.tMax, 0, 1);
      b.x = b.dx0 + (b.dx1 - b.dx0) * EASE.io(k) - b.w / 2; b.y = b.dy0 + (GROUND - b.h - b.dy0) * k * k; b.tiltT = 1;
      if (hitBox(p, { x: b.x + 10, y: b.y + 20, w: b.w - 20, h: b.h - 20 })) hurtPlayer(1, cx());
      if (b.t <= 0) { setBoss('skim', .55); shake = 10; SFX.slam(); dust(cx(), GROUND, 16); }
      break;
    }
    case 'skim': {                                             // 貼地滑過去
      b.x = clamp(b.x + b.face * 1100 * dt, 20, VW - 20 - b.w); b.y = GROUND - b.h; b.tiltT = .3;
      if (hitBox(p, { x: b.x + 10, y: GROUND - 70, w: b.w - 20, h: 70 })) hurtPlayer(1, cx());
      if (Math.random() < .9) parts.push({ x: cx() - b.face * 50, y: GROUND - rand(0, 20), vx: -b.face * rand(100, 300), vy: rand(-120, -20), life: .4, max: .4, c: ICE, r: rand(2, 4) });
      if (b.t <= 0 || b.x <= 20 || b.x >= VW - 20 - b.w) setBoss('rise', .5);
      break;
    }
    case 'rise': flyTo(cx(), HOVER, 5); if (b.t <= 0) recover('dive'); break;

    // ---- 冰稜 ----
    case 'tele_ridge': faceP(); b.wingT = 1.2; flyTo(cx(), GROUND - b.h, 6); if (b.t <= 0) {
      b.y = GROUND - b.h; shake = 12; SFX.slam(); dust(cx(), GROUND, 18);
      for (const d of [-1, 1]) hazards.push({ type: 'ridge', x: cx() + d * 50, dir: d, sp: P2() ? 620 : 560, trail: [] });
      if (P2()) for (const d of [-1, 1]) hazards.push({ type: 'ridge', x: cx() + d * 50, dir: d, sp: 400, trail: [], delay: .45 });
      setBoss('ridge_rec', .5);
    } break;
    case 'ridge_rec': b.wingT = .6; if (b.t <= 0) { setBoss('rise', .45); } break;

    // ---- 霜息 ----
    case 'tele_frost': faceP(); flyTo(clamp(pcx(), 120, VW - 120), HOVER - 30, 3); b.wingT = .4; if (b.t <= 0) { frostNow(); setBoss('frost_go', .42 * PK()); } break;
    case 'frost_go': flyTo(clamp(pcx(), 120, VW - 120), HOVER - 30, 2); if (b.t <= 0) { if (b.left > 0) { frostNow(); setBoss('frost_go', .42 * PK()); } else recover('frost'); } break;

    // ---- 暴風雪 ----
    case 'tele_storm': b.wingT = 1.4; flyTo(b.windDir > 0 ? 160 : VW - 160, HOVER - 60, 3); if (b.t <= 0) { b.windDir = cx() < VW / 2 ? 1 : -1; b.fw = .5; setBoss('storm_go', 3); SFX.roar(); } break;
    case 'storm_go': {
      b.wingT = 1.4 * Math.sin(b.flap); b.face = b.windDir;
      p.x = clamp(p.x + b.windDir * (p.ground ? 130 : 90) * dt, 8, VW - 8 - p.w);
      b.fw -= dt; if (b.fw <= 0) { b.fw = .75; const tx = clamp(pcx() + rand(-60, 60), 40, VW - 40); hazards.push({ type: 'feather', x: cx(), y: cy(), fx: cx(), fy: cy(), tx, t: 0, fly: .7, stuck: 0 }); }
      if (Math.random() < .9) parts.push({ x: b.windDir > 0 ? rand(0, 200) : VW - rand(0, 200), y: rand(200, GROUND), vx: b.windDir * rand(600, 900), vy: rand(-40, 60), life: 1.4, max: 1.4, c: WHITE, r: rand(1.5, 3) });
      if (b.t <= 0) recover('storm');
      break;
    }

    case 'recover': flyTo(cx(), HOVER, 2); if (b.t <= 0) { if (Math.random() < CHAIN[P2() ? 1 : 0]) startAtk(); else setBoss('idle', P2() ? .15 : .3); } break;
    case 'roar':
      b.wingT = 1.4; flyTo(VW / 2, HOVER - 60, 3); shake = Math.max(shake, 5);
      if (b.t < 1.3 && !b.sub2) { b.sub2 = 1; p.vx = (toP > 0 ? 1 : -1) * 520; p.vy = -300; p.ground = false; for (let i = 0; i < 3; i++) ring(cx(), cy(), ICE, i * .15); }
      if (b.t <= 0) { b.sub2 = 0; setBoss('idle', .2); }
      break;
    case 'dead': b.y = Math.min(GROUND - b.h, b.y + 200 * dt); if (Math.random() < .5) parts.push({ x: cx() + rand(-60, 60), y: b.y + rand(0, b.h), vx: rand(-60, 60), vy: rand(-160, -40), life: .9, max: .9, c: ICE, r: rand(2, 4) }); break;
  }
}
function frostNow() {
  const b = boss; b.left--;
  hazards.push({ type: 'frost', x: clamp(pcx(), 70, VW - 70), t: 0, warn: .7, sx: cx(), sy: cy() + 20 });
  tone(1500, .1, 'sine', .04, .6);
}

function hzBox(h) {
  if (h.type === 'feather' && h.land > 0) return { x: h.tx - 26, y: GROUND - 150, w: 52, h: 150 };
  if (h.type === 'ridge') return h.delay > 0 ? null : { x: h.x - 22, y: GROUND - 60, w: 44, h: 60 };
  if (h.type === 'frost' && h.act > 0) return { x: h.x - 70, y: GROUND - 200, w: 140, h: 200 };
  return null;
}
function updateHazards(dt) {
  for (const h of hazards) {
    if (h.dead) continue;
    if (h.type === 'feather') {
      if (h.land === undefined) {
        h.t += dt; const k = clamp(h.t / h.fly, 0, 1);
        h.x = h.fx + (h.tx - h.fx) * k; h.y = h.fy + (GROUND - 60 - h.fy) * k * k;
        if (k >= 1) { h.land = .12; SFX.shatter(); dust(h.tx, GROUND, 6); }
      } else { h.land -= dt; h.stuck += dt; if (h.stuck > 1.2) h.dead = true; }
    } else if (h.type === 'ridge') {
      if (h.delay > 0) { h.delay -= dt; continue; }
      h.x += h.dir * h.sp * dt; h.trail.push({ x: h.x, t: .25 }); for (const q of h.trail) q.t -= dt; h.trail = h.trail.filter(q => q.t > 0);
      if (h.x < -60 || h.x > VW + 60) h.dead = true;
    } else if (h.type === 'frost') {
      h.t += dt;
      if (h.t >= h.warn && h.act === undefined) { h.act = .16; SFX.shatter(); shake = Math.max(shake, 7); }
      if (h.act !== undefined) { h.act -= dt; if (h.act < -.5) h.dead = true; }
    }
    const box = hzBox(h);
    if (box && hitBox(player, box)) hurtPlayer(1, h.x);
  }
  hazards = hazards.filter(h => !h.dead);
}

// ---------------------------------------------------------------------
// 繪圖：冰藍色的鳳凰，翅膀是一片片冰晶，尾羽很長
// ---------------------------------------------------------------------
function draw() {
  const b = boss, wf = b.flash > 0 ? '#ffffff' : null;
  if (b.st === 'dead' && b.t < 1.6) g.globalAlpha = Math.max(0, b.t / 1.6);
  const x = cx(), y = cy(), tele = b.st.startsWith('tele'), k = tele ? clamp(1 - b.t / b.tMax, 0, 1) : 0;
  if (b.st === 'tele_dive' || b.st === 'dive_go') { g.fillStyle = 'rgba(20,40,70,.3)'; g.beginPath(); g.ellipse(b.dx1 ?? pcx(), GROUND - 2, 80, 10, 0, 0, TAU); g.fill(); }
  glowDot(x, y, 120, [[0, ICE, .25 + .2 * k], [1, ICE, 0]]);
  g.save(); g.translate(x, y); g.scale(b.face, 1); g.rotate(b.tilt * .6);
  // 尾羽
  for (let i = 0; i < 5; i++) { const a = PI + (i - 2) * .14 + Math.sin(timer * 3 + i) * .05; g.strokeStyle = wf || (i % 2 ? `rgba(${ICE},.9)` : `rgba(${DEEP},.9)`); g.lineWidth = 6 - Math.abs(i - 2); g.beginPath(); g.moveTo(-20, 10); g.quadraticCurveTo(Math.cos(a) * 90, 30 + Math.sin(a) * 40, Math.cos(a) * 170, 50 + Math.sin(a) * 60 + i * 8); g.stroke(); }
  // 翅膀（上下拍；wing>0 張開往上）
  const wa = b.wing + Math.sin(b.flap) * .5;
  for (const s of [1, -1]) {
    g.save(); g.scale(1, s > 0 ? 1 : .7); g.rotate(-.3 - wa * .7 * s);
    g.fillStyle = wf || (s > 0 ? `rgba(${ICE},.92)` : `rgba(${DEEP},.85)`);
    g.beginPath(); g.moveTo(0, 0); for (let i = 0; i < 6; i++) { const ang = -PI / 2 - .9 + i * .18, r = 110 - i * 8; g.lineTo(Math.cos(ang) * r, Math.sin(ang) * r); g.lineTo(Math.cos(ang + .09) * r * .7, Math.sin(ang + .09) * r * .7); } g.closePath(); g.fill();
    g.restore();
  }
  // 身體＋頭＋冠羽
  g.fillStyle = wf || '#dff3ff'; g.beginPath(); g.ellipse(0, 6, 36, 24, -.2, 0, TAU); g.fill();
  g.beginPath(); g.ellipse(38, -14, 16, 14, 0, 0, TAU); g.fill();
  g.fillStyle = wf || `rgb(${DEEP})`; g.beginPath(); g.moveTo(52, -14); g.lineTo(70, -8); g.lineTo(52, -6); g.fill();   // 喙
  g.strokeStyle = wf || `rgb(${ICE})`; g.lineWidth = 3; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(34, -26); g.quadraticCurveTo(26 - i * 6, -50, 12 - i * 10, -58 + i * 4); g.stroke(); }
  g.fillStyle = `rgba(30,60,120,${.8 + .2 * k})`; g.beginPath(); g.arc(42, -16, 3.5, 0, TAU); g.fill();
  g.restore(); g.globalAlpha = 1;
}
function drawHazards() {
  const b = boss;
  for (const h of hazards) {
    if (h.type === 'feather') {
      if (h.land === undefined) { const k = clamp(h.t / h.fly, 0, 1); g.fillStyle = `rgba(20,40,70,${.2 + .35 * k})`; g.beginPath(); g.ellipse(h.tx, GROUND - 2, 30, 6, 0, 0, TAU); g.fill(); }
      const ang = h.land === undefined ? Math.atan2((GROUND - 60 - h.fy) * 2 * clamp(h.t / h.fly, 0, 1), h.tx - h.fx) : PI / 2;
      const x = h.land === undefined ? h.x : h.tx, y = h.land === undefined ? h.y : GROUND - 60, a = h.land === undefined ? 1 : clamp(1 - (h.stuck - .8) / .4, 0, 1);
      g.save(); g.translate(x, y); g.rotate(ang); g.globalAlpha = a;
      g.fillStyle = `rgba(${ICE},.95)`; g.beginPath(); g.moveTo(70, 0); g.lineTo(-40, -12); g.lineTo(-60, 0); g.lineTo(-40, 12); g.closePath(); g.fill();
      g.strokeStyle = `rgba(${WHITE},.9)`; g.lineWidth = 2; g.beginPath(); g.moveTo(66, 0); g.lineTo(-56, 0); g.stroke();
      g.restore(); g.globalAlpha = 1;
    } else if (h.type === 'ridge') {
      if (h.delay > 0) continue;
      for (const q of h.trail) { const a = q.t / .25; g.fillStyle = `rgba(${DEEP},${a})`; g.beginPath(); g.moveTo(q.x - 12, GROUND); g.lineTo(q.x - 2, GROUND - 60 * a); g.lineTo(q.x + 4, GROUND - 40 * a); g.lineTo(q.x + 12, GROUND); g.fill(); }
    } else if (h.type === 'frost') {
      if (h.act === undefined) {                                 // 寒氣從嘴裡吐到地上，霜圈越來越白
        const k = h.t / h.warn;
        g.strokeStyle = `rgba(${ICE},${.25 + .3 * k})`; g.lineWidth = 10; g.beginPath(); g.moveTo(h.sx, h.sy); g.lineTo(h.x, GROUND - 10); g.stroke();
        g.fillStyle = `rgba(${WHITE},${.15 + .45 * k})`; g.beginPath(); g.ellipse(h.x, GROUND - 2, 70, 12, 0, 0, TAU); g.fill();
        g.strokeStyle = `rgba(${DEEP},${.5 + .5 * k})`; g.lineWidth = 3; g.beginPath(); g.ellipse(h.x, GROUND - 2, 70 * (1.3 - .3 * k), 12, 0, 0, TAU); g.stroke();
      } else {
        const a = clamp((h.act + .5) / .66, 0, 1);
        g.fillStyle = `rgba(${DEEP},${.85 * a})`;
        for (const [ox, hh] of [[-44, 120], [-18, 190], [10, 160], [38, 130]]) { g.beginPath(); g.moveTo(h.x + ox - 16, GROUND); g.lineTo(h.x + ox, GROUND - hh); g.lineTo(h.x + ox + 16, GROUND); g.fill(); }
      }
    }
  }
}
function drawFront() {                                         // 主角身邊的霜圈＋凍住時的冰塊
  const b = boss; if (!b || state !== 'play') return;
  const p = player, x = pcx(), y = p.y + p.h / 2;
  if (b.frozen > 0) {
    g.fillStyle = 'rgba(190,230,255,.55)'; g.fillRect(p.x - 8, p.y - 8, p.w + 16, p.h + 12);
    g.strokeStyle = 'rgba(240,250,255,.9)'; g.lineWidth = 2; g.strokeRect(p.x - 8, p.y - 8, p.w + 16, p.h + 12);
  } else if (b.cold > .05) {
    const k = b.cold / COLD.max;
    g.strokeStyle = `rgba(${ICE},${.35 + .4 * k})`; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 38, -PI / 2, -PI / 2 + TAU * k); g.stroke();
    for (let i = 0; i < Math.floor(k * 6); i++) { const a = -PI / 2 + i * TAU / 6; g.fillStyle = `rgba(${WHITE},.8)`; g.beginPath(); g.arc(x + Math.cos(a) * 38, y + Math.sin(a) * 38, 3, 0, TAU); g.fill(); }
  }
}

function paintBG(c) {                                         // 冰原：淡藍天空、極光、冰山
  let gr = c.createLinearGradient(0, 0, 0, GROUND);
  gr.addColorStop(0, '#0a1630'); gr.addColorStop(.6, '#1e4070'); gr.addColorStop(1, '#6a9ac8');
  c.fillStyle = gr; c.fillRect(0, 0, VW, VH);
  for (let i = 0; i < 3; i++) { const ag = c.createLinearGradient(0, 80 + i * 40, 0, 260 + i * 40); ag.addColorStop(0, 'rgba(120,255,200,0)'); ag.addColorStop(.5, `rgba(${i === 1 ? '160,140,255' : '120,255,200'},.18)`); ag.addColorStop(1, 'rgba(120,255,200,0)'); c.fillStyle = ag; c.beginPath(); c.moveTo(0, 120 + i * 40); for (let x = 0; x <= VW; x += 60) c.lineTo(x, 120 + i * 40 + Math.sin(x * .006 + i) * 40); c.lineTo(VW, 300 + i * 40); c.lineTo(0, 300 + i * 40); c.fill(); }
  c.fillStyle = 'rgba(200,230,250,.8)'; c.beginPath(); c.moveTo(0, GROUND); c.lineTo(0, 600); c.lineTo(180, 520); c.lineTo(320, 600); c.lineTo(560, 480); c.lineTo(760, 590); c.lineTo(1000, 500); c.lineTo(1220, 590); c.lineTo(1440, 530); c.lineTo(1440, GROUND); c.fill();
  c.fillStyle = 'rgba(150,190,230,.6)'; c.beginPath(); c.moveTo(560, 480); c.lineTo(620, 600); c.lineTo(500, 600); c.fill(); c.beginPath(); c.moveTo(1000, 500); c.lineTo(1060, 600); c.lineTo(950, 600); c.fill();
  gr = c.createLinearGradient(0, GROUND, 0, VH); gr.addColorStop(0, '#cfe6f6'); gr.addColorStop(1, '#6a8eb0');
  c.fillStyle = gr; c.fillRect(0, GROUND, VW, VH - GROUND);
  c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(0, GROUND, VW, 3);
}

function onDamage(b) {
  if (b.hp <= b.maxHp / 2 && b.phase === 1) { b.phase = 2; setBoss('roar', 1.6); hazards = []; SFX.roar(); }
}
function create() {
  return { x: 1000, y: HOVER - 200, w: 130, h: 110, face: -1, hp: 300, maxHp: 300, phase: 1,
    st: 'intro', t: 1.3, flash: 0, last: '', flap: 0, wing: 0, tilt: 0, cold: 0, frozen: 0, windDir: 1 };
}

BOSSES['ice-phoenix'] = {
  deflect: dfl({ tele: ['tele_dive'], atk: ['dive_go', 'skim'], rest: b => { b.y = GROUND - b.h; setBoss('rise', .6); } }),
  name: '冰凰', name2: '冰凰・暴雪',
  create, update, updateHazards, draw, drawHazards, drawFront, hzBox, onDamage,
  paintBG, noSnow: false, band: ['#cfe6f6', '#6a8eb0'],
  status: b => b.frozen > 0 ? '凍僵了！走路變慢' : `寒氣 ${Math.round(b.cold / COLD.max * 100)}%（站著不動會結霜）${b.st === 'storm_go' ? '｜暴風雪：結霜加倍' : ''}`,
  debug: { go: a => startAtk(a) },
  hint: b => b.phase === 2
    ? '提示：暴風雪時結霜加倍，頂著風走就不會凍僵；冰羽看地上的影子，站到兩根中間'
    : '提示：別在地上站著不動，霜圈滿了會凍僵（走路變很慢）；俯衝時彈刀成功牠會摔在地上'
};
})();
