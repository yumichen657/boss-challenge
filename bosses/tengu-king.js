// =====================================================================
// Boss：天狗王・颯（tengu-king）—— 第 25 關（最終關）
// 紅臉長鼻、背著黑色大翅膀的天狗王，手持八手羽扇，身邊繞著三根「天狗羽」。
// 機制「羽盾」：三根天狗羽繞在身邊時替牠擋傷害 —— 身邊每多一根羽毛，牠受到的傷害就少一些
//   （三根 ×0.65、兩根 ×0.85、一根 ×1.05、沒有 ×1.25）。
//   「羽刃」時羽毛會飛出去攻擊 → 這時候牠身邊沒有羽毛，正是打牠的好時機。
//   羽刃被黃光彈刀 → 那根羽毛被打斷，8 秒後才長回來。
// 招式（前搖只用動作表現；每一招都從牠身上或羽毛出來）：
//   羽刃：三根羽毛一根一根轉向你、發亮 0.5 秒 → 直直衝過你剛才的位置（往旁邊閃或跳），衝出去之後再飛回來；可以彈刀
//   天狗扇：羽扇壓低＝貼地的風刃（跳）、羽扇舉高＝頭上的風刃（別跳）；第二階段低高低連扇
//   神足：一陣旋風消失 → 出現在你頭上，影子越來越濃 → 往下踢（走開）；第二階段兩次
//   旋風：羽扇一揮，一道龍捲風從扇子前面慢慢往你那邊走，會把你吸過去（往外跑），走到牆邊就散掉
//   颯（第二階段）：張開翅膀飛高，三根羽毛同時對準你、交錯衝下來，接著貼地一扇
// =====================================================================
(() => {
const WINDUP = { blades: .5, fan: .58, dive: .5, tornado: .62, sa: .8 };
const RECOVER = { blades: .4, fan: .45, dive: .55, tornado: .45, sa: .5 };
const CHAIN = [.72, .86];
const FEATHER = { n: 3, r: 90, aim: .5, sp: 1350, regrow: 8, gap: .35 };
const RED = '220,50,40', WIND = '200,240,230', GOLD = '255,210,110';
const PK = () => boss.phase === 2 ? .82 : 1;
const P2 = () => boss.phase === 2;
const ATTACKS1 = ['blades', 'fan', 'dive', 'tornado'];
const ATTACKS2 = ['blades', 'fan', 'dive', 'tornado', 'sa', 'sa'];
const cx = () => boss.x + boss.w / 2, cy = () => boss.y + boss.h * .45;
const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2;
const orbiting = b => b.fe.filter(f => f.alive && f.st === 'orbit').length;

function pickAttack() {
  const b = boss, list = (P2() ? ATTACKS2 : ATTACKS1).filter(a => a !== b.last && !((a === 'blades' || a === 'sa') && !b.fe.some(f => f.alive)));
  const F = window.__forceAtk;
  if (F && (b.fI || 0) < F.length) { b.fI = (b.fI || 0) + 1; return b.last = F[b.fI - 1]; }
  return b.last = list[Math.floor(Math.random() * list.length)];
}
function startAtk(a) {
  const b = boss; a = a || pickAttack();
  b.atk = a; b.face = pcx() > cx() ? 1 : -1;
  if (a === 'fan') { b.seq = P2() ? (Math.random() < .5 ? ['lo', 'hi', 'lo'] : ['hi', 'lo', 'hi']) : [Math.random() < .5 ? 'lo' : 'hi']; b.sI = 0; }
  if (a === 'dive') b.left = P2() ? 2 : 1;
  setBoss('tele_' + a, WINDUP[a] * PK());
}
function recover(a) { setBoss('recover', RECOVER[a] * PK()); }
function orbitPos(b, f) { const a = timer * 1.6 + f.i * TAU / FEATHER.n; return [cx() + Math.cos(a) * FEATHER.r, cy() + Math.sin(a) * FEATHER.r * .6]; }
function launch(f, delay, tx, ty) {                            // 羽毛：轉向目標、發亮 → 衝過去 → 飛回來
  f.st = 'aim'; f.t = -delay; f.tx = tx; f.ty = ty;
}

function update(dt) {
  const b = boss, p = player;
  b.flash -= dt; b.t -= dt;
  b.fanA += ((b.fanT ?? 0) - b.fanA) * Math.min(1, dt * 12); b.fanT = 0;
  b.wing += ((b.wingT ?? 0) - b.wing) * Math.min(1, dt * 8); b.wingT = 0;
  const toP = pcx() - cx(), faceP = () => { b.face = toP > 0 ? 1 : -1; };
  if (b.st.startsWith('tele') && !b.sub) { b.sub = 1; SFX.windup(b.tMax); }

  // 天狗羽
  for (const f of b.fe) {
    if (!f.alive) { f.regrow -= dt; if (f.regrow <= 0) { f.alive = true; f.st = 'orbit'; [f.x, f.y] = orbitPos(b, f); ring(f.x, f.y, WIND); } continue; }
    if (f.st === 'orbit') { const [x, y] = orbitPos(b, f); f.x += (x - f.x) * Math.min(1, dt * 10); f.y += (y - f.y) * Math.min(1, dt * 10); f.ang = Math.atan2(f.ty0 ?? 0, 1); }
    else if (f.st === 'aim') {
      f.t += dt;
      if (f.t < 0) { const [x, y] = orbitPos(b, f); f.x += (x - f.x) * Math.min(1, dt * 10); f.y += (y - f.y) * Math.min(1, dt * 10); continue; }
      f.ang = Math.atan2(f.ty - f.y, f.tx - f.x);
      if (f.t >= FEATHER.aim) { f.st = 'dash'; f.vx = Math.cos(f.ang) * FEATHER.sp; f.vy = Math.sin(f.ang) * FEATHER.sp; b.lastF = f; SFX.dash(); }
    } else if (f.st === 'dash') {
      f.x += f.vx * dt; f.y += f.vy * dt;
      if (f.y > GROUND - 10) { f.y = GROUND - 10; f.vy = 0; f.vx = Math.sign(f.vx || 1) * FEATHER.sp; }   // 碰到地面就貼地滑出去
      const d = Math.hypot(clamp(f.x, p.x, p.x + p.w) - f.x, clamp(f.y, p.y, p.y + p.h) - f.y);
      if (nearD(d, 24)) hurtPlayer(1, f.x);
      if (Math.random() < .7) parts.push({ x: f.x, y: f.y, vx: -f.vx * .1, vy: -f.vy * .1, life: .3, max: .3, c: WIND, r: rand(2, 3) });
      if (f.x < -80 || f.x > VW + 80 || f.y < -80) { f.st = 'back'; f.t = 0; f.x = clamp(f.x, -60, VW + 60); }
    } else if (f.st === 'back') { const [x, y] = orbitPos(b, f); f.x += (x - f.x) * Math.min(1, dt * 4); f.y += (y - f.y) * Math.min(1, dt * 4); if (Math.hypot(x - f.x, y - f.y) < 20) f.st = 'orbit'; }
  }

  switch (b.st) {
    case 'intro': if (b.t <= 0) setBoss('idle', .4); break;
    case 'idle': faceP(); if (b.t <= 0) setBoss('walk', rand(.15, .3)); break;
    case 'walk':
      faceP(); b.x = clamp(b.x + b.face * (Math.abs(toP) > 260 ? 1 : 0) * 200 * dt, 30, VW - 30 - b.w);
      if (b.t <= 0) startAtk();
      break;

    // ---- 羽刃 ----
    case 'tele_blades': faceP(); b.fanT = 1; if (b.t <= 0) {
      b.fe.filter(f => f.alive && f.st === 'orbit').forEach((f, i) => launch(f, i * FEATHER.gap, pcx(), pcy()));
      setBoss('blade_go', 9);
    } break;
    case 'blade_go': {
      b.fanT = .6;
      for (const f of b.fe) if (f.st === 'aim' && f.t < 0 + .02 && f.t > -.02) { f.tx = pcx(); f.ty = pcy(); }   // 每根羽毛開始瞄準時才鎖定你的位置
      if (!b.fe.some(f => f.st === 'aim' || f.st === 'dash')) recover('blades');
      break;
    }

    // ---- 天狗扇 ----
    case 'tele_fan': { faceP(); const lo = b.seq[b.sI] === 'lo'; b.fanT = lo ? -1 : 1.4; if (b.t <= 0) { hazards.push({ type: 'gust', x: cx() + b.face * 70, dir: b.face, sp: P2() ? 760 : 700, lo }); SFX.swing('n3'); b.sI++; setBoss('fan_go', .22); } break; }
    case 'fan_go': b.fanT = b.seq[b.sI - 1] === 'lo' ? .6 : -.4; if (b.t <= 0) { if (b.sI < b.seq.length) setBoss('tele_fan', .4 * PK()); else recover('fan'); } break;

    // ---- 神足 ----
    case 'tele_dive': b.wingT = 1; if (b.t <= 0) { b.vanish = 1; SFX.blink(); for (let i = 0; i < 14; i++) parts.push({ x: cx() + rand(-40, 40), y: b.y + rand(0, b.h), vx: rand(-200, 200), vy: rand(-300, 0), life: .5, max: .5, c: WIND, r: rand(2, 4) }); setBoss('dive_hang', .62); b.dx = clamp(pcx() - b.w / 2, 30, VW - 30 - b.w); } break;
    case 'dive_hang': b.x += (b.dx - b.x) * Math.min(1, dt * 14); b.y = GROUND - b.h - 330; b.vanish = b.t > .4 ? 1 : 0; if (b.t <= 0) { b.x = b.dx; setBoss('dive_fall', .18); } break;
    case 'dive_fall': {
      const k = 1 - b.t / b.tMax; b.y = GROUND - b.h - 330 * (1 - k * k);
      if (hitBox(p, { x: b.x + 10, y: b.y + 20, w: b.w - 20, h: b.h - 20 })) hurtPlayer(1, cx());
      if (b.t <= 0) { b.y = GROUND - b.h; shake = 12; SFX.heavy(); dust(cx(), GROUND, 18); ring(cx(), GROUND - 10, WIND); setBoss('dive_land', .14); }
      break;
    }
    case 'dive_land': if (hitBox(p, { x: cx() - 110, y: GROUND - 110, w: 220, h: 110 })) hurtPlayer(1, cx()); if (b.t <= 0) { b.left--; if (b.left > 0) setBoss('tele_dive', .35 * PK()); else recover('dive'); } break;

    // ---- 旋風 ----
    case 'tele_tornado': faceP(); b.fanT = 1.2; if (b.t <= 0) { hazards.push({ type: 'tornado', x: cx() + b.face * 90, dir: b.face, sp: 230, life: 6 }); SFX.charge && SFX.charge(); recover('tornado'); } break;

    // ---- 颯 ----
    case 'tele_sa': b.wingT = 1.4; b.y = Math.max(GROUND - b.h - 120, b.y - 300 * dt); if (b.t <= 0) {
      const alive = b.fe.filter(f => f.alive);
      alive.forEach((f, i) => { f.st = 'aim'; f.t = -i * .22; f.tx = pcx() + (i - 1) * 70; f.ty = GROUND - 20; });
      setBoss('sa_go', 9);
    } break;
    case 'sa_go': b.wingT = 1.2; for (const f of b.fe) if (f.st === 'aim' && f.t > -.02 && f.t < .02) { f.tx = pcx() + (f.i - 1) * 70; } if (!b.fe.some(f => f.st === 'aim' || f.st === 'dash')) { b.seq = ['lo']; b.sI = 0; setBoss('sa_land', .4); } break;
    case 'sa_land': b.y = Math.min(GROUND - b.h, b.y + 900 * dt); if (b.t <= 0) { b.y = GROUND - b.h; setBoss('tele_fan', .45); } break;

    case 'recover': if (b.t <= 0) { if (Math.random() < CHAIN[P2() ? 1 : 0]) startAtk(); else setBoss('idle', P2() ? .15 : .3); } break;
    case 'roar':
      b.wingT = 1.4; shake = Math.max(shake, 5);
      if (b.t < 1.3 && !b.sub2) { b.sub2 = 1; p.vx = (toP > 0 ? 1 : -1) * 520; p.vy = -300; p.ground = false; for (let i = 0; i < 3; i++) ring(cx(), cy(), WIND, i * .15); for (const f of b.fe) { f.alive = true; f.st = 'orbit'; } }
      if (b.t <= 0) { b.sub2 = 0; setBoss('idle', .2); }
      break;
    case 'dead': if (Math.random() < .5) parts.push({ x: cx() + rand(-50, 50), y: b.y + rand(0, b.h), vx: rand(-60, 60), vy: rand(-160, -40), life: .9, max: .9, c: WIND, r: rand(2, 4) }); break;
  }
  if (!['dive_hang', 'dive_fall', 'tele_sa', 'sa_go', 'sa_land'].includes(b.st)) b.y = GROUND - b.h;
  if (b.st !== 'dive_hang') b.vanish = 0;

  const body = { x: b.x + 14, y: b.y + 30, w: b.w - 28, h: b.h - 30 };
  if (!['dead', 'intro', 'dive_hang', 'dive_fall', 'tele_sa', 'sa_go'].includes(b.st) && overlap(p, body) && p.dashT <= 0) {
    if (pcx() < cx()) p.x = Math.min(p.x, body.x - p.w); else p.x = Math.max(p.x, body.x + body.w);
    p.x = clamp(p.x, 8, VW - 8 - p.w);
  }
}

function hzBox(h) {
  if (h.type === 'gust') return h.lo ? { x: h.x - 40, y: GROUND - 64, w: 80, h: 64 } : { x: h.x - 40, y: GROUND - 236, w: 80, h: 112 };
  if (h.type === 'tornado') return { x: h.x - 44, y: GROUND - 260, w: 88, h: 260 };
  return null;
}
function updateHazards(dt) {
  const p = player;
  for (const h of hazards) {
    if (h.dead) continue;
    if (h.type === 'gust') { h.x += h.dir * h.sp * dt; if (h.x < -80 || h.x > VW + 80) h.dead = true; }
    else if (h.type === 'tornado') {
      h.x += h.dir * h.sp * dt; h.life -= dt;
      const d = h.x - pcx(); if (Math.abs(d) < 360 && Math.abs(d) > 30) p.x = clamp(p.x + Math.sign(d) * (p.ground ? 120 : 70) * dt, 8, VW - 8 - p.w);   // 把你吸過去
      if (Math.random() < .9) parts.push({ x: h.x + rand(-50, 50), y: GROUND - rand(0, 250), vx: rand(-80, 80), vy: rand(-120, -20), life: .4, max: .4, c: WIND, r: rand(2, 3) });
      if (h.x < 40 || h.x > VW - 40 || h.life <= 0) h.dead = true;
    }
    const box = hzBox(h);
    if (box && hitBox(p, box)) hurtPlayer(1, h.x);
  }
  hazards = hazards.filter(h => !h.dead);
}

// ---------------------------------------------------------------------
// 繪圖：紅臉長鼻、山伏裝、背後黑色大翅膀、八手羽扇、身邊的天狗羽
// ---------------------------------------------------------------------
function drawFeather(x, y, ang, glow) {
  g.save(); g.translate(x, y); g.rotate(ang); g.scale(1.5, 1.5);
  if (glow) glowDot(0, 0, 34, [[0, GOLD, .6 * glow], [1, GOLD, 0]]);
  g.fillStyle = '#1a1a22'; g.beginPath(); g.moveTo(34, 0); g.quadraticCurveTo(0, -12, -30, -4); g.lineTo(-30, 4); g.quadraticCurveTo(0, 12, 34, 0); g.fill(); g.strokeStyle = `rgba(${WIND},.9)`; g.lineWidth = 1.5; g.stroke();
  g.strokeStyle = 'rgba(240,240,240,.9)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(34, 0); g.lineTo(-30, 0); g.stroke();
  g.restore();
}
function draw() {
  const b = boss, wf = b.flash > 0 ? '#ffffff' : null;
  if (b.st === 'dead' && b.t < 1.6) g.globalAlpha = Math.max(0, b.t / 1.6);
  if (b.st === 'dive_hang' || b.st === 'dive_fall') { const k = b.st === 'dive_hang' ? 1 - b.t / b.tMax : 1; g.fillStyle = `rgba(10,20,20,${.25 + .45 * k})`; g.beginPath(); g.ellipse((b.st === 'dive_hang' ? b.dx : b.x) + b.w / 2, GROUND - 2, 100, 13, 0, 0, TAU); g.fill(); }
  for (const f of b.fe) if (f.alive) drawFeather(f.x, f.y, f.st === 'orbit' || f.st === 'back' ? timer * 1.6 + f.i * TAU / FEATHER.n + PI / 2 : f.ang, f.st === 'aim' && f.t >= 0 ? .5 + .5 * f.t / FEATHER.aim : 0);
  if (b.vanish) { g.globalAlpha = 1; return; }
  const tele = b.st.startsWith('tele'), k = tele ? clamp(1 - b.t / b.tMax, 0, 1) : 0;
  g.save(); g.translate(cx(), b.y + b.h); g.scale(b.face, 1);
  // 翅膀
  for (const s of [1, .8]) { g.save(); g.translate(-20, -150); g.rotate(-.5 - b.wing * .6 * s + Math.sin(timer * 3) * .05); g.scale(s, s); g.fillStyle = wf || '#15151c'; g.beginPath(); g.moveTo(0, 0); for (let i = 0; i < 6; i++) { const a = -PI * .95 + i * .2, r = 150 - i * 10; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); g.lineTo(Math.cos(a + .1) * r * .75, Math.sin(a + .1) * r * .75); } g.closePath(); g.fill(); g.restore(); }
  // 山伏裝
  g.fillStyle = wf || '#e8e0d0'; g.beginPath(); g.moveTo(-30, -150); g.lineTo(-40, 0); g.lineTo(40, 0); g.lineTo(30, -150); g.closePath(); g.fill();
  g.fillStyle = wf || '#3a5a40'; g.fillRect(-36, -100, 72, 14);
  for (let i = 0; i < 3; i++) { g.fillStyle = wf || '#f0a020'; g.beginPath(); g.arc(-12 + i * 12, -140, 5, 0, TAU); g.fill(); }   // 梵天（毛球）
  // 臉：紅臉、長鼻、白眉
  g.fillStyle = wf || '#c8281c'; g.beginPath(); g.ellipse(4, -176, 20, 22, 0, 0, TAU); g.fill();
  g.beginPath(); g.moveTo(18, -180); g.lineTo(50 + 6 * k, -172); g.lineTo(18, -166); g.fill();
  g.fillStyle = wf || '#f4f0e8'; g.fillRect(-4, -190, 22, 4); g.beginPath(); g.moveTo(-14, -160); g.quadraticCurveTo(0, -130, 18, -160); g.fill();
  g.fillStyle = `rgba(255,220,120,${.7 + .3 * k})`; g.fillRect(8, -184, 7, 3);
  g.fillStyle = wf || '#15151c'; g.fillRect(-6, -206, 20, 10);   // 頭襟
  // 羽扇
  g.save(); g.translate(30, -130); g.rotate(-b.fanA * .9);
  g.strokeStyle = wf || '#6a4a2a'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 0); g.lineTo(40, 0); g.stroke();
  g.fillStyle = wf || '#2a7a5a'; g.beginPath(); g.moveTo(36, 0); for (let i = 0; i < 8; i++) { const a = -.9 + i * .26; g.lineTo(36 + Math.cos(a) * 60, Math.sin(a) * 60); g.lineTo(36 + Math.cos(a + .13) * 46, Math.sin(a + .13) * 46); } g.closePath(); g.fill();
  g.restore();
  g.restore(); g.globalAlpha = 1;
}
function drawHazards() {
  for (const h of hazards) {
    if (h.type === 'gust') {                                   // 風刃：一彎綠白色的月牙
      const y = h.lo ? GROUND - 32 : GROUND - 180;
      g.strokeStyle = `rgba(${WIND},.9)`; g.lineWidth = 10; g.lineCap = 'round'; g.beginPath(); g.arc(h.x - h.dir * 30, y, h.lo ? 34 : 56, h.dir > 0 ? -1.1 : PI - 1.1, h.dir > 0 ? 1.1 : PI + 1.1); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 3; g.stroke();
    } else if (h.type === 'tornado') {
      g.strokeStyle = `rgba(${WIND},.55)`; g.lineWidth = 4;
      for (let i = 0; i < 9; i++) { const y = GROUND - i * 30, r = 18 + i * 6, ph = timer * 12 + i; g.beginPath(); g.ellipse(h.x + Math.sin(ph * .3) * 6, y, r, 6, 0, 0, TAU); g.stroke(); }
    }
  }
}

