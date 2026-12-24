// =====================================================================
// Boss：冥河擺渡人（styx-ferryman）—— 第 16 關
// 機制「潮汐」：冥河的水會漲退 —— 退潮 7 秒 → 漲潮 1.2 秒 → 滿潮 7 秒 → 退潮 1.2 秒（第二階段 5.5／5.5 秒）。
//   滿潮：水淹到 64 高，站在水裡走路 ×0.8；擺渡人坐船在水上滑，用船、浪、錨攻擊。
//   退潮：船擱淺在泥上，擺渡人下船用長櫓近戰，**受到的傷害 ×1.3**。
//   滿潮時黃光彈刀成功 → 立刻退潮（把牠打到擱淺）。漲、退潮的 1.2 秒牠不出招。
//   第二階段漲潮時，船頭推出一道潮浪往兩邊衝（跳）。
// 招式（前搖只用動作表現；每一招都從牠身上、船上出來）：
//   滿潮・衝舟：蹲低、長櫓往後撐 → 船沿水面衝到場邊（跳過船；第二階段再衝回來）；可以彈刀
//   滿潮・冥浪：長櫓高舉 → 拍水，一道大浪往你那邊推（跳）；第二階段 1 秒後再一道
//   滿潮・沉錨：甩錨 → 錨飛到你站的地方砸下（走開），0.35 秒後鐵鏈把錨拖回船上（貼地，跳）
//   退潮・櫓掃：長櫓壓低貼地＝低掃（跳）、舉到肩上＝高掃（別跳）；可以彈刀
//   退潮・提燈：提燈高舉 → 砸地，冥火沿地面往兩邊燒（跳）；第二階段多一圈慢的
//   退潮・收魂：蹲低 → 跳到你起跳時站的地方，長櫓往下砸（看影子走開；第二階段兩次）；可以彈刀
// =====================================================================
(() => {
const WINDUP = { ram: .66, wave: .62, anchor: .6, sweepLo: .6, sweepHi: .6, lantern: .58, reap: .55 };
const RECOVER = { ram: .55, wave: .45, anchor: .4, sweepLo: .5, sweepHi: .5, lantern: .45, reap: .55 };
const CHAIN = [.66, .8];
const TIDE = { low: [7, 5.5], high: [7, 5.5], move: 1.2, h: 64, slow: .2 };
const SOUL = '120,255,210', MIST = '150,190,210', LAMP = '255,200,110';
const PK = () => boss.phase === 2 ? .82 : 1;
const P2 = () => boss.phase === 2;
const HIGH = ['ram', 'wave', 'anchor'], LOW = ['sweepLo', 'sweepHi', 'lantern', 'reap'];
const cx = () => boss.x + boss.w / 2;
const pcx = () => player.x + player.w / 2;
const BOAT = 230, DECK = 42;
const waterH = b => b.tide === 'high' ? TIDE.h : b.tide === 'rise' ? TIDE.h * (1 - b.tideT / TIDE.move) : b.tide === 'fall' ? TIDE.h * b.tideT / TIDE.move : 0;
const floating = b => b.tide === 'high' || b.tide === 'rise';
const stranded = b => b.tide === 'low';

function pickAttack() {
  const b = boss, list = (floating(b) ? HIGH : LOW).filter(a => a !== b.last);
  const F = window.__forceAtk;
  if (F && (b.fI || 0) < F.length) { const a = F[b.fI]; if ((HIGH.includes(a) && b.tide === 'high') || (LOW.includes(a) && b.tide === 'low')) { b.fI++; return b.last = a; } }
  return b.last = list[Math.floor(Math.random() * list.length)];
}
function startAtk(a) {
  const b = boss; a = a || pickAttack();
  b.atk = a; b.face = pcx() > cx() ? 1 : -1;
  b.left = a === 'ram' ? (P2() ? 2 : 1) : a === 'reap' ? (P2() ? 2 : 1) : a === 'wave' ? (P2() ? 2 : 1) : 1;
  setBoss('tele_' + a, WINDUP[a] * PK());
}
function recover(a) { setBoss('recover', RECOVER[a] * PK()); }
function setTide(t) {
  const b = boss; b.tide = t;
  b.tideT = t === 'low' ? TIDE.low[P2() ? 1 : 0] : t === 'high' ? TIDE.high[P2() ? 1 : 0] : TIDE.move;
  if (t === 'rise') { SFX.charge && SFX.charge(); if (P2()) for (const d of [-1, 1]) hazards.push({ type: 'wave', x: cx() + d * BOAT / 2, dir: d, sp: 600, h: 110, flood: true }); }
  if (t === 'fall' || t === 'rise') texts.push({ x: VW / 2, y: 160, t: 1, m: 1, s: t === 'rise' ? '漲潮' : '退潮', col: MIST });
}

function update(dt) {
  const b = boss, p = player;
  b.flash -= dt; b.t -= dt;
  b.pole += ((b.poleT ?? 0) - b.pole) * Math.min(1, dt * 12); b.poleT = 0;
  b.crouch += ((b.crouchT ?? 0) - b.crouch) * Math.min(1, dt * 12); b.crouchT = 0;
  b.lamp += ((b.lampT ?? 0) - b.lamp) * Math.min(1, dt * 10); b.lampT = 0;
  // 潮汐
  if (!['intro', 'dead', 'roar'].includes(b.st)) {
    b.tideT -= dt;
    if (b.tideT <= 0) setTide(b.tide === 'low' ? 'rise' : b.tide === 'rise' ? 'high' : b.tide === 'high' ? 'fall' : 'low');
  }
  b.water = waterH(b);
  // 船跟著水位浮起來
  b.boatY = GROUND - Math.max(0, b.water - 16);
  b.boatX = b.boatX === undefined ? cx() : b.boatX + (cx() - b.boatX) * Math.min(1, dt * (b.st === 'ram_go' ? 30 : 6));
  const toP = pcx() - cx(), faceP = () => { b.face = toP > 0 ? 1 : -1; };
  if (b.st.startsWith('tele') && !b.sub) { b.sub = 1; SFX.windup(b.tMax); }
  const busyTide = b.tide === 'rise' || b.tide === 'fall';

  switch (b.st) {
    case 'intro': if (b.t <= 0) setBoss('idle', .4); break;
    case 'idle': faceP(); if (b.t <= 0) setBoss('walk', rand(.15, .35)); break;
    case 'walk':
      faceP();
      b.x = clamp(b.x + b.face * (Math.abs(toP) > 220 ? 1 : 0) * (floating(b) ? 200 : 110) * dt, BOAT / 2 - 40, VW - BOAT / 2 - 40 - b.w + 40);
      if (b.t <= 0 && !busyTide) startAtk();
      else if (b.t <= 0) setBoss('idle', .2);
      break;

    // ---- 滿潮・衝舟 ----
    case 'tele_ram': faceP(); b.crouchT = .55; b.poleT = -.4; b.x -= b.face * 40 * dt; if (b.t <= 0) { setBoss('ram_go', 3); b.vx = b.face * (P2() ? 1000 : 920); SFX.dash(); } break;
    case 'ram_go': {
      b.crouchT = .6; b.poleT = -.5;
      b.x += b.vx * dt;
      const box = { x: cx() - BOAT / 2, y: GROUND - 124, w: BOAT, h: 124 };
      if (hitBox(p, box)) hurtPlayer(1, cx());
      if (Math.random() < .9) parts.push({ x: cx() - Math.sign(b.vx) * BOAT / 2, y: GROUND - b.water + rand(-4, 4), vx: -b.vx * .2, vy: rand(-120, -40), life: .4, max: .4, c: MIST, r: rand(2, 4) });
      const lo = BOAT / 2 - b.w / 2 + 10, hi = VW - BOAT / 2 - b.w / 2 - 10;
      if (b.x < lo || b.x > hi || b.t <= 0) {
        b.x = clamp(b.x, lo, hi); b.vx = 0; b.left--; shake = 6;
        if (b.left > 0) { b.face = -b.face; setBoss('ram_turn', .45); } else recover('ram');
      }
      break;
    }
    case 'ram_turn': b.crouchT = .55; b.poleT = -.4; if (b.t <= 0) { setBoss('ram_go', 3); b.vx = b.face * 1000; SFX.dash(); } break;

    // ---- 滿潮・冥浪 ----
    case 'tele_wave': faceP(); b.poleT = 2.2; if (b.t <= 0) { waveNow(); setBoss('wave_go', 1); } break;
    case 'wave_go': b.poleT = b.t > .7 ? -.6 : .2; if (b.t <= 0) { if (b.left > 0) { b.poleT = 2.2; waveNow(); setBoss('wave_go', 1); } else recover('wave'); } break;

    // ---- 滿潮・沉錨 ----
    case 'tele_anchor': faceP(); b.poleT = 1.2; b.anchorHold = 1; if (b.t <= 0) {
      b.anchorHold = 0;
      const sx = cx() + b.face * 40, sy = b.boatY - DECK - 150;
      hazards.push({ type: 'anchor', x: sx, y: sy, fx: sx, fy: sy, tx: clamp(pcx(), 40, VW - 40), t: 0, fly: .7, ph: 'fly' });
      SFX.swing('n3'); setBoss('anchor_go', 9);
    } break;
    case 'anchor_go': b.poleT = .3; if (!hazards.some(h => h.type === 'anchor')) recover('anchor'); break;

    // ---- 退潮・櫓掃 ----
    case 'tele_sweepLo': case 'tele_sweepHi': {
      const hi = b.st === 'tele_sweepHi'; b.poleT = hi ? 1 : -1; b.crouchT = hi ? 0 : .3; faceP();
      if (b.t <= 0) { b.hi = hi; setBoss('sweep', .2); SFX.swing('n3'); shake = 5; }
      break;
    }
    case 'sweep': {
      b.poleT = b.hi ? 1.2 : -1.2; b.crouchT = b.hi ? 0 : .3;
      const x0 = b.face > 0 ? cx() - 30 : cx() - 430;
      b.sw = { x: x0, w: 460, hi: b.hi };
      const box = b.hi ? { x: x0, y: GROUND - 236, w: 460, h: 112 } : { x: x0, y: GROUND - 82, w: 460, h: 82 };
      if (hitBox(p, box)) hurtPlayer(1, cx());
      if (b.t <= 0) { b.sw = null; recover(b.hi ? 'sweepHi' : 'sweepLo'); }
      break;
    }

    // ---- 退潮・提燈 ----
    case 'tele_lantern': b.lampT = 1; b.poleT = .6; if (b.t <= 0) {
      shake = 10; SFX.slam(); dust(cx(), GROUND, 14);
      for (const d of [-1, 1]) hazards.push({ type: 'fire', x: cx() + d * 40, dir: d, sp: 560 });
      if (P2()) for (const d of [-1, 1]) hazards.push({ type: 'fire', x: cx() + d * 40, dir: d, sp: 340, delay: .5 });
      recover('lantern');
    } break;

    // ---- 退潮・收魂 ----
    case 'tele_reap': faceP(); b.crouchT = .5; b.poleT = 1.6; if (b.t <= 0) reapOff(); break;
    case 'reap_air': {
      const k = clamp(1 - b.t / b.tMax, 0, 1);
      b.x = b.lx0 + (b.lx1 - b.lx0) * k; b.air = 300 * 4 * k * (1 - k); b.poleT = 2.2;
      if (b.t <= 0) { b.air = 0; setBoss('reap_land', .16); shake = 12; SFX.heavy(); dust(cx(), GROUND, 18); ring(cx(), GROUND - 10, SOUL); }
      break;
    }
    case 'reap_land': {
      b.poleT = -1.3; b.crouchT = .4;
      if (hitBox(p, { x: cx() - 120, y: GROUND - 140, w: 240, h: 140 })) hurtPlayer(1, cx());
      if (b.t <= 0) { b.left--; if (b.left > 0) setBoss('reap_wait', .35); else recover('reap'); }
      break;
    }
    case 'reap_wait': b.crouchT = .5; faceP(); if (b.t <= 0) reapOff(); break;

    case 'recover': if (b.t <= 0) { if (Math.random() < CHAIN[P2() ? 1 : 0] && !busyTide) startAtk(); else setBoss('idle', P2() ? .15 : .3); } break;
    case 'roar':
      b.poleT = 2; b.lampT = 1; shake = Math.max(shake, 5);
      if (b.t < 1.3 && !b.sub2) { b.sub2 = 1; p.vx = (toP > 0 ? 1 : -1) * 520; p.vy = -300; p.ground = false; for (let i = 0; i < 3; i++) ring(cx(), b.y + 80, SOUL, i * .15); }
      if (b.t <= 0) { b.sub2 = 0; setTide('low'); setBoss('idle', .2); }
      break;
    case 'dead': b.crouchT = .8; if (Math.random() < .5) parts.push({ x: cx() + rand(-50, 50), y: b.y + rand(0, b.h), vx: rand(-40, 40), vy: rand(-160, -40), life: .9, max: .9, c: SOUL, r: rand(2, 4) }); break;
  }
  b.y = b.boatY - DECK - b.h - (b.air || 0);

  // 水裡走路變慢
  if (p.ground && b.water > 30) p.x = clamp(p.x - p.vx * dt * TIDE.slow, 8, VW - 8 - p.w);
  // 碰到船或擺渡人只會被推開
  const body = { x: b.boatX - BOAT / 2 + 20, y: b.boatY - DECK - 20, w: BOAT - 40, h: DECK + 20 };
  if (!b.air && overlap(p, body) && !['dead', 'intro', 'ram_go'].includes(b.st) && p.dashT <= 0 && p.y + p.h > body.y + 14) {
    if (pcx() < cx()) p.x = Math.min(p.x, body.x - p.w); else p.x = Math.max(p.x, body.x + body.w);
    p.x = clamp(p.x, 8, VW - 8 - p.w);
  }
}
function waveNow() {
  const b = boss; b.left--;
  hazards.push({ type: 'wave', x: cx() + b.face * (BOAT / 2), dir: b.face, sp: P2() ? 560 : 520, h: 120 });
  shake = 8; SFX.slam();
}
function reapOff() {
  const b = boss, tx = clamp(pcx() - b.w / 2, BOAT / 2 - 40, VW - BOAT / 2 - 40);
  b.lx0 = b.x; b.lx1 = clamp(b.x + clamp(tx - b.x, -520, 520), BOAT / 2 - 40, VW - BOAT / 2 - 40); b.face = b.lx1 >= b.x ? 1 : -1;
  setBoss('reap_air', .62); SFX.dash();
}

function hzBox(h) {
  if (h.type === 'wave') return { x: h.x - 26, y: GROUND - h.h, w: 52, h: h.h };
  if (h.type === 'fire') return h.delay > 0 ? null : { x: h.x - 20, y: GROUND - 46, w: 40, h: 46 };
  if (h.type === 'anchor') {
    if (h.ph === 'hit') return { x: h.tx - 60, y: GROUND - 90, w: 120, h: 90 };
    if (h.ph === 'drag') return { x: h.x - 28, y: GROUND - 48, w: 56, h: 48 };
  }
  return null;
}
function updateHazards(dt) {
  const b = boss;
  for (const h of hazards) {
    if (h.dead) continue;
    if (h.type === 'wave' || h.type === 'fire') {
      if (h.delay > 0) { h.delay -= dt; continue; }
      h.x += h.dir * h.sp * dt;
      if (Math.random() < .6) parts.push({ x: h.x, y: GROUND - rand(0, h.type === 'wave' ? h.h : 40), vx: -h.dir * rand(20, 80), vy: rand(-140, -30), life: .4, max: .4, c: h.type === 'wave' ? MIST : SOUL, r: rand(2, 4) });
      if (h.x < -60 || h.x > VW + 60) h.dead = true;
    } else if (h.type === 'anchor') {
      if (h.ph === 'fly') {
        h.t += dt; const k = clamp(h.t / h.fly, 0, 1);
        h.x = h.fx + (h.tx - h.fx) * k; h.y = h.fy + (GROUND - 30 - h.fy) * k * k - 160 * 4 * k * (1 - k);
        if (k >= 1) { h.ph = 'hit'; h.t = 0; shake = Math.max(shake, 10); SFX.heavy(); dust(h.tx, GROUND, 18); ring(h.tx, GROUND - 14, MIST); }
      } else if (h.ph === 'hit') { h.t += dt; if (h.t > .12) { h.ph = 'wait'; h.t = 0; } }
      else if (h.ph === 'wait') { h.t += dt; if (h.t > .35) { h.ph = 'drag'; SFX.dash(); } }
      else if (h.ph === 'drag') {
        const tx = cx(), d = tx - h.x; h.x += Math.sign(d) * Math.min(Math.abs(d), 720 * dt); h.y = GROUND - 24;
        if (Math.random() < .8) parts.push({ x: h.x, y: GROUND - 4, vx: rand(-40, 40), vy: rand(-120, -30), life: .3, max: .3, c: MIST, r: rand(2, 3) });
        if (Math.abs(d) < BOAT / 2 - 20) h.dead = true;
      }
    }
    const box = hzBox(h);
    if (box && hitBox(player, box)) hurtPlayer(1, h.x);
  }
  hazards = hazards.filter(h => !h.dead);
}

// ---------------------------------------------------------------------
// 繪圖：披著破斗篷、看不見臉（只有兩點青色魂火）的高瘦擺渡人，站在黑色長船上，拿長櫓、腰掛提燈
// ---------------------------------------------------------------------
function drawBoat(x, y, wf) {
  g.fillStyle = wf || '#4a3e46'; g.strokeStyle = `rgba(${SOUL},.6)`; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x - BOAT / 2 - 20, y - DECK - 6); g.quadraticCurveTo(x - BOAT / 2, y, x - BOAT / 2 + 30, y); g.lineTo(x + BOAT / 2 - 30, y); g.quadraticCurveTo(x + BOAT / 2, y, x + BOAT / 2 + 20, y - DECK - 6); g.lineTo(x + BOAT / 2 - 10, y - DECK + 4); g.lineTo(x - BOAT / 2 + 10, y - DECK + 4); g.closePath(); g.fill(); if (!wf) g.stroke();
  g.strokeStyle = `rgba(${SOUL},.5)`; g.lineWidth = 2; g.beginPath(); g.moveTo(x - BOAT / 2 + 14, y - DECK + 10); g.lineTo(x + BOAT / 2 - 14, y - DECK + 10); g.stroke();
  for (const s of [-1, 1]) { g.fillStyle = wf || '#2a2c36'; g.fillRect(x + s * (BOAT / 2 + 10) - 3, y - DECK - 40, 6, 36); g.fillStyle = `rgba(${SOUL},.8)`; g.beginPath(); g.arc(x + s * (BOAT / 2 + 10), y - DECK - 44, 5, 0, TAU); g.fill(); }
}
function draw() {
  const b = boss, wf = b.flash > 0 ? '#ffffff' : null;
  if (b.st === 'dead' && b.t < 1.6) g.globalAlpha = Math.max(0, b.t / 1.6);
  drawBoat(b.boatX, b.boatY, wf);
  if (b.st === 'reap_air') { const x = b.lx1 + b.w / 2, k = clamp(1 - b.t / b.tMax, 0, 1); g.fillStyle = `rgba(10,20,30,${.25 + .3 * k})`; g.beginPath(); g.ellipse(x, GROUND - 2, 120, 13, 0, 0, TAU); g.fill(); }
  if (b.sw) {
    const y = b.sw.hi ? GROUND - 180 : GROUND - 40, x0 = b.sw.x, x1 = b.sw.x + b.sw.w;
    g.save(); g.globalCompositeOperation = 'lighter';
    const gr = g.createLinearGradient(b.face > 0 ? x0 : x1, 0, b.face > 0 ? x1 : x0, 0); gr.addColorStop(0, `rgba(${SOUL},.05)`); gr.addColorStop(1, `rgba(${SOUL},.75)`);
    g.fillStyle = gr; g.beginPath(); g.ellipse((x0 + x1) / 2, y, (x1 - x0) / 2, b.sw.hi ? 50 : 40, 0, 0, TAU); g.fill(); g.restore();
  }
  const tele = b.st.startsWith('tele'), k = tele ? clamp(1 - b.t / b.tMax, 0, 1) : 0, sy = 1 - b.crouch * .35;
  g.save(); g.translate(cx(), b.y + b.h); g.scale(b.face, sy);
  // 斗篷（下擺破破爛爛、隨風飄）
  g.fillStyle = wf || '#23262f'; g.beginPath(); g.moveTo(-34, -150); g.lineTo(-46, 0);
  for (let i = 0; i <= 6; i++) g.lineTo(-46 + i * 15.3, (i % 2 ? -14 : 0) + Math.sin(timer * 4 + i) * 4);
  g.lineTo(34, -150); g.closePath(); g.fill();
  g.fillStyle = wf || '#2e323d'; g.beginPath(); g.moveTo(-30, -186); g.quadraticCurveTo(0, -222, 30, -186); g.lineTo(36, -140); g.lineTo(-36, -140); g.closePath(); g.fill();   // 兜帽
  g.fillStyle = '#05060a'; g.beginPath(); g.ellipse(6, -172, 18, 20, 0, 0, TAU); g.fill();
  g.fillStyle = `rgba(${SOUL},${.75 + .25 * (tele ? k : Math.sin(timer * 3) * .5 + .5)})`; g.fillRect(6, -176, 6, 4); g.fillRect(16, -176, 6, 4);
  // 長櫓
  const a = -b.pole * .9;
  g.save(); g.translate(26, -120); g.rotate(a);
  g.strokeStyle = wf || '#4a3a2a'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(-110, 0); g.lineTo(150, 0); g.stroke();
  g.fillStyle = wf || '#5a4a38'; g.beginPath(); g.moveTo(140, -6); g.lineTo(220, -18); g.lineTo(226, 14); g.lineTo(140, 6); g.closePath(); g.fill();
  g.restore();
  // 提燈（掛在腰上；提燈招式時舉高）
  const ly = -100 - b.lamp * 140, lx = -26 + b.lamp * 30;
  g.strokeStyle = '#2a2c36'; g.lineWidth = 2; g.beginPath(); g.moveTo(lx, ly - 18); g.lineTo(lx, ly - 30); g.stroke();
  glowDot(lx, ly, 46, [[0, LAMP, .55 + .3 * b.lamp], [1, LAMP, 0]]);
  g.fillStyle = wf || '#ffd890'; g.fillRect(lx - 8, ly - 14, 16, 24); g.strokeStyle = '#2a2c36'; g.strokeRect(lx - 8, ly - 14, 16, 24);
  // 錨（甩錨前搖時拿在手上轉）
  if (b.anchorHold) { g.save(); g.translate(-40, -150); g.rotate(timer * 9); drawAnchorShape(); g.restore(); }
  g.restore(); g.globalAlpha = 1;
}
function drawAnchorShape() {
  g.strokeStyle = '#7c8696'; g.lineWidth = 6; g.lineCap = 'round';
  g.beginPath(); g.moveTo(0, -26); g.lineTo(0, 22); g.moveTo(-14, -16); g.lineTo(14, -16); g.stroke();
  g.beginPath(); g.arc(0, 4, 20, .2, PI - .2); g.stroke();
  g.beginPath(); g.arc(0, -32, 6, 0, TAU); g.stroke();
}
function drawHazards() {
  for (const h of hazards) {
    if (h.type === 'wave') {                                  // 冥浪：灰藍色的大浪，浪頭捲起來
      if (h.delay > 0) continue;
      const gr = g.createLinearGradient(0, GROUND - h.h, 0, GROUND); gr.addColorStop(0, 'rgba(210,235,245,.95)'); gr.addColorStop(1, 'rgba(60,100,120,.8)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(h.x - h.dir * 40, GROUND); g.quadraticCurveTo(h.x - h.dir * 30, GROUND - h.h, h.x + h.dir * 10, GROUND - h.h); g.quadraticCurveTo(h.x + h.dir * 34, GROUND - h.h + 10, h.x + h.dir * 18, GROUND - h.h * .6); g.lineTo(h.x + h.dir * 30, GROUND); g.closePath(); g.fill();
    } else if (h.type === 'fire') {                           // 冥火：青白色的火舌
      if (h.delay > 0) continue;
      g.save(); g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) { const ox = -h.dir * i * 14, hh = 46 - i * 10 + Math.sin(timer * 20 + i) * 4; g.fillStyle = `rgba(${SOUL},${.7 - i * .18})`; g.beginPath(); g.moveTo(h.x + ox - 14, GROUND); g.quadraticCurveTo(h.x + ox - 6, GROUND - hh * .6, h.x + ox, GROUND - hh); g.quadraticCurveTo(h.x + ox + 6, GROUND - hh * .6, h.x + ox + 14, GROUND); g.fill(); }
      g.restore();
    } else if (h.type === 'anchor') {
      const ax = h.ph === 'fly' ? h.x : h.ph === 'drag' ? h.x : h.tx, ay = h.ph === 'fly' ? h.y : GROUND - 26;
      g.strokeStyle = 'rgba(140,150,165,.9)'; g.lineWidth = 3; g.setLineDash([7, 5]); g.beginPath(); g.moveTo(cx(), boss.boatY - DECK - 20); g.lineTo(ax, ay); g.stroke(); g.setLineDash([]);
      if (h.ph === 'fly') { const k = clamp(h.t / h.fly, 0, 1); g.fillStyle = `rgba(10,20,30,${.2 + .35 * k})`; g.beginPath(); g.ellipse(h.tx, GROUND - 2, 60, 9, 0, 0, TAU); g.fill(); }
      g.save(); g.translate(ax, ay); drawAnchorShape(); g.restore();
    }
  }
}
function drawFront() {                                         // 冥河的水（蓋在主角的腳上）
  const b = boss; if (!b || b.water <= 1) return;
  const y = GROUND - b.water;
  const gr = g.createLinearGradient(0, y, 0, GROUND + 20); gr.addColorStop(0, 'rgba(70,140,150,.55)'); gr.addColorStop(1, 'rgba(20,40,60,.7)');
  g.fillStyle = gr; g.beginPath(); g.moveTo(0, GROUND + 30);
  for (let x = 0; x <= VW; x += 40) g.lineTo(x, y + Math.sin(timer * 2.2 + x * .02) * 4);
  g.lineTo(VW, GROUND + 30); g.fill();
  g.strokeStyle = `rgba(${SOUL},.45)`; g.lineWidth = 2; g.beginPath();
  for (let x = 0; x <= VW; x += 40) { const yy = y + Math.sin(timer * 2.2 + x * .02) * 4; x ? g.lineTo(x, yy) : g.moveTo(x, yy); }
  g.stroke();
}

function paintBG(c) {                                         // 冥河：黑綠色的天、遠方的彼岸花、霧裡的鳥居和石燈
  let gr = c.createLinearGradient(0, 0, 0, GROUND);
  gr.addColorStop(0, '#05080c'); gr.addColorStop(.6, '#0e1d22'); gr.addColorStop(1, '#1d3436');
  c.fillStyle = gr; c.fillRect(0, 0, VW, VH);
  const mg = c.createRadialGradient(720, 520, 40, 720, 520, 700); mg.addColorStop(0, 'rgba(120,200,190,.18)'); mg.addColorStop(1, 'rgba(120,200,190,0)');
  c.fillStyle = mg; c.fillRect(0, 0, VW, GROUND);
  c.fillStyle = 'rgba(8,14,18,.9)'; c.beginPath(); c.moveTo(0, GROUND); c.lineTo(0, 640); c.quadraticCurveTo(360, 600, 720, 640); c.quadraticCurveTo(1080, 610, 1440, 640); c.lineTo(1440, GROUND); c.fill();
  c.fillStyle = 'rgba(200,40,50,.75)';                                   // 對岸的彼岸花
  for (let i = 0; i < 40; i++) { const x = (i * 37.3) % VW, y = 640 - (i % 5) * 3; c.beginPath(); c.arc(x, y, 3 + (i % 3), 0, TAU); c.fill(); }
  c.fillStyle = 'rgba(30,40,46,.8)'; const tx = 1150; c.fillRect(tx - 50, 560, 10, 90); c.fillRect(tx + 40, 560, 10, 90); c.fillRect(tx - 70, 552, 140, 10);
  gr = c.createLinearGradient(0, GROUND, 0, VH); gr.addColorStop(0, '#2c3a34'); gr.addColorStop(1, '#0c1412');
  c.fillStyle = gr; c.fillRect(0, GROUND, VW, VH - GROUND);
  c.fillStyle = 'rgba(120,200,180,.25)'; c.fillRect(0, GROUND, VW, 3);
}
function drawBack() {                                          // 飄著的魂火
  for (let i = 0; i < 12; i++) {
    const x = (i * 131 + timer * 14 * (i % 2 ? 1 : -1)) % VW, y = 300 + (i * 53) % 280 + Math.sin(timer + i) * 18;
    glowDot((x + VW) % VW, y, 12, [[0, SOUL, .35], [1, SOUL, 0]]);
  }
}

function onDamage(b) {
  if (b.hp <= b.maxHp / 2 && b.phase === 1) {
    b.phase = 2; b.sw = null; b.air = 0; b.vx = 0; b.anchorHold = 0;
    setBoss('roar', 1.6); hazards = []; SFX.roar();
  }
}
function create() {
  return { x: 1000, y: GROUND - 200, w: 80, h: 200, vx: 0, face: -1, hp: 400, maxHp: 400, phase: 1,
    st: 'intro', t: 1.2, flash: 0, last: '', pole: 0, crouch: 0, lamp: 0, tide: 'low', tideT: 7, water: 0, boatY: GROUND, air: 0 };
}

BOSSES['styx-ferryman'] = {
  deflect: dfl({ tele: ['tele_ram', 'tele_sweepLo', 'tele_sweepHi', 'tele_reap', 'reap_air'], atk: ['ram_go', 'sweep', 'reap_land'],
    rest: b => {
      b.sw = null; b.vx = 0; b.air = 0; setBoss('idle', .5);
      if (b.tide === 'high' || b.tide === 'rise') { setTide('fall'); texts.push({ x: cx(), y: b.y - 20, t: 1, m: 1, s: '擱淺！', col: MIST }); }
    } }),
  name: '冥河擺渡人', name2: '冥河擺渡人・大潮',
  create, update, updateHazards, draw, drawHazards, drawFront, hzBox, onDamage,
  paintBG, drawBack, noSnow: true, band: ['#2c3a34', '#0c1412'],
  dmgMul: b => stranded(b) ? 1.3 : 1,
  status: b => stranded(b) ? `退潮：擱淺，傷害 ×1.3（${Math.max(0, b.tideT).toFixed(1)}s）` : b.tide === 'high' ? `滿潮（${Math.max(0, b.tideT).toFixed(1)}s）` : b.tide === 'rise' ? '漲潮中…' : '退潮中…',
  debug: { go: a => { const b = boss; if (HIGH.includes(a)) { b.tide = 'high'; b.tideT = 9; } else if (LOW.includes(a)) { b.tide = 'low'; b.tideT = 9; } startAtk(a); } },
  hint: b => b.phase === 2
    ? '提示：第二階段漲潮時船頭會推出潮浪往兩邊衝，看到水要漲了就準備跳；滿潮時彈刀成功牠會立刻擱淺'
    : '提示：退潮時牠擱淺、傷害 ×1.3，趁這時候打；滿潮時水裡走路變慢，衝舟、冥浪、拖回來的錨都要跳'
};
})();
