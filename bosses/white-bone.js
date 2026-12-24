// =====================================================================
// Boss：白骨夫人（white-bone）—— 第 19 關（極難）
// 穿白衣、長黑髮的女子，其實是一副白骨。
// 機制「骨堆重組」：血量掉到 2/3、1/3 時，牠「碎骨」—— 整個人散成一顆頭骨和六堆骨頭，骨堆飛到場上各處，
//   0.6 秒後沿著地面爬回頭骨那裡；4 秒後（或骨堆都回來了）重組。每堆爬回去的骨頭幫牠回 3% 血量。
//   骨堆是可以打的目標（打 3 下碎掉）—— 爬回去之前打碎越多，牠回的血越少。碎骨／重組時頭骨打不到。
//   重組後的那一段：衣服碎掉、露出白骨（招式更快）。
//   極難：第二階段每一下扣 2 點。
// 招式（前搖只用動作表現；每一招都從牠身上出來）：
//   白骨爪：雙手指骨變長 → 往你衝過去抓兩下（第二階段三下）；可以彈刀
//   骨刺：踩地 → 地面一排骨刺從牠腳下往兩邊冒出來（跳）；第二階段 0.45 秒後再一排
//   骨鞭：脊椎骨像鞭子一樣甩出去：手壓低＝貼地掃（跳）、手舉高＝頭上掃（別跳）；第二階段低高連甩
//   骷髏：袖子裡飛出三顆（第二階段五顆）頭骨，落在你和你兩邊 200 的地方咬下去（站到中間）
//   白骨合掌（第二階段）：背後長出兩隻巨大的骨手，插在你左右兩邊 320 的地上，沿著地面往你中間合起來（兩隻碰到的時候跳）
// =====================================================================
(() => {
const WINDUP = { claw: .55, spike: .55, whip: .58, skull: .6, clap: .7 };
const RECOVER = { claw: .55, spike: .42, whip: .45, skull: .42, clap: .55 };
const CHAIN = [.72, .85];
const PILES = 6, CRAWL = 150, REFORM = 4, HEAL = .03, PILE_HP = 3;
const BONE = '235,230,215', GHOST = '170,210,255', BLOOD = '200,40,60';
const PK = () => (boss.phase === 2 ? .8 : 1) * (boss.bare ? .92 : 1);
const P2 = () => boss.phase === 2;
const DMG = () => boss.phase === 2 ? 2 : 1;
const ATTACKS1 = ['claw', 'spike', 'whip', 'skull'];
const ATTACKS2 = ['claw', 'spike', 'whip', 'skull', 'clap', 'clap'];
const cx = () => boss.x + boss.w / 2;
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
  if (a === 'claw') b.left = P2() ? 3 : 2;
  if (a === 'whip') { b.seq = P2() ? (Math.random() < .5 ? ['lo', 'hi'] : ['hi', 'lo']) : [Math.random() < .5 ? 'lo' : 'hi']; b.sI = 0; }
  setBoss('tele_' + a, WINDUP[a] * PK());
}
function recover(a) { setBoss('recover', RECOVER[a] * PK()); }

function update(dt) {
  const b = boss, p = player;
  b.flash -= dt; b.t -= dt;
  b.arm += ((b.armT ?? 0) - b.arm) * Math.min(1, dt * 12); b.armT = 0;
  b.crouch += ((b.crouchT ?? 0) - b.crouch) * Math.min(1, dt * 12); b.crouchT = 0;
  b.claws += ((b.clawsT ?? 0) - b.claws) * Math.min(1, dt * 10); b.clawsT = 0;
  const toP = pcx() - cx(), faceP = () => { b.face = toP > 0 ? 1 : -1; };
  if (b.st.startsWith('tele') && !b.sub) { b.sub = 1; SFX.windup(b.tMax); }

  switch (b.st) {
    case 'intro': if (b.t <= 0) setBoss('idle', .4); break;
    case 'idle': faceP(); if (b.t <= 0) setBoss('walk', rand(.12, .3)); break;
    case 'walk':
      faceP(); b.x = clamp(b.x + b.face * (Math.abs(toP) > 220 ? 1 : 0) * (P2() ? 230 : 200) * dt, 20, VW - 20 - b.w);
      if (b.t <= 0) startAtk();
      break;

    // ---- 白骨爪 ----
    case 'tele_claw': faceP(); b.clawsT = 1; b.crouchT = .35; b.armT = .3; if (b.t <= 0) clawGo(); break;
    case 'claw_go': {
      b.clawsT = 1; b.armT = -.6; b.x = clamp(b.x + b.vx * dt, 20, VW - 20 - b.w);
      const box = { x: b.face > 0 ? cx() : cx() - 150, y: GROUND - 190, w: 150, h: 190 };
      if (b.t < b.tMax - .08 && hitBox(p, box)) hurtPlayer(DMG(), cx());
      if (b.t <= 0) { b.left--; if (b.left > 0) setBoss('claw_wind', .34 * PK()); else recover('claw'); }
      break;
    }
    case 'claw_wind': faceP(); b.clawsT = 1; b.crouchT = .35; b.armT = .4; if (b.t <= 0) clawGo(); break;

    // ---- 骨刺 ----
    case 'tele_spike': b.crouchT = -.1; b.legUp = 1; if (b.t <= 0) {
      b.legUp = 0; shake = 12; SFX.slam(); dust(cx(), GROUND, 16);
      for (const d of [-1, 1]) hazards.push({ type: 'spike', x: cx() + d * 40, dir: d, sp: P2() ? 640 : 580, trail: [] });
      if (P2()) for (const d of [-1, 1]) hazards.push({ type: 'spike', x: cx() + d * 40, dir: d, sp: 420, trail: [], delay: .45 });
      recover('spike');
    } break;

    // ---- 骨鞭 ----
    case 'tele_whip': { faceP(); const lo = b.seq[b.sI] === 'lo'; b.armT = lo ? -1.1 : 1.3; b.crouchT = lo ? .3 : 0; if (b.t <= 0) { b.lo = lo; setBoss('whip_go', .22); SFX.swing('n3'); shake = 6; } break; }
    case 'whip_go': {
      b.armT = b.lo ? -1.3 : 1.5;
      const x0 = b.face > 0 ? cx() - 30 : cx() - 490;
      b.sw = { x: x0, w: 520, lo: b.lo, k: 1 - b.t / b.tMax };
      const box = b.lo ? { x: x0, y: GROUND - 76, w: 520, h: 76 } : { x: x0, y: GROUND - 240, w: 520, h: 116 };
      if (hitBox(p, box)) hurtPlayer(DMG(), cx());
      if (b.t <= 0) { b.sw = null; b.sI++; if (b.sI < b.seq.length) setBoss('tele_whip', .4 * PK()); else recover('whip'); }
      break;
    }

    // ---- 骷髏 ----
    case 'tele_skull': faceP(); b.armT = 1.6; if (b.t <= 0) {
      const n = P2() ? 5 : 3, sx = cx() + b.face * 30, sy = b.y + 70;
      for (let i = 0; i < n; i++) { const tx = clamp(pcx() + (i - (n - 1) / 2) * 200, 40, VW - 40); hazards.push({ type: 'skull', x: sx, y: sy, fx: sx, fy: sy, tx, t: 0, fly: .8 + Math.abs(i - (n - 1) / 2) * .06 }); }
      SFX.blink(); recover('skull');
    } break;

    // ---- 白骨合掌 ----
    case 'tele_clap': b.armT = 2; b.handsT = 1; if (b.t <= 0) {
      const c = clamp(pcx(), 330, VW - 330);
      for (const s of [-1, 1]) hazards.push({ type: 'hand', x: c + s * 320, c, dir: -s, ph: 'drop', t: 0 });
      SFX.heavy(); setBoss('clap_go', 9);
    } break;
    case 'clap_go': b.armT = 2; if (!hazards.some(h => h.type === 'hand')) recover('clap'); break;

    // ---- 碎骨 → 重組 ----
    case 'shatter':
      if (b.t <= 0) setBoss('reform', REFORM);
      break;
    case 'reform': {
      const alive = hazards.filter(h => h.type === 'pile');
      if (b.t <= 0 || !alive.length) {
        for (const h of alive) { h.dead = true; heal(b); }
        b.bare = true; b.y = GROUND - b.h; setBoss('rise', .7); SFX.roar();
        for (let i = 0; i < 3; i++) ring(cx(), b.y + 80, GHOST, i * .12);
      }
      break;
    }
    case 'rise': if (b.t <= 0) setBoss('idle', .2); break;

    case 'recover': if (b.t <= 0) { if (Math.random() < CHAIN[P2() ? 1 : 0]) startAtk(); else setBoss('idle', P2() ? .12 : .25); } break;
    case 'roar':
      b.armT = 2; shake = Math.max(shake, 5);
      if (b.t < 1.3 && !b.sub2) { b.sub2 = 1; p.vx = (toP > 0 ? 1 : -1) * 520; p.vy = -300; p.ground = false; for (let i = 0; i < 3; i++) ring(cx(), b.y + 80, GHOST, i * .15); }
      if (b.t <= 0) { b.sub2 = 0; setBoss('idle', .2); }
      break;
    case 'dead': b.crouchT = .8; if (Math.random() < .5) parts.push({ x: cx() + rand(-40, 40), y: b.y + rand(0, b.h), vx: rand(-60, 60), vy: rand(-160, -40), life: .9, max: .9, c: BONE, r: rand(2, 4) }); break;
  }
  if (!['shatter', 'reform'].includes(b.st)) b.y = GROUND - b.h;
  b.handsT = b.st === 'tele_clap' || b.st === 'clap_go' ? 1 : 0;

  const body = { x: b.x + 10, y: b.y + 30, w: b.w - 20, h: b.h - 30 };
  if (overlap(p, body) && !['dead', 'intro', 'claw_go', 'shatter', 'reform'].includes(b.st) && p.dashT <= 0) {
    if (pcx() < cx()) p.x = Math.min(p.x, body.x - p.w); else p.x = Math.max(p.x, body.x + body.w);
    p.x = clamp(p.x, 8, VW - 8 - p.w);
  }
}
function clawGo() { const b = boss; b.face = pcx() > cx() ? 1 : -1; b.vx = b.face * 1100; setBoss('claw_go', .24); SFX.swing('n2'); }
function heal(b) { const h = Math.round(b.maxHp * HEAL); b.hp = Math.min(b.maxHp, b.hp + h); texts.push({ x: cx(), y: b.y - 10, t: .9, m: .9, s: '+' + h, col: '160,255,170' }); }
function shatterNow() {
  const b = boss; b.sw = null; b.vx = 0; b.breaks = (b.breaks || 0) + 1;
  setBoss('shatter', .6); shake = 14; SFX.shatter();
  hazards = hazards.filter(h => h.type === 'spike');
  texts.push({ x: cx(), y: b.y - 30, t: 1.3, m: 1.3, s: '碎骨！', col: '220,230,255', big: true });
  const c = cx();
  b.skullX = c;
  for (let i = 0; i < PILES; i++) {
    const side = i % 2 ? 1 : -1, d = 160 + Math.floor(i / 2) * 170, tx = clamp(c + side * d, 40, VW - 40);
    hazards.push({ type: 'pile', x: c - 22, fx: c, tx, y: GROUND - 34, w: 44, h: 34, hp: PILE_HP, t: 0, fly: .6, cx0: c });
  }
  for (let i = 0; i < 30; i++) parts.push({ x: c + rand(-40, 40), y: b.y + rand(20, b.h - 20), vx: rand(-300, 300), vy: rand(-420, -80), life: 1, max: 1, c: BONE, r: rand(2, 5), grav: 1 });
}

function hzBox(h) {
  if (h.type === 'spike') return h.delay > 0 ? null : { x: h.x - 22, y: GROUND - 64, w: 44, h: 64 };
  if (h.type === 'skull' && h.bite > 0) return { x: h.tx - 55, y: GROUND - 100, w: 110, h: 100 };
  if (h.type === 'hand' && h.ph === 'sweep') return { x: h.x - 40, y: GROUND - 80, w: 80, h: 80 };
  if (h.type === 'hand' && h.ph === 'slam') return { x: h.x - 60, y: GROUND - 140, w: 120, h: 140 };
  return null;
}
function updateHazards(dt) {
  const b = boss;
  for (const h of hazards) {
    if (h.dead) continue;
    if (h.type === 'spike') {
      if (h.delay > 0) { h.delay -= dt; continue; }
      h.x += h.dir * h.sp * dt;
      h.trail.push({ x: h.x, t: .2 }); for (const q of h.trail) q.t -= dt; h.trail = h.trail.filter(q => q.t > 0);
      if (h.x < -60 || h.x > VW + 60) h.dead = true;
    } else if (h.type === 'skull') {
      if (h.bite === undefined) {
        h.t += dt; const k = clamp(h.t / h.fly, 0, 1);
        h.x = h.fx + (h.tx - h.fx) * k; h.y = h.fy + (GROUND - 40 - h.fy) * k - 260 * 4 * k * (1 - k);
        if (k >= 1) { h.bite = .14; SFX.heavy(); shake = Math.max(shake, 6); dust(h.tx, GROUND, 10); }
      } else { h.bite -= dt; if (h.bite < -.3) h.dead = true; }
    } else if (h.type === 'hand') {
      h.t += dt;
      if (h.ph === 'drop' && h.t > .25) { h.ph = 'slam'; h.t = 0; shake = Math.max(shake, 12); SFX.slam(); dust(h.x, GROUND, 18); }
      else if (h.ph === 'slam' && h.t > .12) { h.ph = 'wait'; h.t = 0; }
      else if (h.ph === 'wait' && h.t > .45) { h.ph = 'sweep'; h.t = 0; SFX.dash(); }
      else if (h.ph === 'sweep') {
        h.x += h.dir * 600 * dt; if (Math.random() < .7) dust(h.x, GROUND, 1);
        if ((h.dir > 0 && h.x >= h.c) || (h.dir < 0 && h.x <= h.c)) { h.x = h.c; h.ph = 'done'; h.t = 0; shake = Math.max(shake, 8); SFX.heavy(); }
      } else if (h.ph === 'done' && h.t > .3) h.dead = true;
    } else if (h.type === 'pile') {                            // 骨堆：先飛出去，再爬回頭骨
      h.t += dt;
      const fx = h.t < h.fly ? h.fx + (h.tx - h.fx) * (h.t / h.fly) : null;
      if (fx !== null) { h.x = fx - h.w / 2; h.y = GROUND - h.h - 160 * 4 * (h.t / h.fly) * (1 - h.t / h.fly); }
      else {
        h.y = GROUND - h.h; const c = h.x + h.w / 2, d = b.skullX - c;
        if (Math.abs(d) < 26) { h.dead = true; heal(b); SFX.blink(); }
        else h.x += Math.sign(d) * CRAWL * dt;
      }
    }
    const box = hzBox(h);
    if (box && hitBox(player, box)) hurtPlayer(DMG(), h.x);
  }
  hazards = hazards.filter(h => !h.dead);
}
function targets() { return hazards.filter(h => h.type === 'pile' && !h.dead); }
function targetDown(h) {
  h.dead = true; SFX.shatter();
  for (let i = 0; i < 10; i++) parts.push({ x: h.x + rand(0, h.w), y: h.y + rand(0, h.h), vx: rand(-200, 200), vy: rand(-300, -80), life: .7, max: .7, c: BONE, r: rand(2, 4), grav: 1 });
}

// ---------------------------------------------------------------------
// 繪圖
// ---------------------------------------------------------------------
function drawBones(x, y, s) {                                  // 一小堆骨頭
  g.strokeStyle = `rgb(${BONE})`; g.lineCap = 'round'; g.lineWidth = 5 * s;
  for (const [a, l, ox] of [[.3, 26, -8], [-.5, 22, 6], [1.2, 18, 0], [-.1, 30, 2]]) { g.beginPath(); g.moveTo(x + ox * s - Math.cos(a) * l * s / 2, y - Math.sin(a) * l * s / 2); g.lineTo(x + ox * s + Math.cos(a) * l * s / 2, y + Math.sin(a) * l * s / 2); g.stroke(); }
  g.fillStyle = `rgb(${BONE})`; g.beginPath(); g.arc(x - 10 * s, y - 8 * s, 7 * s, 0, TAU); g.fill();
}
function drawSkull(x, y, r, a) {
  g.fillStyle = `rgba(${BONE},${a ?? 1})`; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.fillRect(x - r * .6, y + r * .5, r * 1.2, r * .6);
  g.fillStyle = '#1a1420'; g.beginPath(); g.arc(x - r * .38, y, r * .26, 0, TAU); g.arc(x + r * .38, y, r * .26, 0, TAU); g.fill();
  g.fillStyle = `rgba(${GHOST},.9)`; g.beginPath(); g.arc(x - r * .38, y, r * .1, 0, TAU); g.arc(x + r * .38, y, r * .1, 0, TAU); g.fill();
}
function draw() {
  const b = boss, wf = b.flash > 0 ? '#ffffff' : null;
  if (b.st === 'shatter' || b.st === 'reform') {                // 碎骨：只剩一顆浮著的頭骨
    const y = GROUND - 120 + Math.sin(timer * 3) * 6;
    glowDot(b.skullX, y, 70, [[0, GHOST, .35], [1, GHOST, 0]]);
    drawSkull(b.skullX, y, 22);
    if (b.st === 'reform') { const k = 1 - b.t / REFORM; g.strokeStyle = `rgba(${GHOST},.8)`; g.lineWidth = 3; g.beginPath(); g.arc(b.skullX, y, 34, -PI / 2, -PI / 2 + TAU * k); g.stroke(); }
    return;
  }
  if (b.st === 'dead' && b.t < 1.6) g.globalAlpha = Math.max(0, b.t / 1.6);
  if (b.sw) {
    const y = b.sw.lo ? GROUND - 38 : GROUND - 182, x0 = b.sw.x, x1 = b.sw.x + b.sw.w;
    g.strokeStyle = `rgba(${BONE},.95)`; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath();
    const n = 14; for (let i = 0; i <= n; i++) { const t = i / n, x = b.face > 0 ? x0 + 30 + t * (b.sw.w - 30) : x1 - 30 - t * (b.sw.w - 30), yy = y + Math.sin(t * 9 + timer * 30) * 10 * (1 - t); i ? g.lineTo(x, yy) : g.moveTo(cx(), b.y + 90); }
    g.stroke();
    g.fillStyle = `rgba(${BONE},.9)`; for (let i = 1; i <= n; i++) { const t = i / n, x = b.face > 0 ? x0 + 30 + t * (b.sw.w - 30) : x1 - 30 - t * (b.sw.w - 30); g.beginPath(); g.arc(x, y + Math.sin(t * 9 + timer * 30) * 10 * (1 - t), 6, 0, TAU); g.fill(); }
  }
  const tele = b.st.startsWith('tele'), k = tele ? clamp(1 - b.t / b.tMax, 0, 1) : 0, sy = 1 - b.crouch * .35, bare = b.bare;
  g.save(); g.translate(cx(), GROUND); g.scale(b.face, sy);
  // 背後的巨大骨手（合掌的前搖）
  if (b.handsT) for (const s of [-1, 1]) { g.strokeStyle = `rgba(${BONE},.85)`; g.lineWidth = 12; g.beginPath(); g.moveTo(s * 10, -150); g.quadraticCurveTo(s * 120, -280, s * 180, -200 - 30 * k); g.stroke(); drawBones(s * 186, -196 - 30 * k, 1.2); }
  // 白衣（裙擺）
  g.fillStyle = wf || (bare ? 'rgba(235,235,240,.55)' : '#f2f0ea'); g.beginPath(); g.moveTo(-26, -150); g.lineTo(-46, 0); g.lineTo(46, 0); g.lineTo(26, -150); g.closePath(); g.fill();
  if (bare) { g.strokeStyle = `rgb(${BONE})`; g.lineWidth = 5; g.beginPath(); for (let i = 0; i < 6; i++) { g.moveTo(-18, -140 + i * 12); g.quadraticCurveTo(0, -134 + i * 12, 18, -140 + i * 12); } g.moveTo(0, -150); g.lineTo(0, -70); g.stroke(); }
  g.fillStyle = wf || '#c8c2d8'; g.fillRect(-28, -110, 56, 8);
  // 手（白骨爪：指骨變長）
  g.save(); g.translate(18, -140); g.rotate(-b.arm * .9);
  g.strokeStyle = bare ? `rgb(${BONE})` : (wf || '#f2f0ea'); g.lineWidth = bare ? 5 : 10; g.beginPath(); g.moveTo(0, 0); g.lineTo(52, 0); g.stroke();
  g.strokeStyle = `rgb(${BONE})`; g.lineWidth = 3; for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(52, 0); g.lineTo(52 + 14 + 30 * b.claws, i * (6 + 8 * b.claws)); g.stroke(); }
  g.restore();
  // 頭：長黑髮＋蒼白的臉（重組後：半張臉露出頭骨）
  g.fillStyle = '#0e0c14'; g.beginPath(); g.moveTo(-22, -190); g.quadraticCurveTo(-34, -120, -26, -86); g.lineTo(-6, -120); g.closePath(); g.fill();
  g.fillStyle = wf || '#f4efe8'; g.beginPath(); g.ellipse(4, -178, 18, 21, 0, 0, TAU); g.fill();
  if (bare) { g.fillStyle = `rgb(${BONE})`; g.beginPath(); g.ellipse(10, -178, 12, 20, 0, -PI / 2, PI / 2); g.fill(); g.fillStyle = '#1a1420'; g.beginPath(); g.arc(12, -182, 4, 0, TAU); g.fill(); }
  g.fillStyle = '#0e0c14'; g.beginPath(); g.ellipse(-2, -194, 22, 12, -.2, PI, TAU); g.fill();
  g.fillStyle = `rgba(${BLOOD},${tele ? .6 + .4 * k : .7})`; g.fillRect(8, -168, 7, 2.5);
  g.fillStyle = `rgba(${GHOST},${tele ? .5 + .5 * k : .5})`; g.fillRect(6, -182, 6, 3);
  g.restore(); g.globalAlpha = 1;
}
function drawHazards() {
  const b = boss;
  for (const h of hazards) {
    if (h.type === 'spike') {
      if (h.delay > 0) continue;
      for (const q of h.trail) { const a = q.t / .2, hh = 64 * a; g.fillStyle = `rgba(${BONE},${a})`; g.beginPath(); g.moveTo(q.x - 9, GROUND); g.lineTo(q.x, GROUND - hh); g.lineTo(q.x + 9, GROUND); g.fill(); }
    } else if (h.type === 'skull') {
      if (h.bite === undefined) { const k = clamp(h.t / h.fly, 0, 1); g.fillStyle = `rgba(20,10,30,${.2 + .35 * k})`; g.beginPath(); g.ellipse(h.tx, GROUND - 2, 55 * (.6 + .4 * k), 8, 0, 0, TAU); g.fill(); glowDot(h.x, h.y, 34, [[0, GHOST, .4], [1, GHOST, 0]]); drawSkull(h.x, h.y, 18); }
      else { const a = clamp((h.bite + .3) / .44, 0, 1); drawSkull(h.tx, GROUND - 46, 40 * (.8 + .2 * a), a); g.fillStyle = `rgba(${BONE},${a})`; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(h.tx + i * 14 - 5, GROUND - 20); g.lineTo(h.tx + i * 14, GROUND); g.lineTo(h.tx + i * 14 + 5, GROUND - 20); g.fill(); } }
    } else if (h.type === 'hand') {
      const y = h.ph === 'drop' ? GROUND - 300 + 300 * (h.t / .25) : GROUND;
      g.strokeStyle = `rgba(${BONE},.9)`; g.lineWidth = 12; g.beginPath(); g.moveTo(cx(), b.y + 60); g.quadraticCurveTo((cx() + h.x) / 2, b.y - 120, h.x, y - 90); g.stroke();
      g.fillStyle = `rgb(${BONE})`; g.beginPath(); g.ellipse(h.x, y - 60, 34, 26, 0, 0, TAU); g.fill();
      g.strokeStyle = `rgb(${BONE})`; g.lineWidth = 7; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(h.x + i * 12, y - 40); g.lineTo(h.x + i * 14 + h.dir * 18, y - 4); g.stroke(); }
      if (h.ph === 'wait') { g.strokeStyle = `rgba(${GHOST},${.4 + .5 * h.t / .45})`; g.lineWidth = 2; g.beginPath(); g.moveTo(h.x, GROUND - 2); g.lineTo(h.c, GROUND - 2); g.stroke(); }
    } else if (h.type === 'pile') {
      const flash = h.hp < PILE_HP ? .5 : 0;
      drawBones(h.x + h.w / 2, h.y + h.h - 10, 1.1);
      if (flash) { g.strokeStyle = `rgba(${GHOST},.8)`; g.lineWidth = 2; g.strokeRect(h.x - 4, h.y - 4, h.w + 8, h.h + 8); }
      if (h.t >= h.fly) { g.strokeStyle = `rgba(${GHOST},.35)`; g.lineWidth = 1.5; g.setLineDash([4, 6]); g.beginPath(); g.moveTo(h.x + h.w / 2, GROUND - 12); g.lineTo(b.skullX, GROUND - 100); g.stroke(); g.setLineDash([]); }
    }
  }
}