function paintBG(c) {                                         // 鞍馬山頂：雲海、杉樹林、天狗的山門
  let gr = c.createLinearGradient(0, 0, 0, GROUND);
  gr.addColorStop(0, '#1a2a3a'); gr.addColorStop(.6, '#4a6a7a'); gr.addColorStop(1, '#a8c0c0');
  c.fillStyle = gr; c.fillRect(0, 0, VW, VH);
  c.fillStyle = 'rgba(240,245,250,.5)'; for (let i = 0; i < 8; i++) { c.beginPath(); c.ellipse((i * 211) % VW, 520 + (i % 3) * 20, 180, 30, 0, 0, TAU); c.fill(); }   // 雲海
  c.fillStyle = 'rgba(20,40,34,.95)';                                     // 杉樹
  for (let i = 0; i < 16; i++) { const x = (i * 97) % VW, h = 160 + (i % 4) * 40; c.beginPath(); c.moveTo(x, GROUND); c.lineTo(x + 30, GROUND - h); c.lineTo(x + 60, GROUND); c.fill(); }
  c.fillStyle = 'rgba(120,30,24,.85)'; const tx = 720; c.fillRect(tx - 90, 560, 14, 180); c.fillRect(tx + 76, 560, 14, 180); c.fillRect(tx - 120, 546, 240, 14);
  gr = c.createLinearGradient(0, GROUND, 0, VH); gr.addColorStop(0, '#4a5a4a'); gr.addColorStop(1, '#141c18');
  c.fillStyle = gr; c.fillRect(0, GROUND, VW, VH - GROUND);
  c.fillStyle = 'rgba(220,240,230,.3)'; c.fillRect(0, GROUND, VW, 3);
}
function drawBack() {                                          // 飄著的黑羽毛
  g.fillStyle = 'rgba(20,20,26,.5)';
  for (let i = 0; i < 10; i++) { const x = (i * 151 + timer * 30) % VW, y = (i * 83 + timer * 50) % GROUND; g.save(); g.translate(x, y); g.rotate(timer + i); g.fillRect(-8, -2, 16, 4); g.restore(); }
}

