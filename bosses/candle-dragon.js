// =====================================================================
// Boss：燭龍（candle-dragon）—— 第 18 關
// 人面蛇身的赤色巨龍，身體盤在整個背景裡，嘴裡銜著一根燭。傳說牠「睜眼為晝、閉眼為夜」。
// 機制「晝夜」：睜眼（晝）7 秒 ↔ 閉眼（夜）8 秒（第二階段 6／7 秒），中間 0.8 秒眼皮張闔時不出招。
//   晝：龍頭高高在背景前面（要跳起來打），會用龍爪、燭火息、甩尾、龍目凝視。
//   夜：天變暗，龍頭垂到地面附近（站著就打得到），受到的傷害 ×1.3。
//   睜眼時黃光彈刀成功 → 牠痛得立刻閉眼（變成夜）。
// 招式（前搖只用動作表現；每一招都從牠身上出來）：
//   晝・龍爪：背景裡伸出一隻巨爪，地上的影子越來越濃 → 砸下來（走開）；砸完插在地上 2 秒（擋路、也擋目光）；連兩隻（第二階段三隻）；可以彈刀
//   晝・燭火息：龍頭往後仰、燭火變亮 → 火焰噴在牠前面的地上，往場地另一邊掃過去（跳過火線），停一下再掃回來（第二階段掃三趟）
//   晝・甩尾：場邊冒出尾巴尖、壓低＝貼地掃（跳）、舉高＝頭上掃（別跳）；一低一高（第二階段再多一次）
//   晝・龍目凝視：眼睛發亮 → 目光變成地上的一圈光，從離你遠的地方開始追著你 2.6 秒（比你走路慢，而且轉向要時間）；站在光圈裡 0.8 秒會被燒（冒火柱），
//     站在插在地上的龍爪底下光照不到；凝視到一半會再砸一隻爪（先看到地上的影子）
//   夜・龍咬：龍頭往後縮、嘴張開 → 往前咬過整個場地：龍頭抬高（比你頭高一點）＝站在地上別跳；龍頭貼地＝跳過去；
//     來回兩次、每次高低相反（第二階段三次）；可以彈刀
//   夜・寒吹：「吹為冬」—— 龍頭朝你吐出寒風 1.8 秒，把你往外推（空中推力減半），風裡夾著貼地的冰浪（跳）；風一停冰浪就碎掉
// =====================================================================
(() => {
const WINDUP = { claw: .7, breath: .66, tail: .6, gaze: .62, bite: .62, blow: .6 };
const RECOVER = { claw: .45, breath: .5, tail: .45, gaze: .4, bite: .55, blow: .45 };
const CHAIN = [.76, .86];
const EYE = { open: [7, 6], closed: [8, 7], blink: .8 }, GAZE = { r: 70, sp: [170, 200], burn: .8, t: [2.6, 3.0], acc: 420 };
const FIRE = '255,150,60', GOLD = '255,215,120', ICE = '170,220,255', RED = '200,40,30';
const PK = () => boss.phase === 2 ? .84 : 1;
const P2 = () => boss.phase === 2;
const DAY = ['claw', 'breath', 'tail', 'gaze'], NIGHT = ['bite', 'bite', 'blow'];
const pcx = () => player.x + player.w / 2;
const cx = () => boss.x + boss.w / 2;
const isDay = b => b.eye === 'open';

function pickAttack() {
  const b = boss, list = (isDay(b) ? DAY : NIGHT).filter(a => a !== b.last || (!isDay(b)));
  const F = window.__forceAtk;
  if (F && (b.fI || 0) < F.length) { const a = F[b.fI]; if ((DAY.includes(a) && isDay(b)) || (NIGHT.includes(a) && !isDay(b) && b.eye === 'closed')) { b.fI++; return b.last = a; } }
  return b.last = list[Math.floor(Math.random() * list.length)];
}
function startAtk(a) {
  const b = boss; a = a || pickAttack();
  b.atk = a; b.face = pcx() > cx() ? 1 : -1;
  b.left = (a === 'claw' || a === 'bite' || a === 'breath') ? (P2() ? 3 : 2) : 1;
  if (a === 'tail') { b.seq = Math.random() < .5 ? ['lo', 'hi'] : ['hi', 'lo']; if (P2()) b.seq.push(Math.random() < .5 ? 'lo' : 'hi'); b.sI = 0; }
  if (a === 'claw') b.clawX = clamp(pcx(), 110, VW - 110);
  if (a === 'bite') b.biteLo = Math.random() < .5;
  setBoss('tele_' + a, WINDUP[a] * PK());
}
function recover(a) { setBoss('recover', RECOVER[a] * PK()); }
function setEye(e) {
  const b = boss; b.eye = e;
  b.eyeT = e === 'open' ? EYE.open[P2() ? 1 : 0] : e === 'closed' ? EYE.closed[P2() ? 1 : 0] : EYE.blink;
  if (e === 'opening') { b.gx = clamp(pcx() + (pcx() < VW / 2 ? 420 : -420), 60, VW - 60); b.heat = 0; }
  SFX.blink();
}
const headTargetY = b => b.st === 'tele_bite' || b.st === 'bite_go' ? (b.biteLo ? GROUND - b.h : GROUND - 250) : b.eye === 'open' || b.eye === 'opening' ? GROUND - 212 : GROUND - 160;   // 晝：跳起來打得到；夜：站著打得到；龍咬：抬到頭的高度

function update(dt) {
  const b = boss, p = player;
  b.flash -= dt; b.t -= dt;
  b.lid += (((b.eye === 'open' || b.eye === 'closing') ? 1 : 0) - b.lid) * Math.min(1, dt * 5);
  b.mouth += ((b.mouthT ?? 0) - b.mouth) * Math.min(1, dt * 12); b.mouthT = 0;
  b.pull += ((b.pullT ?? 0) - b.pull) * Math.min(1, dt * 10); b.pullT = 0;
  // 晝夜
  if (!['intro', 'dead', 'roar'].includes(b.st)) {
    b.eyeT -= dt;
    if (b.eyeT <= 0) setEye(b.eye === 'open' ? 'closing' : b.eye === 'closing' ? 'closed' : b.eye === 'closed' ? 'opening' : 'open');
  }
  b.night += ((b.eye === 'closed' || b.eye === 'closing' ? 1 : 0) - b.night) * Math.min(1, dt * 2.5);
  // 龍頭的位置
  const ty = headTargetY(b) - b.pull * 30;
  b.y += (ty - b.y) * Math.min(1, dt * (b.st === 'tele_bite' ? 8 : 3));
  const toP = pcx() - cx(), faceP = () => { b.face = toP > 0 ? 1 : -1; };
  if (b.st.startsWith('tele') && !b.sub) { b.sub = 1; SFX.windup(b.tMax); }
  const blinking = b.eye === 'opening' || b.eye === 'closing';

  // 龍目凝視：光圈追著你
  if (b.st === 'gaze_go') {
    const sp = GAZE.sp[P2() ? 1 : 0], d = pcx() - b.gx, want = clamp(d * 4, -sp, sp);   // 目光有慣性：轉向要時間（穿過光圈時它會衝過頭）
    b.gv += clamp(want - b.gv, -GAZE.acc * dt, GAZE.acc * dt); b.gx = clamp(b.gx + b.gv * dt, 40, VW - 40);
    const inSpot = Math.abs(pcx() - b.gx) < GAZE.r + p.w / 2 && !covered(pcx());
    if (inSpot) { b.heat += dt; if (b.heat >= GAZE.burn) { b.heat = 0; hazards.push({ type: 'pyre', x: b.gx, act: .15, life: .45 }); SFX.slam(); shake = Math.max(shake, 7); } }
    else b.heat = Math.max(0, b.heat - dt * 2);
  } else b.heat = 0;

  switch (b.st) {
    case 'intro': if (b.t <= 0) setBoss('idle', .4); break;
    case 'idle': faceP(); if (b.t <= 0) setBoss('walk', rand(.2, .4)); break;
    case 'walk':
      faceP(); b.x = clamp(b.x + b.face * (Math.abs(toP) > 160 ? 1 : 0) * 160 * dt, 60, VW - 60 - b.w);
      if (b.t <= 0) { if (!blinking) startAtk(); else setBoss('idle', .2); }
      break;

    // ---- 晝・龍爪 ----
    case 'tele_claw': b.mouthT = .3; if (b.t <= 0) { clawHit(b.clawX); setBoss('claw_hit', .15); } break;
    case 'claw_hit':
      if (b.t <= 0) { b.left--; if (b.left > 0) { b.clawX = clamp(pcx(), 110, VW - 110); setBoss('claw_wind', .5 * PK()); } else recover('claw'); }
      break;
    case 'claw_wind': if (b.t <= 0) { clawHit(b.clawX); setBoss('claw_hit', .15); } break;

    // ---- 晝・燭火息 ----
    case 'tele_breath': faceP(); b.pullT = 1; b.mouthT = .6; if (b.t <= 0) { breathGo(); } break;
    case 'breath_go': {
      b.mouthT = 1; b.pullT = -.3;
      const k = clamp(1 - b.t / b.tMax, 0, 1); b.fx = b.fx0 + (b.fx1 - b.fx0) * k;
      if (hitBox(p, { x: b.fx - 36, y: GROUND - 58, w: 72, h: 58 })) hurtPlayer(1, b.fx);
      if (Math.random() < .9) parts.push({ x: b.fx + rand(-30, 30), y: GROUND - rand(0, 60), vx: rand(-60, 60), vy: rand(-220, -80), life: .45, max: .45, c: FIRE, r: rand(3, 5) });
      if (b.t <= 0) { b.left--; if (b.left > 0) { const t0 = b.fx0; b.fx0 = b.fx1; b.fx1 = t0; b.bT = b.tMax; setBoss('breath_turn', .45); } else recover('breath'); }
      break;
    }

    case 'breath_turn': b.mouthT = .5; b.pullT = .6; if (b.t <= 0) { setBoss('breath_go', b.bT); SFX.heavy(); } break;   // 掃回來之前停一下（讓你落地）

    // ---- 晝・甩尾 ----
    case 'tele_tail': if (b.t <= 0) {
      const lo = b.seq[b.sI] === 'lo', from = pcx() < VW / 2 ? 1 : -1;      // 從離你遠的那一邊掃過來
      hazards.push({ type: 'tail', x: from > 0 ? VW + 80 : -80, dir: -from, sp: 1500, lo });
      SFX.dash(); setBoss('tail_go', 9);
    } break;
    case 'tail_go': if (!hazards.some(h => h.type === 'tail')) { b.sI++; if (b.sI < b.seq.length) setBoss('tele_tail', .5 * PK()); else recover('tail'); } break;

    // ---- 晝・龍目凝視 ----
    case 'tele_gaze': faceP(); if (b.t <= 0) { b.gx = clamp(pcx() + (pcx() < VW / 2 ? 380 : -380), 60, VW - 60); b.gv = 0; b.heat = 0; b.gc = P2() ? 1.2 : 1.8; setBoss('gaze_go', GAZE.t[P2() ? 1 : 0]); SFX.charge && SFX.charge(); } break;
    case 'gaze_go':
      b.gc -= dt; if (b.gc <= 0) { b.gc = 99; clawHit(clamp(pcx(), 110, VW - 110), .75); }   // 凝視中途再砸一隻爪（看地上的影子）
      if (b.t <= 0) recover('gaze');
      break;

    // ---- 夜・龍咬 ----
    case 'tele_bite': faceP(); b.pullT = 1; b.mouthT = 1; if (b.t <= 0) { b.bx0 = b.x; b.vx = b.face * (P2() ? 1350 : 1250); setBoss('bite_go', 2); SFX.dash(); } break;
    case 'bite_go': {
      b.mouthT = .2; b.x += b.vx * dt; b.y = b.biteLo ? GROUND - b.h : GROUND - 250;
      if (hitBox(p, { x: b.x, y: b.y + 6, w: b.w, h: b.h - 12 })) hurtPlayer(1, cx());
      if (b.x < 30 || b.x + b.w > VW - 30) {
        b.x = clamp(b.x, 30, VW - 30 - b.w); b.left--; shake = 8; SFX.slam();
        if (b.left > 0) { b.face = -b.face; b.biteLo = !b.biteLo; setBoss('tele_bite', .5 * PK()); } else recover('bite');
      }
      break;
    }

    // ---- 夜・寒吹 ----
    case 'tele_blow': faceP(); b.pullT = .6; b.mouthT = .7; if (b.t <= 0) { setBoss('blow_go', 1.8); b.wv = .25; SFX.charge && SFX.charge(); } break;
    case 'blow_go': {
      b.mouthT = .8;
      const dir = pcx() > cx() ? 1 : -1, push = (p.ground ? 220 : 110);
      p.x = clamp(p.x + dir * push * dt, 8, VW - 8 - p.w);
      b.wv -= dt; if (b.wv <= 0) { b.wv = P2() ? .72 : .85; const sx = cx() + dir * 70; if (Math.abs(pcx() - sx) > 140) hazards.push({ type: 'frost', x: sx, dir, sp: 500 }); }   // 太靠近龍頭時不從你身上冒出來
      if (Math.random() < .9) parts.push({ x: cx() + dir * rand(60, 200), y: b.y + b.h * .7 + rand(-40, 120), vx: dir * rand(400, 700), vy: rand(-30, 60), life: .6, max: .6, c: ICE, r: rand(1.5, 3) });
      if (b.t <= 0) { for (const h of hazards) if (h.type === 'frost') { h.dead = true; for (let i = 0; i < 6; i++) parts.push({ x: h.x + rand(-16, 16), y: GROUND - rand(0, 40), vx: rand(-80, 80), vy: rand(-160, -40), life: .4, max: .4, c: ICE, r: rand(2, 3) }); } recover('blow'); }   // 風停了冰浪就碎掉（不會跟下一招的龍咬疊在一起）
      break;
    }

    case 'recover': if (b.t <= 0) { if (Math.random() < CHAIN[P2() ? 1 : 0] && !blinking) startAtk(); else setBoss('idle', P2() ? .15 : .3); } break;
    case 'roar':
      b.mouthT = 1; shake = Math.max(shake, 5);
      if (b.t < 1.3 && !b.sub2) { b.sub2 = 1; p.vx = (toP > 0 ? 1 : -1) * 520; p.vy = -300; p.ground = false; for (let i = 0; i < 3; i++) ring(cx(), b.y + 60, GOLD, i * .15); }
      if (b.t <= 0) { b.sub2 = 0; setEye('opening'); setBoss('idle', .2); }
      break;
    case 'dead': if (Math.random() < .5) parts.push({ x: cx() + rand(-60, 60), y: b.y + rand(0, b.h), vx: rand(-60, 60), vy: rand(-160, -40), life: .9, max: .9, c: FIRE, r: rand(2, 4) }); break;
  }

  // 插在地上的龍爪：擋路
  for (const h of hazards) if (h.type === 'claw' && h.ph === 'plant') {
    const body = { x: h.x - 70, y: GROUND - 160, w: 140, h: 160 };
    if (overlap(p, body) && p.dashT <= 0 && p.y + p.h > body.y + 20) { if (pcx() < h.x) p.x = Math.min(p.x, body.x - p.w); else p.x = Math.max(p.x, body.x + body.w); p.x = clamp(p.x, 8, VW - 8 - p.w); }
  }
}
function covered(x) { return hazards.some(h => h.type === 'claw' && h.ph === 'plant' && Math.abs(h.x - x) < 110); }
function clawHit(x, warn) {
  const b = boss; hazards.push({ type: 'claw', x, ph: warn ? 'warn' : 'drop', t: 0, drop: .14, warn: warn || 0, side: x < VW / 2 ? -1 : 1 });
}
function breathGo() {
  const b = boss, dir = b.face;
  b.fx0 = clamp(cx() + dir * 60, 40, VW - 40); b.fx1 = dir > 0 ? VW - 30 : 30;
  setBoss('breath_go', Math.abs(b.fx1 - b.fx0) / 600); SFX.heavy();
}

function hzBox(h) {
  if (h.type === 'claw' && h.ph === 'hit') return { x: h.x - 100, y: 0, w: 200, h: GROUND };
  if (h.type === 'tail') return h.lo ? { x: h.x - 90, y: GROUND - 70, w: 180, h: 70 } : { x: h.x - 90, y: GROUND - 250, w: 180, h: 120 };
  if (h.type === 'frost') return { x: h.x - 22, y: GROUND - 46, w: 44, h: 46 };
  if (h.type === 'pyre' && h.act > 0) return { x: h.x - GAZE.r, y: GROUND - 200, w: GAZE.r * 2, h: 200 };
  return null;
}
function updateHazards(dt) {
  for (const h of hazards) {
    if (h.dead) continue;
    if (h.type === 'claw') {
      h.t += dt;
      if (h.ph === 'warn' && h.t >= h.warn) { h.ph = 'drop'; h.t = 0; }
      else if (h.ph === 'drop' && h.t >= h.drop) { h.ph = 'hit'; h.t = 0; shake = Math.max(shake, 14); SFX.heavy(); dust(h.x, GROUND, 24); ring(h.x, GROUND - 10, FIRE); }
      else if (h.ph === 'hit' && h.t >= .14) { h.ph = 'plant'; h.t = 0; }
      else if (h.ph === 'plant' && h.t >= 2.0) { h.ph = 'lift'; h.t = 0; }
      else if (h.ph === 'lift' && h.t >= .4) h.dead = true;
    } else if (h.type === 'tail' || h.type === 'frost') {
      h.x += h.dir * h.sp * dt;
      if (h.x < -140 || h.x > VW + 140) h.dead = true;
    } else if (h.type === 'pyre') { h.act -= dt; h.life -= dt; if (h.life <= 0) h.dead = true; }
    const box = hzBox(h);
    if (box && hitBox(player, box)) hurtPlayer(1, h.x);
  }
  hazards = hazards.filter(h => !h.dead);
}

// ---------------------------------------------------------------------
// 繪圖
// ---------------------------------------------------------------------
function bodyPath(b) {                                         // 背景裡盤著的龍身（脖子從背景伸到龍頭）
  const hx = cx(), hy = b.y + b.h * .4;
  return [[-200, 260], [260, 120], [620, 300], [980, 140], [1300, 330], [1640, 200], [hx + 200 * (hx < VW / 2 ? 1 : -1), hy - 160], [hx, hy]];
}
function drawBody(b) {
  const P = bodyPath(b);
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const [w, c] of [[118, '#4a0e0a'], [96, '#8a1c14'], [40, 'rgba(255,140,80,.18)']]) {
    g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(P[0][0], P[0][1]);
    for (let i = 1; i < P.length - 1; i++) { const mx = (P[i][0] + P[i + 1][0]) / 2, my = (P[i][1] + P[i + 1][1]) / 2; g.quadraticCurveTo(P[i][0], P[i][1], mx, my); }
    g.lineTo(P[P.length - 1][0], P[P.length - 1][1]); g.stroke();
  }
  g.fillStyle = 'rgba(255,190,120,.2)';                         // 鱗片的亮點
  for (let i = 0; i < 40; i++) { const t = i / 40, k = Math.floor(t * (P.length - 1)), u = t * (P.length - 1) - k, a = P[k], c = P[Math.min(P.length - 1, k + 1)]; g.beginPath(); g.arc(a[0] + (c[0] - a[0]) * u, a[1] + (c[1] - a[1]) * u - 20, 6, 0, TAU); g.fill(); }
}
function drawBack() {
  const b = boss; if (!b) return;
  drawBody(b);
  if (b.night > .02) { g.fillStyle = `rgba(8,14,40,${.45 * b.night})`; g.fillRect(0, 0, VW, GROUND); }
}
function draw() {
  const b = boss, wf = b.flash > 0 ? '#ffffff' : null;
  if (b.st === 'dead' && b.t < 1.6) g.globalAlpha = Math.max(0, b.t / 1.6);
  const x = cx(), y = b.y + b.h / 2, tele = b.st.startsWith('tele'), k = tele ? clamp(1 - b.t / b.tMax, 0, 1) : 0;
  g.save(); g.translate(x, y); g.scale(b.face, 1);
  // 鬃毛
  g.fillStyle = wf || '#e8a040'; for (let i = 0; i < 7; i++) { const a = PI * .55 + i * .18; g.beginPath(); g.moveTo(Math.cos(a) * 50, Math.sin(a) * -50); g.lineTo(Math.cos(a) * (96 + Math.sin(timer * 3 + i) * 6), -Math.sin(a) * (96 + Math.sin(timer * 3 + i) * 6)); g.lineTo(Math.cos(a + .1) * 50, -Math.sin(a + .1) * 50); g.closePath(); g.fill(); }
  // 人面（紅色）
  g.fillStyle = wf || '#b8281c'; g.beginPath(); g.ellipse(0, 0, 74, 58, 0, 0, TAU); g.fill();
  g.fillStyle = wf || '#d84a30'; g.beginPath(); g.ellipse(30, 8, 46, 34, 0, 0, TAU); g.fill();
  // 直立的龍眼（睜眼＝晝）
  const lid = b.lid;
  g.fillStyle = '#2a0806'; g.beginPath(); g.ellipse(20, -16, 9, 22, 0, 0, TAU); g.fill();
  if (lid > .05) { g.fillStyle = `rgba(255,230,140,${.6 + .4 * lid})`; g.beginPath(); g.ellipse(20, -16, 7, 20 * lid, 0, 0, TAU); g.fill(); g.fillStyle = '#2a0806'; g.fillRect(18, -16 - 16 * lid, 4, 32 * lid); }
  // 嘴＋燭
  const m = b.mouth;
  g.fillStyle = '#2a0806'; g.beginPath(); g.ellipse(52, 30, 22, 6 + 14 * m, 0, 0, TAU); g.fill();
  g.fillStyle = wf || '#f4ecd8'; g.fillRect(56, 6 - 10 * m, 10, 36);
  const fl = (b.st === 'tele_breath' ? .6 + .8 * k : 1) * (1 - .6 * b.night);
  glowDot(61, -4 - 10 * m, 30 * fl + 10, [[0, GOLD, .8], [1, FIRE, 0]]);
  g.fillStyle = '#fff3c0'; g.beginPath(); g.ellipse(61, -6 - 10 * m, 5, 10 * fl + 3, 0, 0, TAU); g.fill();
  // 角
  g.fillStyle = wf || '#f0d8a0'; g.beginPath(); g.moveTo(-10, -50); g.quadraticCurveTo(-30, -110, -70, -120); g.quadraticCurveTo(-36, -96, -26, -46); g.fill();
  g.restore(); g.globalAlpha = 1;
}
function drawHazards() {
  const b = boss;
  for (const h of hazards) {
    if (h.type === 'claw' && h.ph === 'warn') { const k = h.t / h.warn; g.fillStyle = `rgba(20,0,0,${.2 + .45 * k})`; g.beginPath(); g.ellipse(h.x, GROUND - 2, 100 * (1.3 - .3 * k), 14, 0, 0, TAU); g.fill(); g.strokeStyle = `rgba(${FIRE},${.4 + .5 * k})`; g.lineWidth = 2; g.beginPath(); g.ellipse(h.x, GROUND - 2, 100, 14, 0, 0, TAU); g.stroke(); continue; }
    if (h.type === 'claw') {                                  // 巨爪：從背景伸出來，砸到地上
      const k = h.ph === 'drop' ? h.t / h.drop : h.ph === 'lift' ? 1 - h.t / .4 : 1;
      const top = -200 + (GROUND - 160 + 200) * k;
      g.strokeStyle = '#6a140e'; g.lineWidth = 70; g.lineCap = 'round'; g.beginPath(); g.moveTo(h.x + h.side * 260, -40); g.quadraticCurveTo(h.x + h.side * 120, top - 160, h.x, top); g.stroke();
      g.fillStyle = '#8a1c14'; g.beginPath(); g.ellipse(h.x, top + 40, 72, 50, 0, 0, TAU); g.fill();
      g.fillStyle = '#f0e0c0'; for (const s of [-1, -.35, .35, 1]) { g.beginPath(); g.moveTo(h.x + s * 54 - 8, top + 70); g.lineTo(h.x + s * 60, top + 150); g.lineTo(h.x + s * 54 + 8, top + 70); g.fill(); }
    } else if (h.type === 'tail') {
      const y = h.lo ? GROUND - 36 : GROUND - 190;
      g.strokeStyle = '#8a1c14'; g.lineWidth = 46; g.lineCap = 'round'; g.beginPath(); g.moveTo(h.x - h.dir * 260, y - 30); g.quadraticCurveTo(h.x - h.dir * 120, y + 20, h.x, y); g.stroke();
      g.fillStyle = '#e8a040'; g.beginPath(); g.moveTo(h.x, y - 30); g.lineTo(h.x + h.dir * 70, y); g.lineTo(h.x, y + 30); g.fill();
    } else if (h.type === 'frost') {
      g.fillStyle = 'rgba(200,235,255,.9)'; g.beginPath(); g.moveTo(h.x - 24, GROUND); g.lineTo(h.x - 6, GROUND - 48); g.lineTo(h.x + 4, GROUND - 30); g.lineTo(h.x + 14, GROUND - 44); g.lineTo(h.x + 24, GROUND); g.fill();
    } else if (h.type === 'pyre') {
      const a = clamp(h.life / .45, 0, 1);
      g.save(); g.globalCompositeOperation = 'lighter';
      g.fillStyle = `rgba(${FIRE},${.8 * a})`; g.beginPath(); g.moveTo(h.x - GAZE.r, GROUND); g.quadraticCurveTo(h.x - 30, GROUND - 200 * a, h.x, GROUND - 230 * a); g.quadraticCurveTo(h.x + 30, GROUND - 200 * a, h.x + GAZE.r, GROUND); g.fill();
      g.restore();
    }
  }
  // 龍爪砸下前：地上的影子越來越濃
  if (b.st === 'tele_claw' || b.st === 'claw_wind') {
    const k = clamp(1 - b.t / b.tMax, 0, 1);
    g.fillStyle = `rgba(20,0,0,${.2 + .45 * k})`; g.beginPath(); g.ellipse(b.clawX, GROUND - 2, 100 * (1.3 - .3 * k), 14, 0, 0, TAU); g.fill();
    g.strokeStyle = `rgba(${FIRE},${.4 + .5 * k})`; g.lineWidth = 2; g.beginPath(); g.ellipse(b.clawX, GROUND - 2, 100, 14, 0, 0, TAU); g.stroke();
  }
  if (b.st === 'tele_tail') {                                  // 甩尾的前搖：場邊冒出尾巴尖（高度＝要不要跳）
    const lo = b.seq[b.sI] === 'lo', from = pcx() < VW / 2 ? 1 : -1, x = from > 0 ? VW - 40 : 40, y = lo ? GROUND - 36 : GROUND - 190, k = clamp(1 - b.t / b.tMax, 0, 1);
    g.fillStyle = '#e8a040'; g.beginPath(); g.moveTo(x, y - 26); g.lineTo(x - from * (40 + 30 * k), y + Math.sin(timer * 30) * 6); g.lineTo(x, y + 26); g.fill();
  }
  // 燭火息：火線從龍嘴噴到地上
  if (b.st === 'breath_go') {
    g.save(); g.globalCompositeOperation = 'lighter';
    g.strokeStyle = `rgba(${FIRE},.55)`; g.lineWidth = 30; g.beginPath(); g.moveTo(cx() + b.face * 60, b.y + b.h / 2 + 30); g.lineTo(b.fx, GROUND - 20); g.stroke();
    g.strokeStyle = `rgba(${GOLD},.8)`; g.lineWidth = 10; g.stroke();
    glowDot(b.fx, GROUND - 30, 90, [[0, GOLD, .8], [1, FIRE, 0]]);
    g.restore();
  }
}
function drawFront() {                                         // 龍眼的目光：從眼睛照到地上的一圈光，越燒越紅
  const b = boss; if (!b || b.st !== 'gaze_go') return;
  const ex = cx() + b.face * 20, ey = b.y + b.h / 2 - 16, h = b.heat / GAZE.burn, cov = covered(b.gx);
  g.save(); g.globalCompositeOperation = 'lighter';
  g.fillStyle = `rgba(255,220,140,${cov ? .03 : .07})`; g.beginPath(); g.moveTo(ex - 6, ey); g.lineTo(b.gx - GAZE.r, GROUND); g.lineTo(b.gx + GAZE.r, GROUND); g.lineTo(ex + 6, ey); g.fill();
  glowDot(b.gx, GROUND - 10, GAZE.r * 1.4, [[0, h > .5 ? '255,120,60' : GOLD, .35 + .4 * h], [1, GOLD, 0]]);
  g.restore();
  g.strokeStyle = `rgba(255,${200 - 120 * h | 0},80,.9)`; g.lineWidth = 3; g.beginPath(); g.ellipse(b.gx, GROUND - 2, GAZE.r, 12, 0, 0, TAU); g.stroke();
  if (h > 0) { g.strokeStyle = 'rgba(255,90,40,.95)'; g.lineWidth = 5; g.beginPath(); g.ellipse(b.gx, GROUND - 2, GAZE.r, 12, 0, -PI / 2, -PI / 2 + TAU * h); g.stroke(); }
}

function paintBG(c) {                                         // 北方的極地：深紅到暗金的天、遠方雪山、龍銜燭照亮的天空
  let gr = c.createLinearGradient(0, 0, 0, GROUND);
  gr.addColorStop(0, '#2a0c10'); gr.addColorStop(.6, '#6a2a1a'); gr.addColorStop(1, '#a06030');
  c.fillStyle = gr; c.fillRect(0, 0, VW, VH);
  c.fillStyle = 'rgba(60,24,20,.9)'; c.beginPath(); c.moveTo(0, GROUND); c.lineTo(0, 600); c.lineTo(200, 500); c.lineTo(380, 590); c.lineTo(620, 470); c.lineTo(880, 580); c.lineTo(1100, 480); c.lineTo(1300, 570); c.lineTo(1440, 520); c.lineTo(1440, GROUND); c.fill();
  c.fillStyle = 'rgba(240,220,200,.35)'; for (const [x, y] of [[200, 500], [620, 470], [1100, 480]]) { c.beginPath(); c.moveTo(x - 40, y + 30); c.lineTo(x, y); c.lineTo(x + 40, y + 30); c.fill(); }
  gr = c.createLinearGradient(0, GROUND, 0, VH); gr.addColorStop(0, '#5a3020'); gr.addColorStop(1, '#1e0e08');
  c.fillStyle = gr; c.fillRect(0, GROUND, VW, VH - GROUND);
  c.fillStyle = 'rgba(255,190,120,.3)'; c.fillRect(0, GROUND, VW, 3);
}

function onDamage(b) {
  if (b.hp <= b.maxHp / 2 && b.phase === 1) { b.phase = 2; b.vx = 0; setBoss('roar', 1.6); hazards = []; SFX.roar(); }
}
function create() {
  return { x: 900, y: GROUND - 212, w: 150, h: 116, vx: 0, face: -1, hp: 320, maxHp: 320, phase: 1,
    st: 'intro', t: 1.4, flash: 0, last: '', lid: 1, mouth: 0, pull: 0, eye: 'open', eyeT: 7, night: 0, gx: 1200, heat: 0 };
}

BOSSES['candle-dragon'] = {
  deflect: dfl({ tele: ['tele_claw', 'claw_wind', 'tele_bite'], atk: ['claw_hit', 'bite_go'],
    rest: b => { b.vx = 0; setBoss('idle', .5); if (b.eye === 'open' || b.eye === 'opening') { setEye('closing'); texts.push({ x: cx(), y: b.y - 20, t: 1, m: 1, s: '閉眼！', col: GOLD }); } } }),
  name: '燭龍', name2: '燭龍・晝夜',
  create, update, updateHazards, draw, drawHazards, drawBack, drawFront, hzBox, onDamage,
  paintBG, noSnow: true, band: ['#5a3020', '#1e0e08'],
  dmgMul: b => b.eye === 'closed' ? 1.3 : 1,
  status: b => b.eye === 'open' ? `晝：龍眼睜開，目光追著你（${Math.max(0, b.eyeT).toFixed(1)}s）` : b.eye === 'closed' ? `夜：龍頭垂下，傷害 ×1.3（${Math.max(0, b.eyeT).toFixed(1)}s）` : b.eye === 'opening' ? '眼睛要睜開了…' : '眼睛要閉上了…',
  debug: { go: a => { const b = boss; if (DAY.includes(a)) { b.eye = 'open'; b.eyeT = 9; } else { b.eye = 'closed'; b.eyeT = 9; b.y = GROUND - 210; } startAtk(a); } },
  hint: b => b.phase === 2
    ? '提示：龍目凝視時一直移動，別在光圈裡停超過 0.8 秒，龍爪插在地上時躲到爪子底下目光照不到；睜眼時彈刀成功牠會立刻閉眼'
    : '提示：閉眼（夜）時龍頭垂到地上、傷害 ×1.3，趁這時候打；龍咬看龍頭的高度：抬高就別跳、貼地就跳'
};
})();
