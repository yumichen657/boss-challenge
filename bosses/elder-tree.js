// =====================================================================
// Boss：森之古樹（第 8 關）
// 長在森林最深處、會動的巨大古樹。牠不會移動（長在場地中間偏右，你在哪一邊牠就朝哪一邊打），用樹枝、樹根、種子、葉子攻擊。前搖全部用動作表現：
//   枝掃：一根粗樹枝往後高高舉起、吱嘎作響 → 貼著地面（樹枝放得很低＝要跳）或在胸口高度（樹枝舉在半空＝站在地上別動）整片掃過去
//   根刺：樹身往下一沉、根部發光 → 一排樹根從牠腳下朝你一路冒出來
//   種子：樹冠一直搖、掉葉子 → 種子落地長成會射刺的小芽（打兩三下就打掉了）
//   葉刃風暴：樹冠往後仰、葉子聚在一起 → 三道葉子牆一道一道吹過來，每道牆都有一個缺口（找缺口，或用衝刺的無敵幀穿過去）
//   貼身太久：樹根抖一抖 → 腳邊炸出一圈樹根（不能一直黏在牠身上砍）
//   第二階段（剩一半）「枯朽」：葉子變紫、樹皮裂開；會飄出追著你的孢子（打得掉），根刺變三排、葉子牆變四道，枝掃連掃三次
//   （第一階段枝掃就會連掃兩次、根刺兩排；每一次的高低都要看樹枝舉的位置）
// 所有狀態都存在 boss（小芽在 boss.sprouts 裡）和 hazards 裡（錄影工具才能存檔／讀檔）
// =====================================================================
(() => {
const HP = 300, TX = 820, TW = 190, TH = 300;
const LEAF = '110,190,90', LEAF2 = '70,140,60', ROT = '170,110,220', ROT2 = '110,60,160', GLOW = '190,255,150', BARK = '#5b4030', BARK2 = '#3d2a1f';
const P2 = () => boss.phase === 2, K = () => P2() ? .85 : 1;
const W1 = { sweep: .85, roots: .7, seeds: .8, leaves: .9, burst: .45 };
const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2;
const tcx = () => boss.x + boss.w / 2;
const edge = () => boss.face < 0 ? boss.x + 20 : boss.x + boss.w - 20;   // 樹幹朝著你的那一邊（樹根、樹枝從這裡出來）
function faceP() { boss.face = pcx() < tcx() ? -1 : 1; }
const LC = () => P2() ? ROT : LEAF, LC2 = () => P2() ? ROT2 : LEAF2;

function create() {
  return { x: TX, y: GROUND - TH, w: TW, h: TH, face: -1, hp: HP, maxHp: HP, phase: 1,
    st: 'intro', t: 1.4, tMax: 1.4, flash: 0, ph: 0, last: '', chain: 0, close: 0, lift: 0, sink: 0, sway: 0, lean: 0,
    arm: { a: 0, len: 0, y: GROUND - 40, out: 0 }, sweeps: [], eye: .5, sprouts: [] };
}
function pickAttack() {
  const list = (P2() ? ['sweep', 'roots', 'seeds', 'leaves', 'roots', 'sweep'] : ['sweep', 'roots', 'seeds', 'leaves']).filter(a => a !== boss.last);
  if (boss.sprouts.filter(s => s.st !== 'dead').length >= 3) { const i = list.indexOf('seeds'); if (i >= 0) list.splice(i, 1); }
  const a = list[Math.floor(rand(0, list.length))]; boss.last = a; return a;
}
function startAttack(a) { faceP(); a = a || pickAttack(); boss.move = a; setBoss('tele_' + a, W1[a] * K()); if (a === 'sweep') { const r = () => Math.random() < .5 ? 'low' : 'high'; boss.sweeps = P2() ? [r(), r(), r()] : [r(), r()]; } }

// ---------------------------------------------------------------------
// 更新
// ---------------------------------------------------------------------
function update(dt) {
  const b = boss, p = player, A = b.arm;
  b.flash -= dt; b.t -= dt; b.ph += dt;
  const k = b.tMax ? clamp(1 - b.t / b.tMax, 0, 1) : 1;
  let lift = 0, sink = 0, sway = 0, lean = 0, eye = P2() ? .8 : .5;
  // 黏在樹幹旁邊太久：累積，滿了就炸樹根
  if (p.ground && Math.abs(pcx() - tcx()) < b.w / 2 + 170 && !['dead', 'intro', 'roar'].includes(b.st)) b.close += dt; else b.close = Math.max(0, b.close - dt * 1.5);

  switch (b.st) {
    case 'intro': eye = k; if (b.t <= 0) setBoss('idle', .6); break;
    case 'idle':
      if (b.close > 1.3) { b.close = 0; b.chain = 0; startAttack('burst'); break; }
      if (b.t <= 0) { b.chain = P2() ? 2 : (Math.random() < .6 ? 1 : 0); startAttack(); }
      break;

    // ---- 枝掃 ----
    case 'tele_sweep': {
      const low = b.sweeps[0] === 'low';
      lift = k; A.out = 0; A.a = -1.3 * k; A.y = low ? GROUND - 34 : GROUND - 128; eye = .5 + .5 * k;
      if (Math.random() < dt * 20) parts.push({ x: edge() + rand(-50, 50), y: rand(280, 420), vx: rand(-40, 40), vy: rand(30, 80), life: 1.2, max: 1.2, c: LC(), r: rand(2, 3.5) });
      if (Math.random() < dt * 8) tone(rand(90, 140), .12, 'sawtooth', .04, .7);   // 吱嘎聲
      if (b.t <= 0) { SFX.dash(); noiseBurst(.4, .2, 400); setBoss('sweep', .62); }
      break;
    }
    case 'sweep': {
      A.a = 0; A.out = Math.sin(k * PI); lift = .3;
      const L = A.out * 1200, e = edge(), hb = { x: b.face < 0 ? e - L : e, y: A.y - 22, w: L, h: 44 };
      if (L > 30 && hitBox(p, hb)) hurtPlayer(1, e + b.face * L);
      if (Math.random() < .6) parts.push({ x: e + b.face * L, y: A.y + rand(-14, 14), vx: rand(-40, 40), vy: rand(-60, 20), life: .5, max: .5, c: LC(), r: rand(2, 4) });
      if (b.t <= 0) {
        b.sweeps.shift(); A.out = 0;
        if (b.sweeps.length) setBoss('tele_sweep', .45);   // 枯朽：馬上換高度再掃一次
        else endAttack(.95);
      }
      break;
    }
    // ---- 根刺 ----
    case 'tele_roots': sink = k; eye = .5 + .5 * k; if (Math.random() < dt * 30) spark(edge() + rand(-40, 40), GROUND - 2, 1, GLOW, 160, .5, -PI / 2);
      if (b.t <= 0) {
        shake = 8; SFX.slam();
        const rows = P2() && !(typeof DODGE !== 'undefined' && DODGE) ? 3 : 2;   // 躲避模式：第二階段也是兩排（三排要在空中待太久，還會跟小芽的刺疊在一起）
        for (let r = 0; r < rows; r++) {
          const start = edge() + b.face * (40 + r * 30), sp = 95, d0 = r * (rows > 2 && typeof DODGE !== 'undefined' && DODGE ? .95 : .45);   // 躲避模式：第二階段三排之間隔 0.95 秒（一排跳一次；原本 0.45 秒要一口氣跳過三排）
          for (let i = 0; i < 16; i++) { const x = start + b.face * i * sp; if (x < 20 || x > VW - 20) break; hazards.push({ type: 'root', x, t: 0, delay: d0 + i * .065, warn: .36, up: .3 }); }
        }
        endAttack(typeof DODGE !== 'undefined' && DODGE ? (rows - 1) * (rows > 2 ? .95 : .45) + 1.2 : .9);   // 躲避模式：根刺全部收回去之後才出下一招（不會跟頭上的橫掃疊在一起）
      }
      break;
    // ---- 種子 ----
    case 'tele_seeds': sway = k; if (Math.random() < dt * 25) parts.push({ x: b.x + rand(-180, 120), y: rand(250, 360), vx: rand(-60, 20), vy: rand(40, 90), life: 1.4, max: 1.4, c: LC(), r: rand(2, 3.5) });
      if (b.t <= 0) {
        const n = P2() ? 4 : 3;
        for (let i = 0; i < n; i++) { let x; do x = rand(80, VW - 80); while (Math.abs(x - pcx()) < 90 || Math.abs(x - tcx()) < 170); hazards.push({ type: 'seed', x, y: 300, vy: 0, vx: rand(-30, 30) }); }
        tone(500, .3, 'triangle', .05, .5); endAttack(.8);
      }
      break;
    // ---- 葉刃風暴 ----
    case 'tele_leaves': lean = k; sway = .4; if (Math.random() < dt * 30) { const q = rand(0, TAU); parts.push({ x: b.x + 40 + Math.cos(q) * 160, y: 330 + Math.sin(q) * 70, vx: -Math.cos(q) * 120, vy: -Math.sin(q) * 60, life: .4, max: .4, c: LC(), r: rand(2, 3.5) }); }
      if (b.t <= 0) {
        const gaps = [], n = P2() ? 4 : 3; let last = -1;
        for (let w = 0; w < n; w++) { let gi; do gi = Math.floor(rand(0, 4)); while (gi === last); last = gi; gaps.push(gi); }
        gaps.forEach((gi, w) => hazards.push({ type: 'wall', x: edge() + b.face * 10, dir: b.face, delay: w * (P2() ? .62 : .75), gap: gi }));
        noiseBurst(.6, .2, 2500); endAttack(1.0 + n * .5);
      }
      break;
    // ---- 貼身太久：腳邊炸出樹根 ----
    case 'tele_burst': sink = .5; b.sway = Math.sin(b.t * 60) * .3; if (Math.random() < dt * 40) spark(tcx() + rand(-300, 300), GROUND - 2, 1, GLOW, 200, .5, -PI / 2);
      if (b.t <= 0) { shake = 10; SFX.slam(); setBoss('burst', .3); }
      break;
    case 'burst': {
      sink = -.2; const hb = { x: b.x - 230, y: GROUND - 120, w: b.w + 460, h: 120 };   // 樹幹兩邊都會炸
      if (hitBox(p, hb)) hurtPlayer(1, tcx());
      if (b.t <= 0) endAttack(.6);
      break;
    }

    case 'recover': eye = .3;
      if (b.close > 1.3 && b.t < b.tMax * .6) { b.close = 0; b.chain = 0; startAttack('burst'); break; }   // 一直黏著砍：後搖還沒結束就炸
      if (b.t <= 0) { if (b.chain > 0) { b.chain--; startAttack(); } else setBoss('idle', rand(.25, .45) * K()); } break;
    case 'roar':                                           // 枯朽：葉子變紫、樹皮裂開
      sway = 1; eye = 1.2; shake = Math.max(shake, 4);
      if (b.t < 1.3 && !b.sub) { b.sub = 1; p.vx = (pcx() < tcx() ? -1 : 1) * 560; p.vy = -320; p.ground = false; for (let i = 0; i < 3; i++) ring(b.x + 60, GROUND - 200, ROT, i * .15); }
      if (Math.random() < dt * 40) parts.push({ x: b.x + rand(-200, 150), y: rand(250, 420), vx: rand(-80, 0), vy: rand(20, 90), life: 1.2, max: 1.2, c: ROT, r: rand(2, 4) });
      if (b.t <= 0) setBoss('idle', .4);
      break;
    case 'dead': eye = 0; sink = Math.min(1, 1 - b.t / 3); if (Math.random() < dt * 30) parts.push({ x: b.x + rand(-200, 150), y: rand(250, 500), vx: rand(-60, 20), vy: rand(30, 90), life: 1.4, max: 1.4, c: '160,140,100', r: rand(2, 4) }); break;
  }
  // 第二階段：孢子
  if (P2() && !['dead', 'roar'].includes(b.st)) {
    b.sporeT = (b.sporeT ?? 2) - dt;
    if (b.sporeT <= 0 && hazards.filter(h => h.type === 'spore').length < 3) { b.sporeT = rand(3.2, 4.2); hazards.push({ type: 'spore', x: b.x + rand(-120, 60), y: rand(300, 400), vx: -40, vy: 0, life: 7 }); tone(300, .3, 'sine', .04, .6); }
  }
  const s = 1 - Math.exp(-dt * 10);
  b.lift += (lift - b.lift) * s; b.sink += (sink - b.sink) * s; b.sway += (sway - b.sway) * s; b.lean += (lean - b.lean) * s; b.eye += (eye - b.eye) * s;
  for (const sp of b.sprouts) updateSprout(sp, dt);
  b.sprouts = b.sprouts.filter(sp => sp.st !== 'gone');
  // 樹幹是一面牆：推開主角（玄燕的影閃例外：p.phasing）
  const body = { x: b.x + 30, y: b.y + 20, w: b.w - 60, h: b.h - 20 };
  if (overlap(p, body) && !p.phasing) { if (pcx() < tcx()) p.x = Math.min(p.x, body.x - p.w); else p.x = Math.max(p.x, body.x + body.w); }
}
function endAttack(rec) { setBoss('recover', rec * K()); }

// ---- 小芽：種子落地長出來，會瞄準你射刺 ----
function updateSprout(sp, dt) {
  sp.t -= dt; sp.flash -= dt; sp.life -= dt;
  if (sp.life <= 0 && sp.st !== 'dead') { sp.st = 'dead'; sp.t = .5; }
  switch (sp.st) {
    case 'grow': if (sp.t <= 0) { sp.st = 'idle'; sp.t = rand(.8, 1.6); } break;
    case 'idle': if (sp.t <= 0) { sp.st = 'aim'; sp.t = .55; } break;
    case 'aim': if (sp.t <= 0) {
      const x0 = sp.x + sp.w / 2, y0 = sp.y + 6, a = Math.atan2(pcy() - y0, pcx() - x0);
      hazards.push({ type: 'thorn', x: x0, y: y0, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520, a });
      tone(900, .06, 'triangle', .04); sp.st = 'idle'; sp.t = rand(1.8, 2.4) * K();
    } break;
    case 'dead': if (sp.t <= 0) sp.st = 'gone'; break;
  }
}
// 躲避模式：小芽閃避穿過 2 次就倒、8 秒自己枯掉（原本 4 下、15 秒）
const targets = () => boss.sprouts.filter(sp => sp.st === 'idle' || sp.st === 'aim');
function targetDown(sp) { sp.st = 'dead'; sp.t = .5; for (let i = 0; i < 10; i++) parts.push({ x: sp.x + rand(0, sp.w), y: sp.y + rand(0, sp.h), vx: rand(-150, 150), vy: rand(-300, -80), life: .6, max: .6, c: LC(), r: rand(2, 3.5), grav: 1 }); SFX.shatter(); }

// ---------------------------------------------------------------------
// 攻擊物
// ---------------------------------------------------------------------
const GAP_BANDS = [[GROUND - 70, GROUND], [GROUND - 190, GROUND - 90], [GROUND - 310, GROUND - 210], [GROUND - 430, GROUND - 330]];   // 葉子牆的缺口（由下往上）
function rootH(h) { const t = h.t - h.delay - h.warn; if (t < 0) return 0; if (t < .07) return t / .07; if (t < h.up) return 1; return Math.max(0, 1 - (t - h.up) / .15); }
function hzBox(h) {
  if (h.type === 'root') { const k = rootH(h); return k > 0 ? { x: h.x - 20, y: GROUND - 110 * k, w: 40, h: 110 * k } : null; }
  if (h.type === 'thorn') return { x: h.x - 8, y: h.y - 8, w: 16, h: 16 };
  if (h.type === 'spore') return { x: h.x - 16, y: h.y - 16, w: 32, h: 32 };
  if (h.type === 'seed') return { x: h.x - 9, y: h.y - 9, w: 18, h: 18 };
  return null;
}
function updateHazards(dt) {
  const p = player, b = boss;
  for (const h of hazards) {
    if (h.type === 'root') { h.t += dt; if (h.t > h.delay + h.warn + h.up + .2) h.dead = true; }
    else if (h.type === 'seed') {
      h.vy += 1300 * dt; h.y += h.vy * dt; h.x += h.vx * dt;
      const sy = surfaceY(h.x);
      if (h.y >= sy) { h.dead = true; b.sprouts.push({ kind: 'sprout', x: h.x - 16, y: sy - 38, w: 32, h: 38, ...(typeof DODGE !== 'undefined' && DODGE ? { hp: 2, maxHp: 2, life: 8 } : { hp: 4, maxHp: 4, life: 15 }), st: 'grow', t: .7, flash: 0 }); dust(h.x, sy, 8); tone(400, .15, 'triangle', .05, 1.6); }
    } else if (h.type === 'thorn') {
      h.x += h.vx * dt; h.y += h.vy * dt; if (h.x < -30 || h.x > VW + 30 || h.y > GROUND || h.y < -30) h.dead = true;
    } else if (h.type === 'spore') {
      h.life -= dt; const dx = pcx() - h.x, dy = pcy() - h.y, L = Math.hypot(dx, dy) || 1;
      h.vx += dx / L * 120 * dt; h.vy += dy / L * 120 * dt; const v = Math.hypot(h.vx, h.vy), mx = 120; if (v > mx) { h.vx *= mx / v; h.vy *= mx / v; }
      h.x += h.vx * dt; h.y += h.vy * dt; if (h.life <= 0) { h.dead = true; spark(h.x, h.y, 6, ROT, 200, PI); }
    } else if (h.type === 'wall') {
      if (h.delay > 0) { h.delay -= dt; continue; }
      h.x += h.dir * (P2() ? 640 : 560) * dt; if (h.x < -40 || h.x > VW + 40) { h.dead = true; continue; }
      const [g0, g1] = GAP_BANDS[h.gap];
      if (p.x + p.w > h.x - 18 && p.x < h.x + 18 && !(p.y >= g0 - 6 && p.y + p.h <= g1 + 6) && p.y + p.h > GROUND - 470) hurtPlayer(1, h.x);
    }
    const box = hzBox(h);
    if (box && !h.dead && hitBox(p, box)) { hurtPlayer(1, h.x); if (h.type !== 'root') h.dead = true; }
  }
  hazards = hazards.filter(h => !h.dead);
}
function slashHazards(hb) {                                // 刺、孢子、還在掉的種子可以用武器打掉
  for (const h of hazards) if ((h.type === 'thorn' || h.type === 'spore' || h.type === 'seed') && !h.dead && overlap(hb, hzBox(h))) { h.dead = true; spark(h.x, h.y, 8, h.type === 'spore' ? ROT : LC(), 350, PI); SFX.shatter(); }
}
function onDamage(b) {
  if (b.phase === 1 && b.hp <= HP / 2) { b.phase = 2; b.chain = 0; b.arm.out = 0; b.sweeps = []; hazards = hazards.filter(h => h.type === 'thorn'); setBoss('roar', 1.6); SFX.roar(); }
}

// ---------------------------------------------------------------------
// 畫
// ---------------------------------------------------------------------
function drawBranch(b, white) {                             // 會掃人的那根大樹枝
  const A = b.arm, px = edge() - b.face * 10, py = A.y, L = 90 + A.out * 1200;
  g.save(); g.translate(px, py - (1 - A.out) * b.lift * 60); g.scale(-b.face, 1); g.rotate(-A.a * (1 - A.out));   // 往後高高舉起
  g.fillStyle = white ? '#fff' : BARK; g.beginPath(); g.moveTo(10, -22); g.lineTo(-L, -6); g.lineTo(-L - 20, 0); g.lineTo(-L, 6); g.lineTo(10, 22); g.closePath(); g.fill();
  g.strokeStyle = white ? '#fff' : BARK2; g.lineWidth = 2; g.beginPath(); for (let x = -40; x > -L; x -= 70) { g.moveTo(x, -8); g.lineTo(x - 30, -2); } g.stroke();
  if (!white) for (let x = -60; x > -L; x -= 110) { g.fillStyle = `rgba(${LC()},.9)`; g.beginPath(); g.ellipse(x, -14, 16, 8, -.4, 0, TAU); g.fill(); }   // 枝上的葉子
  g.restore();
}
function draw() {
  const b = boss, white = b.flash > 0, x0 = b.x, base = GROUND + b.sink * 16, sway = Math.sin(b.ph * 1.3) * 4 + b.sway * Math.sin(b.ph * 18) * 8;
  for (const sp of b.sprouts) drawSprout(sp);
  g.save(); if (b.st === 'dead') g.globalAlpha = clamp(.3 + b.t / 3, .3, 1);
  // 樹根（往左邊伸出去）
  g.fillStyle = white ? '#fff' : BARK2;
  for (const s2 of [-1, 1]) for (let i = 0; i < 2; i++) { const rx = x0 + b.w / 2 + s2 * (40 + i * 30); g.beginPath(); g.moveTo(rx, base - 40); g.quadraticCurveTo(rx + s2 * (40 + i * 10), base - 10, rx + s2 * (90 + i * 30), base); g.lineTo(rx - s2 * 20, base); g.fill(); }
  // 樹幹
  const gr = g.createLinearGradient(x0, 0, x0 + b.w, 0); gr.addColorStop(0, white ? '#fff' : '#6d4c38'); gr.addColorStop(1, white ? '#fff' : BARK2);
  g.fillStyle = gr; g.beginPath(); g.moveTo(x0 + 20, base); g.lineTo(x0 + 40 + sway * .3, b.y + 40); g.lineTo(x0 + b.w - 20 + sway * .3, b.y + 30); g.lineTo(x0 + b.w, base); g.closePath(); g.fill();
  if (!white) {
    g.strokeStyle = BARK2; g.lineWidth = 3; g.beginPath();
    for (let i = 0; i < 6; i++) { const lx = x0 + 50 + i * 22; g.moveTo(lx, base - 10); g.quadraticCurveTo(lx + 8, base - 140, lx - 4, b.y + 50); } g.stroke();
    if (P2()) { g.strokeStyle = `rgba(${ROT},.8)`; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x0 + 70, b.y + 80); g.lineTo(x0 + 90, b.y + 140); g.lineTo(x0 + 76, b.y + 200); g.moveTo(x0 + 130, b.y + 60); g.lineTo(x0 + 118, b.y + 120); g.stroke(); }
    // 臉：兩個發光的樹洞眼睛＋嘴巴
    const fy = b.y + 110, ec = P2() ? ROT : GLOW, er = 10 + b.eye * 6;
    for (const ex of [x0 + 58, x0 + 112]) {
      g.fillStyle = '#1a100a'; g.beginPath(); g.ellipse(ex, fy, 18, 12 + b.eye * 2, 0, 0, TAU); g.fill();
      const eg = g.createRadialGradient(ex, fy, 0, ex, fy, er * 2); eg.addColorStop(0, `rgba(255,255,230,${Math.min(1, b.eye)})`); eg.addColorStop(.4, `rgba(${ec},${Math.min(1, b.eye)})`); eg.addColorStop(1, `rgba(${ec},0)`);
      g.fillStyle = eg; g.beginPath(); g.arc(ex, fy, er * 2, 0, TAU); g.fill();
    }
    g.fillStyle = '#1a100a'; g.beginPath(); g.ellipse(x0 + 86, fy + 60, 26, 10 + b.lift * 10 + b.sink * 8, 0, 0, TAU); g.fill();
  }
  drawBranch(b, white);
  // 樹冠：一大團葉子（會搖、往後仰）
  const cxn = x0 + b.w / 2 + sway - b.face * b.lean * 40, cyn = b.y - 20 - b.lean * 10;
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * TAU, r = 110 + (i % 3) * 22, lx = cxn + Math.cos(a) * r * 1.3, ly = cyn + Math.sin(a) * r * .55;
    g.fillStyle = white ? '#fff' : `rgba(${i % 2 ? LC() : LC2()},.95)`; g.beginPath(); g.arc(lx, ly, 70 - (i % 4) * 8, 0, TAU); g.fill();
  }
  g.fillStyle = white ? '#fff' : `rgba(${LC2()},1)`; g.beginPath(); g.ellipse(cxn, cyn, 170, 90, 0, 0, TAU); g.fill();
  g.restore();
}
function drawSprout(sp) {
  const white = sp.flash > 0, x = sp.x + sp.w / 2, y = sp.y + sp.h, grow = sp.st === 'grow' ? clamp(1 - sp.t / .7, 0, 1) : sp.st === 'dead' ? clamp(sp.t / .5, 0, 1) : 1;
  g.save(); g.translate(x, y); g.scale(grow, grow);
  g.strokeStyle = white ? '#fff' : `rgb(${LC2()})`; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-6, -16, 0, -28); g.stroke();
  g.fillStyle = white ? '#fff' : `rgb(${LC()})`; g.beginPath(); g.ellipse(-10, -10, 10, 5, -.5, 0, TAU); g.ellipse(10, -12, 10, 5, .5, 0, TAU); g.fill();
  const open = sp.st === 'aim' ? clamp(1 - sp.t / .55, 0, 1) : 0, a = Math.atan2(pcy() - (y - 34), pcx() - x);
  g.translate(0, -32); g.rotate(a);
  g.fillStyle = white ? '#fff' : '#c0504d'; g.beginPath(); g.arc(0, 0, 11, open * .6, TAU - open * .6); g.lineTo(0, 0); g.fill();   // 花苞張開＝要射了
  if (open > .3 && !white) { g.fillStyle = `rgba(255,240,180,${open})`; g.beginPath(); g.arc(4, 0, 4, 0, TAU); g.fill(); }
  g.restore();
}
function drawHazards() {
  for (const h of hazards) {
    if (h.type === 'root') {
      const t = h.t - h.delay;
      if (t > 0 && t < h.warn) { g.fillStyle = `rgba(${GLOW},${.3 + .3 * Math.sin(timer * 40)})`; g.beginPath(); g.ellipse(h.x, GROUND, 22, 4, 0, 0, TAU); g.fill(); dust(h.x, GROUND, Math.random() < .2 ? 1 : 0); }
      const k = rootH(h);
      if (k > 0) {
        const hh = 110 * k; g.fillStyle = BARK; g.beginPath(); g.moveTo(h.x - 20, GROUND); g.quadraticCurveTo(h.x - 14, GROUND - hh * .6, h.x - 3, GROUND - hh); g.lineTo(h.x + 4, GROUND - hh + 6); g.quadraticCurveTo(h.x + 14, GROUND - hh * .5, h.x + 20, GROUND); g.fill();
        g.strokeStyle = `rgba(${GLOW},.5)`; g.lineWidth = 2; g.beginPath(); g.moveTo(h.x - 2, GROUND - 6); g.lineTo(h.x, GROUND - hh + 12); g.stroke();
      }
    } else if (h.type === 'seed') {
      g.fillStyle = '#7a5a2e'; g.beginPath(); g.ellipse(h.x, h.y, 8, 11, 0, 0, TAU); g.fill(); g.fillStyle = `rgb(${LC()})`; g.beginPath(); g.ellipse(h.x + 4, h.y - 10, 6, 3, .6, 0, TAU); g.fill();
    } else if (h.type === 'thorn') {
      g.save(); g.translate(h.x, h.y); g.rotate(h.a); g.fillStyle = '#e8e0c8'; g.beginPath(); g.moveTo(12, 0); g.lineTo(-8, -4); g.lineTo(-8, 4); g.closePath(); g.fill(); g.restore();
    } else if (h.type === 'spore') {
      glowDot(h.x, h.y, 26, [[0, '230,200,255', .95], [.5, ROT, .7], [1, ROT, 0]]);   // 柔光：特效圖庫（js/fxatlas.js）
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + timer * 2; g.fillStyle = `rgba(${ROT},.9)`; g.beginPath(); g.arc(h.x + Math.cos(a) * 15, h.y + Math.sin(a) * 15, 3, 0, TAU); g.fill(); }
    } else if (h.type === 'wall' && h.delay <= 0) {        // 葉子牆：一整排旋轉的葉刃，中間留一個缺口
      const [g0, g1] = GAP_BANDS[h.gap];
      for (let y = GROUND - 460; y < GROUND; y += 28) {
        if (y + 14 > g0 && y - 14 < g1) continue;
        g.save(); g.translate(h.x + Math.sin(y * .1 + timer * 6) * 6, y + 14); g.rotate(timer * 14 + y);
        g.fillStyle = `rgba(${LC()},.95)`; g.beginPath(); g.ellipse(0, 0, 14, 6, 0, 0, TAU); g.fill();
        g.strokeStyle = 'rgba(240,255,220,.8)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-12, 0); g.lineTo(12, 0); g.stroke();
        g.restore();
      }
    }
  }
}

