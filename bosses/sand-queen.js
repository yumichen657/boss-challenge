// =====================================================================
// Boss：沙蟲女王（sand-queen）—— 第 15 關
// 機制「流沙」：整片沙地往女王那邊流 —— 站在地上會被慢慢拖過去（第一階段 55／秒、第二階段 70／秒，靠很近時不拖）。
//   女王鑽進沙裡換位置時，原地留下一個「流沙坑」（3.5 秒）：踩進去走路變慢、被往坑中間拉，在中間待太久會被吞（扣 1）。
//   第二階段的「沙漩」：女王張開大口，把整片沙地往嘴裡吸，最後一口咬下去。
//   鑽在沙裡時打不到（每次只有 1 秒左右）。
// 招式（前搖只用動作表現；每一招都從牠身上出來）：
//   沙彈：身體往後仰、嘴裡發光 → 吐出三顆（第二階段五顆）大沙球，落在你和你兩邊 210 的地方炸開 → 站到沙球中間
//   地尾刺：頭低下去，地面一道沙浪從牠腳下鑽到你腳下，停住鼓起來 0.55 秒後尾巴刺出地面（走開）；三次（第二階段四次），每次都追你當下的位置
//   破沙躍：身體往你那邊高高仰起 → 整條蟲從沙裡躍出，畫一道弧鑽進 650 外的沙裡 → 站在弧的正中間底下最安全，起點和落點都會被撞到；
//     第二階段會再躍回來一次
//   倒身砸：上半身往你那邊倒下去（倒下的範圍 320），砸地的沙浪往兩邊跑（跳）；可以彈刀
//   沙漩（第二階段）：半身沉進沙裡、大口朝天 → 整片沙地往嘴裡吸 2.8 秒（空中吸力減半），每 0.7 秒噴出一道貼地沙浪（跳），最後一口咬下去（離嘴 150 內會被咬到）；可以彈刀
// =====================================================================
(() => {
const WINDUP = { spit: .66, tail: .55, breach: .72, slam: .64, vortex: .7 };
const RECOVER = { spit: .5, tail: .45, breach: .55, slam: .6, vortex: .55 };
const CHAIN = [.68, .78];
const FLOW = [55, 70], PIT = { r: 90, life: 3.5, sink: 1.0, slow: .45, pull: 120 };
const VORTEX = { t: 2.8, pull: 170, every: .7, bite: 150 };
const SAND = '230,190,120', VIO = '170,110,230', DARK = '90,60,40';
const PK = () => boss.phase === 2 ? .82 : 1;
const P2 = () => boss.phase === 2;
const ATTACKS1 = ['spit', 'tail', 'breach', 'slam'];
const ATTACKS2 = ['spit', 'tail', 'breach', 'slam', 'vortex'];
const cx = () => boss.cx;
const pcx = () => player.x + player.w / 2;
const H = 250;

function pickAttack() {
  const b = boss, list = (P2() ? ATTACKS2 : ATTACKS1).filter(a => a !== b.last);
  const F = window.__forceAtk;
  if (F && (b.fI || 0) < F.length) { b.fI = (b.fI || 0) + 1; return b.last = F[b.fI - 1]; }
  return b.last = list[Math.floor(Math.random() * list.length)];
}
function startAtk(a) {
  const b = boss; a = a || pickAttack();
  b.atk = a; b.face = pcx() > cx() ? 1 : -1;
  if (a === 'tail') b.left = P2() ? 4 : 3;
  if (a === 'breach') b.left = P2() ? 2 : 1;
  setBoss('tele_' + a, WINDUP[a] * PK());
}
function recover(a) { setBoss('recover', RECOVER[a] * PK()); }
function sync() {                                              // 打擊判定的方框跟著露出來的高度
  const b = boss, h = Math.max(30, H * b.e);
  b.w = 110; b.h = h; b.x = b.cx - 55; b.y = GROUND - h - (b.air || 0);
}
// 鑽進沙裡換位置（原地留下流沙坑）
function burrow(to, then) {
  const b = boss; b.to = clamp(to, 120, VW - 120); b.then = then;
  setBoss('dive', .4); SFX.dash();
}

function update(dt) {
  const b = boss, p = player;
  b.flash -= dt; b.t -= dt;
  b.e += ((b.eT ?? 1) - b.e) * Math.min(1, dt * 10); b.eT = 1;
  b.lean += ((b.leanT ?? 0) - b.lean) * Math.min(1, dt * 9); b.leanT = Math.sin(timer * 1.6) * .06;
  b.mouth += ((b.mouthT ?? 0) - b.mouth) * Math.min(1, dt * 12); b.mouthT = 0;
  const toP = pcx() - cx(), faceP = () => { b.face = toP > 0 ? 1 : -1; };
  if (b.st.startsWith('tele') && !b.sub) { b.sub = 1; SFX.windup(b.tMax); }

  switch (b.st) {
    case 'intro': b.eT = clamp(1 - b.t / 1.2, 0, 1); if (b.t <= 0) setBoss('idle', .5); break;
    case 'idle': faceP(); if (b.t <= 0) {
      b.moves = (b.moves || 0) + 1;
      if (b.moves >= 3 && Math.abs(toP) < 260) { b.moves = 0; burrow(pcx() + (toP > 0 ? -1 : 1) * 480 * (Math.random() < .5 ? 1 : -1), null); }
      else startAtk();
    } break;

    // ---- 鑽沙換位置 ----
    case 'dive': b.eT = 0; if (b.t <= 0) {
      hazards.push({ type: 'pit', x: b.cx, life: PIT.life, max: PIT.life });
      b.from = b.cx; setBoss('tunnel', clamp(Math.abs(b.to - b.cx) / 1100, .35, .8));
    } break;
    case 'tunnel': {
      b.eT = 0; b.e = 0;
      const k = 1 - clamp(b.t / b.tMax, 0, 1); b.cx = b.from + (b.to - b.from) * EASE.io(k);
      if (Math.random() < .9) parts.push({ x: b.cx + rand(-40, 40), y: GROUND - 4, vx: rand(-60, 60), vy: rand(-180, -60), life: .4, max: .4, c: SAND, r: rand(2, 4) });
      if (b.t <= 0) { setBoss('emerge', .4); shake = 8; dust(b.cx, GROUND, 16); SFX.slam(); }
      break;
    }
    case 'emerge': if (b.t <= 0) { faceP(); if (b.then) startAtk(b.then); else setBoss('idle', P2() ? .15 : .3); } break;

    // ---- 沙彈 ----
    case 'tele_spit': faceP(); b.leanT = -.35; b.mouthT = 1; if (b.t <= 0) {
      const n = P2() ? 5 : 3, mx = cx() + b.face * 40, my = GROUND - H * b.e + 30;
      for (let i = 0; i < n; i++) { const tx = clamp(pcx() + (i - (n - 1) / 2) * 210, 40, VW - 40); hazards.push({ type: 'ball', x: mx, y: my, fx: mx, fy: my, tx, t: 0, fly: .85 + Math.abs(i - (n - 1) / 2) * .06 }); }
      SFX.swing('n3'); recover('spit');
    } break;

    // ---- 地尾刺 ----
    case 'tele_tail': faceP(); b.leanT = .35; b.eT = .7; if (b.t <= 0) { tailOut(); setBoss('tail_go', 9); } break;
    case 'tail_go':
      b.leanT = .3; b.eT = .7;
      if (b.left <= 0 && !hazards.some(h => h.type === 'tail' || h.type === 'ripple')) recover('tail');
      break;

    // ---- 破沙躍 ----
    case 'tele_breach': faceP(); b.leanT = .55; b.eT = 1.1; if (b.t <= 0) breachOff(); break;
    case 'breach_go': {
      const k = clamp(1 - b.t / b.tMax, 0, 1), x = b.bx0 + (b.bx1 - b.bx0) * k, y = GROUND - 340 * 4 * k * (1 - k) - 40 * Math.sin(k * PI);
      b.trail.unshift([x, y]); if (b.trail.length > 26) b.trail.pop();
      b.cx = x; b.e = 0; b.eT = 0;
      for (let i = 0; i < b.trail.length; i += 2) { const [sx, sy] = b.trail[i], r = 46 - i * .6; if (sy > GROUND + 20) continue; const dx = clamp(sx, p.x, p.x + p.w) - sx, dy = clamp(sy, p.y, p.y + p.h) - sy; if (nearD(Math.hypot(dx, dy), r)) { hurtPlayer(1, sx); break; } }
      if (Math.random() < .8) parts.push({ x, y, vx: rand(-80, 80), vy: rand(-60, 60), life: .4, max: .4, c: SAND, r: rand(2, 4) });
      if (b.t <= 0) {
        b.cx = b.bx1; b.trail = []; shake = 12; SFX.slam(); dust(b.cx, GROUND, 22);
        b.left--;
        if (b.left > 0) { setBoss('breach_mid', .5); } else { setBoss('emerge', .45); b.then = null; }
      }
      break;
    }
    case 'breach_mid': b.eT = .8; faceP(); b.leanT = .5; if (b.t <= 0) { b.face = pcx() > cx() ? 1 : -1; breachOff(); } break;

    // ---- 倒身砸 ----
    case 'tele_slam': faceP(); b.leanT = -.4; b.mouthT = .4; if (b.t <= 0) { setBoss('slam_go', .22); SFX.heavy(); } break;
    case 'slam_go': {
      const k = clamp(1 - b.t / b.tMax, 0, 1); b.leanT = 1.5 * EASE.out(k); b.lean = b.leanT; b.eT = 1;
      const x0 = b.face > 0 ? cx() : cx() - 320, box = { x: x0, y: GROUND - 100, w: 320, h: 100 };
      if (k > .55 && hitBox(p, box)) hurtPlayer(1, cx() + b.face * 160);
      if (b.t <= 0) { shake = 14; SFX.slam(); dust(cx() + b.face * 200, GROUND, 24); for (const d of [-1, 1]) hazards.push({ type: 'swave', x: cx() + b.face * 160 + d * 170, dir: d, sp: P2() ? 600 : 540 }); setBoss('slam_rec', .5); }
      break;
    }
    case 'slam_rec': b.leanT = 1.5 * (b.t / .5); b.lean = b.leanT; if (b.t <= 0) recover('slam'); break;

    // ---- 沙漩（第二階段）----
    case 'tele_vortex': b.eT = .55; b.mouthT = 1; b.leanT = 0; if (b.t <= 0) { setBoss('vortex_go', VORTEX.t); b.wv = .2; SFX.roar(); } break;
    case 'vortex_go': {
      b.eT = .55; b.mouthT = 1; b.leanT = 0;
      const d = cx() - pcx(), pull = (p.ground ? 1 : .5) * VORTEX.pull * Math.min(1, Math.abs(d) / 120);
      if (Math.abs(d) > 20) p.x = clamp(p.x + Math.sign(d) * pull * dt, 8, VW - 8 - p.w);
      b.wv -= dt; if (b.wv <= 0) { b.wv = VORTEX.every; for (const s of [-1, 1]) hazards.push({ type: 'swave', x: cx() + s * 70, dir: s, sp: 520 }); }
      if (Math.random() < .9) { const a = rand(0, PI), r = rand(200, 600); parts.push({ x: cx() + Math.cos(a) * r * (Math.random() < .5 ? -1 : 1), y: GROUND - rand(0, 30), vx: Math.sign(cx() - (cx() + Math.cos(a) * r)) * 260, vy: -20, life: .6, max: .6, c: SAND, r: rand(2, 3) }); }
      if (b.t <= 0) { setBoss('vortex_bite', .22); SFX.heavy(); shake = 12; }
      break;
    }
    case 'vortex_bite': {
      b.eT = .9; b.mouthT = 0;
      const box = { x: cx() - VORTEX.bite, y: GROUND - 200, w: VORTEX.bite * 2, h: 200 };
      if (hitBox(p, box)) hurtPlayer(1, cx());
      if (b.t <= 0) recover('vortex');
      break;
    }

    case 'recover': b.eT = 1; if (b.t <= 0) { if (Math.random() < CHAIN[P2() ? 1 : 0]) startAtk(); else setBoss('idle', P2() ? .15 : .3); } break;
    case 'roar':
      b.mouthT = 1; b.leanT = -.3; shake = Math.max(shake, 5);
      if (b.t < 1.3 && !b.sub2) { b.sub2 = 1; p.vx = (toP > 0 ? 1 : -1) * 520; p.vy = -300; p.ground = false; for (let i = 0; i < 3; i++) ring(cx(), GROUND - 200, VIO, i * .15); }
      if (b.t <= 0) { b.sub2 = 0; setBoss('idle', .2); }
      break;
    case 'dead': b.eT = Math.max(0, b.t / 2); if (Math.random() < .5) parts.push({ x: cx() + rand(-60, 60), y: GROUND - rand(0, 100), vx: rand(-60, 60), vy: rand(-160, -40), life: .9, max: .9, c: SAND, r: rand(2, 4) }); break;
  }
  sync();

  // 流沙：地上的人被慢慢往女王那邊拖（很近時不拖；鑽地、躍出時也不拖）
  if (p.ground && !['dead', 'intro', 'tunnel', 'breach_go', 'vortex_go'].includes(b.st)) {
    const d = cx() - pcx();
    if (Math.abs(d) > 150) p.x = clamp(p.x + Math.sign(d) * FLOW[P2() ? 1 : 0] * dt, 8, VW - 8 - p.w);
  }
  // 碰到露出來的身體只會被推開
  const body = { x: b.x + 10, y: b.y + 20, w: b.w - 20, h: b.h - 20 };
  if (b.e > .5 && overlap(p, body) && !['dead', 'intro', 'slam_go'].includes(b.st) && p.dashT <= 0) {
    if (pcx() < cx()) p.x = Math.min(p.x, body.x - p.w); else p.x = Math.max(p.x, body.x + body.w);
    p.x = clamp(p.x, 8, VW - 8 - p.w);
  }
}
function tailOut() {                                           // 一道沙浪從牠腳下鑽向你現在站的地方
  const b = boss; b.left--;
  hazards.push({ type: 'ripple', x: cx(), tx: clamp(pcx(), 50, VW - 50), sp: 1000, wait: .55 });
}
function breachOff() {
  const b = boss;
  b.bx0 = cx(); b.bx1 = clamp(cx() + b.face * 650, 110, VW - 110);
  if (Math.abs(b.bx1 - b.bx0) < 300) { b.face = -b.face; b.bx1 = clamp(cx() + b.face * 650, 110, VW - 110); }
  hazards.push({ type: 'pit', x: b.bx0, life: PIT.life, max: PIT.life });
  b.trail = []; setBoss('breach_go', 1.0); SFX.dash(); shake = 8; dust(cx(), GROUND, 18);
}

function hzBox(h) {
  if (h.type === 'swave') return { x: h.x - 24, y: GROUND - 52, w: 48, h: 52 };
  if (h.type === 'ball' && h.boom > 0) return { x: h.tx - 60, y: GROUND - 110, w: 120, h: 110 };
  if (h.type === 'tail' && h.act > 0) return { x: h.x - 50, y: GROUND - 320, w: 100, h: 320 };
  return null;
}
function updateHazards(dt) {
  const p = player;
  for (const h of hazards) {
    if (h.dead) continue;
    if (h.type === 'swave') {
      h.x += h.dir * h.sp * dt;
      if (Math.random() < .6) parts.push({ x: h.x, y: GROUND - rand(0, 40), vx: -h.dir * rand(20, 80), vy: rand(-160, -40), life: .4, max: .4, c: SAND, r: rand(2, 4) });
      if (h.x < -60 || h.x > VW + 60) h.dead = true;
    } else if (h.type === 'ball') {
      if (h.boom === undefined) {
        h.t += dt; const k = clamp(h.t / h.fly, 0, 1);
        h.x = h.fx + (h.tx - h.fx) * k; h.y = h.fy + (GROUND - 30 - h.fy) * k - 360 * 4 * k * (1 - k);
        if (k >= 1) { h.boom = .15; shake = Math.max(shake, 7); SFX.slam(); dust(h.tx, GROUND, 14); ring(h.tx, GROUND - 20, SAND); }
      } else { h.boom -= dt; if (h.boom < -.3) h.dead = true; }
    } else if (h.type === 'ripple') {
      const d = h.tx - h.x;
      if (Math.abs(d) > 4) { h.x += Math.sign(d) * Math.min(Math.abs(d), h.sp * dt); if (Math.random() < .8) parts.push({ x: h.x, y: GROUND - 2, vx: rand(-40, 40), vy: rand(-140, -40), life: .3, max: .3, c: SAND, r: rand(2, 3) }); }
      else { h.wait -= dt; if (h.wait <= 0) { h.dead = true; hazards.push({ type: 'tail', x: h.tx, act: .25, life: .5 }); shake = Math.max(shake, 9); SFX.heavy(); dust(h.tx, GROUND, 16); if (boss.st === 'tail_go' && boss.left > 0) tailOut(); } }
    } else if (h.type === 'tail') {
      h.act -= dt; h.life -= dt; if (h.life <= 0) h.dead = true;
    } else if (h.type === 'pit') {                              // 流沙坑：變慢、往中間拉、在中間太久被吞
      h.life -= dt; if (h.life <= 0) h.dead = true;
      const d = h.x - pcx();
      if (p.ground && Math.abs(d) < PIT.r) {
        p.x = clamp(p.x - p.vx * dt * PIT.slow + Math.sign(d) * Math.min(Math.abs(d), PIT.pull * dt), 8, VW - 8 - p.w);
        if (Math.abs(d) < 30) { p.sinkT = (p.sinkT || 0) + dt; if (p.sinkT > PIT.sink) { p.sinkT = 0; hurtPlayer(1, h.x); p.vy = -520; p.ground = false; } }
        else p.sinkT = Math.max(0, (p.sinkT || 0) - dt);
      }
    }
    const box = hzBox(h);
    if (box && hitBox(p, box)) hurtPlayer(1, h.x);
  }
  hazards = hazards.filter(h => !h.dead);
}

// ---------------------------------------------------------------------
// 繪圖：沙色的巨大環節蟲，頭上一圈紫水晶冠、六隻紫眼、四片顎
// ---------------------------------------------------------------------
function segColor(i, wf) { return wf || (i % 2 ? '#b98a56' : '#a8784a'); }
function drawHead(x, y, ang, mouth, wf) {
  g.save(); g.translate(x, y); g.rotate(ang);
  g.fillStyle = wf || '#c79a62'; g.beginPath(); g.arc(0, 0, 46, 0, TAU); g.fill();
  g.fillStyle = wf || '#7a4fb0'; for (let i = 0; i < 5; i++) { const a = -PI / 2 + (i - 2) * .38; g.beginPath(); g.moveTo(Math.cos(a - .12) * 40, Math.sin(a - .12) * 40); g.lineTo(Math.cos(a) * 74, Math.sin(a) * 74); g.lineTo(Math.cos(a + .12) * 40, Math.sin(a + .12) * 40); g.closePath(); g.fill(); }
  const m = .25 + mouth * .7;
  g.fillStyle = wf || '#3a2418'; g.beginPath(); g.ellipse(0, 22, 26 * m + 6, 18 * m + 4, 0, 0, TAU); g.fill();
  g.fillStyle = wf || '#efe2c4'; for (const s of [-1, 1]) for (const k of [0, 1]) { g.save(); g.translate(s * (14 + k * 10), 30); g.rotate(s * (m * .8 + k * .2)); g.beginPath(); g.moveTo(-5, 0); g.lineTo(0, 30 - k * 8); g.lineTo(5, 0); g.closePath(); g.fill(); g.restore(); }
  g.fillStyle = `rgba(${VIO},.95)`; for (let i = 0; i < 6; i++) { const ex = (i - 2.5) * 11, ey = -8 - Math.abs(i - 2.5) * 3; g.beginPath(); g.arc(ex, ey, 4, 0, TAU); g.fill(); }
  g.restore();
}
function draw() {
  const b = boss, wf = b.flash > 0 ? '#ffffff' : null;
  if (b.st === 'dead' && b.t < 1.2) g.globalAlpha = Math.max(0, b.t / 1.2);
  if (b.st === 'breach_go' && b.trail.length) {                 // 躍出：沿著弧畫一節一節的身體
    for (let i = b.trail.length - 1; i >= 0; i -= 2) { const [x, y] = b.trail[i]; if (y > GROUND + 30) continue; g.fillStyle = segColor(i >> 1, wf); g.beginPath(); g.arc(x, y, 46 - i * .6, 0, TAU); g.fill(); }
    const [hx, hy] = b.trail[0], [qx, qy] = b.trail[Math.min(2, b.trail.length - 1)];
    drawHead(hx, hy, Math.atan2(hy - qy, hx - qx) - PI / 2 + PI, .6, wf);
    g.globalAlpha = 1; return;
  }
  // 地上的沙丘
  g.fillStyle = 'rgba(200,160,100,.9)'; g.beginPath(); g.ellipse(cx(), GROUND + 4, 95, 22, 0, PI, TAU); g.fill();
  if (b.e < .05) { g.globalAlpha = 1; return; }
  const top = H * b.e, n = 9, lean = b.lean * b.face;
  let px = cx(), py = GROUND;
  for (let i = 0; i <= n; i++) {                              // 身體：從沙裡往上彎（lean＝往前倒的程度）
    const k = i / n, ang = lean * k * 1.2, x = cx() + Math.sin(ang) * top * k, y = GROUND - Math.cos(ang) * top * k;
    if (i < n) { g.fillStyle = segColor(i, wf); g.beginPath(); g.arc(x, y, 52 - k * 10, 0, TAU); g.fill(); g.strokeStyle = 'rgba(80,50,30,.5)'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 52 - k * 10, -PI * .9, -PI * .1); g.stroke(); }
    else drawHead(x, y, lean * 1.2, b.mouth, wf);
    px = x; py = y;
  }
  if (b.st === 'tele_spit' || b.st === 'tele_vortex') glowDot(px, py + 20, 70, [[0, VIO, .5 * clamp(1 - b.t / b.tMax, 0, 1)], [1, VIO, 0]]);
  g.globalAlpha = 1;
}
function drawHazards() {
  for (const h of hazards) {
    if (h.type === 'pit') {
      const a = Math.min(1, h.life / .5, (h.max - h.life) / .3);
      const gr = g.createRadialGradient(h.x, GROUND, 4, h.x, GROUND, PIT.r); gr.addColorStop(0, `rgba(60,36,20,${.85 * a})`); gr.addColorStop(1, `rgba(120,80,40,0)`);
      g.fillStyle = gr; g.beginPath(); g.ellipse(h.x, GROUND + 2, PIT.r, 16, 0, 0, TAU); g.fill();
      g.strokeStyle = `rgba(${SAND},${.6 * a})`; g.lineWidth = 2; for (let i = 0; i < 2; i++) { const r = ((timer * 50 + i * 45) % PIT.r); g.beginPath(); g.ellipse(h.x, GROUND + 2, PIT.r - r, 16 * (1 - r / PIT.r), 0, 0, TAU); g.stroke(); }
    } else if (h.type === 'swave') {
      g.fillStyle = 'rgba(235,200,140,.95)'; g.beginPath(); g.moveTo(h.x - 28, GROUND); g.quadraticCurveTo(h.x - 6, GROUND - 70, h.x + h.dir * 20, GROUND - 46); g.quadraticCurveTo(h.x + h.dir * 10, GROUND - 20, h.x + 28, GROUND); g.fill();
    } else if (h.type === 'ball') {
      if (h.boom === undefined) {
        const k = clamp(h.t / h.fly, 0, 1);
        g.fillStyle = `rgba(40,25,15,${.2 + .35 * k})`; g.beginPath(); g.ellipse(h.tx, GROUND - 2, 60 * (.6 + .4 * k), 9, 0, 0, TAU); g.fill();
        g.fillStyle = '#c99a5e'; g.beginPath(); g.arc(h.x, h.y, 26, 0, TAU); g.fill(); g.fillStyle = '#e8c58c'; g.beginPath(); g.arc(h.x - 7, h.y - 8, 9, 0, TAU); g.fill();
      } else {
        const a = clamp((h.boom + .3) / .45, 0, 1);
        g.fillStyle = `rgba(235,200,140,${.85 * a})`; g.beginPath(); g.moveTo(h.tx - 60, GROUND); g.quadraticCurveTo(h.tx - 40, GROUND - 120 * a, h.tx, GROUND - 120 * a); g.quadraticCurveTo(h.tx + 40, GROUND - 120 * a, h.tx + 60, GROUND); g.fill();
      }
    } else if (h.type === 'ripple') {                          // 地下的沙浪：一道鼓起來的沙
      const still = Math.abs(h.tx - h.x) <= 4, k = still ? 1 - h.wait / .55 : 0;
      g.fillStyle = 'rgba(215,175,110,.95)'; g.beginPath(); g.ellipse(h.x, GROUND, 40 + 14 * k, 10 + 12 * k, 0, PI, TAU); g.fill();
      if (still) { g.strokeStyle = `rgba(90,60,40,${.4 + .5 * k})`; g.lineWidth = 2; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(h.x + i * 12, GROUND - 4); g.lineTo(h.x + i * 16, GROUND - 14 - 10 * k); g.stroke(); } }
    } else if (h.type === 'tail') {                            // 尾刺：從沙裡刺出來的骨刺
      const a = clamp(h.life / .5, 0, 1), up = Math.min(1, (.5 - h.life) / .06);
      g.fillStyle = `rgba(150,110,70,${a})`; g.beginPath(); g.moveTo(h.x - 30, GROUND); g.lineTo(h.x - 12, GROUND - 200 * up); g.lineTo(h.x, GROUND - 320 * up); g.lineTo(h.x + 12, GROUND - 200 * up); g.lineTo(h.x + 30, GROUND); g.fill();
      g.fillStyle = `rgba(${VIO},${a})`; g.beginPath(); g.moveTo(h.x - 8, GROUND - 230 * up); g.lineTo(h.x, GROUND - 320 * up); g.lineTo(h.x + 8, GROUND - 230 * up); g.fill();
    }
  }
}