function paintBG(c) {                                         // 白虎嶺：灰紫色的天、枯樹、亂石、遠方的骨塔
  let gr = c.createLinearGradient(0, 0, 0, GROUND);
  gr.addColorStop(0, '#120e1a'); gr.addColorStop(.6, '#2a2236'); gr.addColorStop(1, '#4a3e52');
  c.fillStyle = gr; c.fillRect(0, 0, VW, VH);
  c.fillStyle = 'rgba(220,220,240,.85)'; c.beginPath(); c.arc(320, 140, 40, 0, TAU); c.fill();
  c.fillStyle = 'rgba(18,14,24,.9)'; c.beginPath(); c.moveTo(0, GROUND); c.lineTo(0, 580); c.lineTo(240, 520); c.lineTo(500, 600); c.lineTo(760, 500); c.lineTo(1020, 590); c.lineTo(1260, 520); c.lineTo(1440, 570); c.lineTo(1440, GROUND); c.fill();
  c.strokeStyle = 'rgba(14,10,18,.95)'; c.lineWidth = 6; c.lineCap = 'round';          // 枯樹
  for (const x of [160, 1300]) { c.beginPath(); c.moveTo(x, GROUND); c.lineTo(x + 10, 520); c.moveTo(x + 8, 600); c.lineTo(x - 50, 540); c.moveTo(x + 10, 560); c.lineTo(x + 70, 500); c.stroke(); }
  c.fillStyle = 'rgba(200,195,180,.25)'; for (let i = 0; i < 14; i++) { const x = (i * 103.7) % VW; c.beginPath(); c.arc(x, GROUND - 4, 6, 0, TAU); c.fill(); }   // 地上的白骨
  gr = c.createLinearGradient(0, GROUND, 0, VH); gr.addColorStop(0, '#3a3040'); gr.addColorStop(1, '#100c14');
  c.fillStyle = gr; c.fillRect(0, GROUND, VW, VH - GROUND);
  c.fillStyle = 'rgba(200,190,230,.25)'; c.fillRect(0, GROUND, VW, 3);
}
function drawBack() {                                          // 飄著的鬼火
  for (let i = 0; i < 10; i++) { const x = (i * 157 + timer * 18 * (i % 2 ? 1 : -1)) % VW, y = 380 + (i * 61) % 260 + Math.sin(timer * 1.4 + i) * 16; glowDot((x + VW) % VW, y, 12, [[0, GHOST, .3], [1, GHOST, 0]]); }
}