// ---------------------------------------------------------------------
// 場景：黃昏的森林深處
// ---------------------------------------------------------------------
function paintBG(c) {
  let gr = c.createLinearGradient(0, 0, 0, VH); gr.addColorStop(0, '#16201a'); gr.addColorStop(.5, '#263a26'); gr.addColorStop(1, '#3a4a2a');
  c.fillStyle = gr; c.fillRect(0, 0, VW, VH);
  gr = c.createRadialGradient(600, 380, 0, 600, 380, 520); gr.addColorStop(0, 'rgba(255,220,150,.18)'); gr.addColorStop(1, 'rgba(255,220,150,0)'); c.fillStyle = gr; c.fillRect(0, 0, VW, VH);
  for (const [col, n, w0] of [['#1c2a1c', 9, 60], ['#121c12', 6, 90]]) for (let i = 0; i < n; i++) {     // 遠方的樹幹
    const x = (i + .5) / n * VW + rand(-40, 40), w = w0 + rand(-15, 15); c.fillStyle = col; c.fillRect(x - w / 2, 0, w, GROUND);
  }
  gr = c.createLinearGradient(0, GROUND, 0, VH); gr.addColorStop(0, '#3e5a2c'); gr.addColorStop(1, '#1e2c16');
  c.fillStyle = gr; c.fillRect(0, GROUND, VW, VH - GROUND);
  c.fillStyle = 'rgba(160,220,110,.6)'; c.fillRect(0, GROUND, VW, 2);
  for (let i = 0; i < 160; i++) { const x = rand(0, VW); c.strokeStyle = `rgba(120,180,80,${rand(.3, .7)})`; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, GROUND); c.lineTo(x + rand(-4, 4), GROUND - rand(5, 14)); c.stroke(); }
}
function drawBack() {                                       // 螢火蟲
  for (let i = 0; i < 30; i++) {
    const x = (i * 211.7) % (VW - 300) + Math.sin(timer * .6 + i) * 40, y = 280 + (i * 97) % 420 + Math.cos(timer * .8 + i * 2) * 20, a = .3 + .3 * Math.sin(timer * 3 + i);
    g.fillStyle = `rgba(210,255,150,${a})`; g.beginPath(); g.arc(x, y, 2, 0, TAU); g.fill();
  }
}
function drawPlat(pl) {                                     // 長青苔的橫木
  g.fillStyle = '#5a4030'; g.beginPath(); g.roundRect ? g.roundRect(pl.x, pl.y, pl.w, 16, 8) : g.rect(pl.x, pl.y, pl.w, 16); g.fill();
  g.fillStyle = 'rgba(130,190,90,.9)'; g.beginPath(); g.roundRect ? g.roundRect(pl.x + 4, pl.y - 2, pl.w - 8, 6, 3) : g.rect(pl.x + 4, pl.y - 2, pl.w - 8, 6); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1.5; g.beginPath(); g.arc(pl.x + 10, pl.y + 8, 5, 0, TAU); g.arc(pl.x + pl.w - 10, pl.y + 8, 5, 0, TAU); g.stroke();
}

BOSSES['elder-tree'] = {
  deflect: dfl({ tele: ['tele_sweep'], atk: ['sweep'], rest: b => { b.sweeps = []; setBoss('idle', .5); } }),   // 黃光彈刀（js/deflect.js）：橫掃
  name: '森之古樹', name2: '森之古樹・枯朽',
  create, update, updateHazards, draw, drawHazards, hzBox, onDamage, slashHazards, targets, targetDown,
  paintBG, drawBack, drawPlat, noSnow: true, band: ['#3e5a2c', '#141e10'],
  debug: { go: a => { boss.chain = 0; startAttack(a); } },
  hint: b => b.phase === 2 ? '提示：紫色孢子會追著你，可以砍掉；枝掃會一低一高連掃兩次，看樹枝舉的高度' : '提示：樹枝放很低＝要跳，舉在半空＝站在地上別動；葉子牆找缺口或用衝刺穿過去；一直黏在樹幹旁邊砍，腳下會炸出樹根'
};
})();