function paintBG(c) {                                         // 黃昏的沙漠：橘紫天空、遠方沙丘、半埋的石柱
  let gr = c.createLinearGradient(0, 0, 0, GROUND);
  gr.addColorStop(0, '#2c1a3a'); gr.addColorStop(.5, '#8a4a3a'); gr.addColorStop(1, '#e09a5a');
  c.fillStyle = gr; c.fillRect(0, 0, VW, VH);
  const sg = c.createRadialGradient(1050, 520, 20, 1050, 520, 260); sg.addColorStop(0, 'rgba(255,220,150,.9)'); sg.addColorStop(1, 'rgba(255,170,90,0)');
  c.fillStyle = sg; c.fillRect(700, 260, 700, 480);
  c.fillStyle = 'rgba(150,90,60,.8)'; c.beginPath(); c.moveTo(0, GROUND); c.lineTo(0, 600); c.quadraticCurveTo(300, 520, 620, 610); c.quadraticCurveTo(900, 540, 1200, 600); c.quadraticCurveTo(1350, 570, 1440, 590); c.lineTo(1440, GROUND); c.fill();
  c.fillStyle = 'rgba(110,64,44,.85)'; c.beginPath(); c.moveTo(0, GROUND); c.lineTo(0, 670); c.quadraticCurveTo(420, 620, 800, 680); c.quadraticCurveTo(1150, 640, 1440, 675); c.lineTo(1440, GROUND); c.fill();
  c.fillStyle = 'rgba(80,46,34,.9)';                                    // 半埋的石柱
  for (const [x, h, t] of [[220, 150, .1], [300, 90, -.2], [1260, 170, .15]]) { c.save(); c.translate(x, GROUND); c.rotate(t); c.fillRect(-18, -h, 36, h); c.fillRect(-26, -h - 10, 52, 12); c.restore(); }
  gr = c.createLinearGradient(0, GROUND, 0, VH); gr.addColorStop(0, '#c88c54'); gr.addColorStop(1, '#6a4028');
  c.fillStyle = gr; c.fillRect(0, GROUND, VW, VH - GROUND);
  c.fillStyle = 'rgba(255,230,170,.4)'; c.fillRect(0, GROUND, VW, 3);
}
function drawBack() {                                          // 風沙：地上往女王那邊流的沙紋
  const b = boss; if (!b) return;
  g.strokeStyle = 'rgba(255,225,170,.28)'; g.lineWidth = 2; g.beginPath();
  for (let i = 0; i < 22; i++) {
    const base = (i * 131.7) % VW, dir = base < b.cx ? 1 : -1, x = (base + dir * ((timer * 55) % 140)), y = GROUND + 8 + (i % 4) * 9;
    if (Math.abs(x - b.cx) < 150) continue;
    g.moveTo(x, y); g.lineTo(x + dir * 26, y);
  }
  g.stroke();
}