function onDamage(b) {
  if (b.hp <= b.maxHp / 2 && b.phase === 1) { b.phase = 2; b.vanish = 0; setBoss('roar', 1.6); hazards = []; SFX.roar(); }
}
function create() {
  const b = { x: 1000, y: GROUND - 210, w: 90, h: 210, face: -1, hp: 480, maxHp: 480, phase: 1,
    st: 'intro', t: 1.2, flash: 0, last: '', fanA: 0, wing: 0, vanish: 0 };
  b.fe = [0, 1, 2].map(i => ({ i, alive: true, st: 'orbit', x: 1045, y: GROUND - 120, t: 0, regrow: 0, ang: 0 }));
  return b;
}

BOSSES['tengu-king'] = {
  deflect: dfl({ tele: ['tele_dive', 'dive_hang'], atk: ['blade_go', 'sa_go', 'dive_fall', 'dive_land'],
    rest: b => {
      const f = b.lastF;
      if ((b.st === 'blade_go' || b.st === 'sa_go') && f && f.alive) { f.alive = false; f.regrow = FEATHER.regrow; f.st = 'orbit'; texts.push({ x: f.x, y: f.y - 20, t: 1, m: 1, s: '斷羽！', col: GOLD }); SFX.shatter(); }
      for (const q of b.fe) if (q.st === 'aim' || q.st === 'dash') q.st = 'back';
      b.vanish = 0; b.y = GROUND - b.h; setBoss('idle', .5);
    } }),
  name: '天狗王・颯', name2: '天狗王・颯・神風',
  create, update, updateHazards, draw, drawHazards, hzBox, onDamage,
  paintBG, drawBack, noSnow: true, band: ['#4a5a4a', '#141c18'],
  immune: b => b.st === 'dive_hang',
  dmgMul: b => 1.25 - .2 * orbiting(b),
  status: b => `身邊的天狗羽 ${orbiting(b)} 根（受到的傷害 ×${(1.25 - .2 * orbiting(b)).toFixed(2)}）${b.fe.some(f => !f.alive) ? '｜斷羽 ' + b.fe.filter(f => !f.alive).length : ''}`,
  debug: { go: a => startAtk(a) },
  hint: b => b.phase === 2
    ? '提示：颯的三根羽毛交錯衝下來，接著貼地一扇；羽刃衝出去時牠身邊沒有羽毛，趁那時候打'
    : '提示：身邊的天狗羽越多牠越硬；羽刃發亮 0.5 秒後才衝，往旁邊閃或跳，被彈刀的羽毛會斷掉 8 秒'
};
})();