function onDamage(b) {
  const r = b.hp / b.maxHp;
  if (r <= 2 / 3 && (b.breaks || 0) < 1 && !['shatter', 'reform'].includes(b.st)) { shatterNow(); return; }
  if (r <= .5 && b.phase === 1 && !['shatter', 'reform'].includes(b.st)) { b.phase = 2; b.sw = null; setBoss('roar', 1.6); hazards = hazards.filter(h => h.type === 'pile'); SFX.roar(); return; }
  if (r <= 1 / 3 && (b.breaks || 0) < 2 && !['shatter', 'reform'].includes(b.st)) shatterNow();
}
function create() {
  return { x: 1000, y: GROUND - 200, w: 70, h: 200, vx: 0, face: -1, hp: 400, maxHp: 400, phase: 1,
    st: 'intro', t: 1.2, flash: 0, last: '', arm: 0, crouch: 0, claws: 0, breaks: 0, bare: false };
}

BOSSES['white-bone'] = {
  deflect: dfl({ tele: ['tele_claw', 'claw_wind', 'tele_whip'], atk: ['claw_go', 'whip_go'], rest: b => { b.sw = null; b.vx = 0; setBoss('idle', .5); } }),
  name: '白骨夫人', name2: '白骨夫人・真身',
  create, update, updateHazards, draw, drawHazards, hzBox, onDamage, targets, targetDown,
  paintBG, drawBack, noSnow: true, band: ['#3a3040', '#100c14'],
  immune: b => b.st === 'shatter' || b.st === 'reform',
  status: b => b.st === 'reform' || b.st === 'shatter' ? `碎骨中：打碎爬回去的骨堆（剩 ${hazards.filter(h => h.type === 'pile').length} 堆，每堆回 3% 血）` : `碎骨 ${b.breaks} / 2`,
  debug: { go: a => startAtk(a) },
  hint: b => b.phase === 2
    ? '提示：白骨合掌的兩隻骨手合起來那一下跳；碎骨時骨堆會爬回頭骨，先打碎離頭骨近的'
    : '提示：血量掉到 2/3、1/3 時牠會碎骨，骨堆爬回去會幫牠回血，打 3 下就碎；骨鞭看手的高度：壓低跳、舉高別跳'
};
})();