function onDamage(b) {
  if (b.hp <= b.maxHp / 2 && b.phase === 1) {
    b.phase = 2; b.trail = []; b.e = Math.max(b.e, .5);
    setBoss('roar', 1.6); hazards = hazards.filter(h => h.type === 'pit'); SFX.roar();
  }
}
function create() {
  const b = { cx: 1100, x: 1045, y: GROUND - H, w: 110, h: H, face: -1, hp: 360, maxHp: 360, phase: 1,
    st: 'intro', t: 1.2, flash: 0, last: '', e: 0, lean: 0, mouth: 0, trail: [], moves: 0 };
  return b;
}

BOSSES['sand-queen'] = {
  deflect: dfl({ tele: ['tele_slam', 'tele_vortex'], atk: ['slam_go', 'vortex_bite'], rest: b => { b.lean = 0; setBoss('idle', .5); } }),
  name: '沙蟲女王', name2: '沙蟲女王・吞沙',
  create, update, updateHazards, draw, drawHazards, hzBox, onDamage,
  paintBG, drawBack, noSnow: true, band: ['#c88c54', '#6a4028'],
  immune: b => b.e < .45 || b.st === 'breach_go' || b.st === 'tunnel',
  status: b => b.st === 'vortex_go' ? `沙漩！往嘴裡吸（${Math.max(0, b.t).toFixed(1)}s）` : `流沙：往牠那邊流 ${FLOW[b.phase === 2 ? 1 : 0]}／秒`,
  debug: { go: a => startAtk(a) },
  hint: b => b.phase === 2
    ? '提示：沙漩時一直往外跑、沙浪來了才跳（空中吸力減半），最後那一口咬的範圍是嘴巴左右 150；破沙躍站在弧的正中間底下'
    : '提示：沙地一直往牠那邊流，站著會被拖過去；牠鑽沙留下的流沙坑別踩進中間。地尾刺看沙浪停在哪就走開'
};
})();
