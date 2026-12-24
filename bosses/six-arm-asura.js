// =====================================================================
// Boss：六臂修羅（six-arm-asura）—— 第 24 關（極難）
// 三面六臂的修羅，六隻手各拿一樣兵器：劍、槍、斧、輪、杵、弓 —— 每隻手就是一招。
// 機制「斷臂」：哪隻手的招式被黃光彈刀，那隻手就會被打斷（最多斷四隻，留兩隻）——
//   斷掉的手那一招就不會再出；每斷一隻手，牠受到的傷害 +8%。不彈刀也打得贏，只是比較累。
//   極難：第二階段每一下扣 2 點，還會「六臂連擊」：三招連著出、前搖更短。
// 招式（前搖只用動作表現；每一招都從牠身上出來；全部都可以彈刀）：
//   劍：劍往後拉、身體壓低 → 衝過來一刀
//   槍：槍尖壓低對準你 → 貼地往前刺 420（跳過去）
//   斧：斧頭舉過頭 → 往前劈下，地上裂出一道往前跑的地裂（跳）
//   輪：輪子拿得低＝貼地飛出去（跳）、拿得高＝頭上飛出去（別跳），撞牆後飛回來（高度不變）
//   杵：杵舉高 → 砸地，雷環往兩邊跑（跳）；第二階段 0.45 秒後再一圈
//   弓：弓拉滿 → 箭射向場地另一邊：箭頭朝下＝貼地（跳）、朝前＝頭的高度（別跳）
// =====================================================================
(() => {
const WINDUP = { sword: .55, spear: .58, axe: .64, wheel: .56, vajra: .58, bow: .6 };
const RECOVER = { sword: .55, spear: .5, axe: .6, wheel: .4, vajra: .45, bow: .42 };
const CHAIN = [.74, .88];
const ARMS = ['sword', 'spear', 'axe', 'wheel', 'vajra', 'bow'], MAXBREAK = 4, PER = .08;
const RED = '230,60,50', GOLD = '255,200,90', BOLT = '170,200,255';
const PK = () => (boss.phase === 2 ? .8 : 1) * (boss.combo > 0 ? .75 : 1);
const P2 = () => boss.phase === 2;
const DMG = () => boss.phase === 2 ? 2 : 1;
const cx = () => boss.x + boss.w / 2;
const pcx = () => player.x + player.w / 2;
const broken = b => ARMS.filter(a => !b.arms[a]).length;

function pickAttack() {
  const b = boss, list = ARMS.filter(a => b.arms[a] && a !== b.last);
  const F = window.__forceAtk;
  if (F && (b.fI || 0) < F.length) { b.fI = (b.fI || 0) + 1; return b.last = F[b.fI - 1]; }
  return b.last = (list.length ? list : ARMS.filter(a => b.arms[a]))[Math.floor(Math.random() * Math.max(1, list.length))] || 'sword';
}
function startAtk(a) {
  const b = boss; a = a || pickAttack();
  b.atk = a; b.face = pcx() > cx() ? 1 : -1;
  b.hi = (a === 'wheel' || a === 'bow') ? Math.random() < .5 : false;
  setBoss('tele_' + a, WINDUP[a] * PK());
}
function recover(a) {
  const b = boss;
  if (b.combo > 0) { b.combo--; setBoss('combo_gap', .18); return; }
  setBoss('recover', RECOVER[a] * PK());
}

function update(dt) {
  const b = boss, p = player;
  b.flash -= dt; b.t -= dt;
  b.pose += ((b.poseT ?? 0) - b.pose) * Math.min(1, dt * 14); b.poseT = 0;
  b.crouch += ((b.crouchT ?? 0) - b.crouch) * Math.min(1, dt * 12); b.crouchT = 0;
  const toP = pcx() - cx(), faceP = () => { b.face = toP > 0 ? 1 : -1; };
  if (b.st.startsWith('tele') && !b.sub) { b.sub = 1; SFX.windup(b.tMax); }

  switch (b.st) {
    case 'intro': if (b.t <= 0) setBoss('idle', .4); break;
    case 'idle': faceP(); if (b.t <= 0) setBoss('walk', rand(.12, .28)); break;
    case 'walk':
      faceP(); b.x = clamp(b.x + b.face * (Math.abs(toP) > 230 ? 1 : 0) * (P2() ? 220 : 190) * dt, 20, VW - 20 - b.w);
      if (b.t <= 0) { if (P2() && Math.random() < .35 && ARMS.filter(a => b.arms[a]).length >= 3) b.combo = 2; startAtk(); }
      break;
    case 'combo_gap': if (b.t <= 0) startAtk(); break;

    // ---- 劍 ----
    case 'tele_sword': faceP(); b.poseT = 1; b.crouchT = .4; if (b.t <= 0) { b.vx = b.face * 1150; setBoss('sword_go', .26); SFX.swing('n2'); } break;
    case 'sword_go': {
      b.poseT = -1; b.x = clamp(b.x + b.vx * dt, 20, VW - 20 - b.w);
      if (hitBox(p, { x: b.face > 0 ? cx() : cx() - 150, y: GROUND - 190, w: 150, h: 190 })) hurtPlayer(DMG(), cx());
      if (b.t <= 0) recover('sword');
      break;
    }
    // ---- 槍 ----
    case 'tele_spear': faceP(); b.poseT = 1; b.crouchT = .3; if (b.t <= 0) { setBoss('spear_go', .22); SFX.swing('n3'); } break;
    case 'spear_go': {
      b.poseT = -1;
      if (hitBox(p, { x: b.face > 0 ? cx() : cx() - 420, y: GROUND - 66, w: 420, h: 66 })) hurtPlayer(DMG(), cx());
      if (b.t <= 0) recover('spear');
      break;
    }
    // ---- 斧 ----
    case 'tele_axe': faceP(); b.poseT = 1; b.crouchT = -.1; if (b.t <= 0) { setBoss('axe_go', .14); SFX.heavy(); } break;
    case 'axe_go': {
      b.poseT = -1; b.crouchT = .3;
      const ix = cx() + b.face * 140;
      if (hitBox(p, { x: ix - 80, y: GROUND - 240, w: 160, h: 240 })) hurtPlayer(DMG(), ix);
      if (!b.sub2) { b.sub2 = 1; shake = 14; dust(ix, GROUND, 18); hazards.push({ type: 'fissure', x: ix, dir: b.face, sp: P2() ? 640 : 580 }); }
      if (b.t <= 0) { b.sub2 = 0; recover('axe'); }
      break;
    }
    // ---- 輪 ----
    case 'tele_wheel': faceP(); b.poseT = b.hi ? 1 : -.5; if (b.t <= 0) { hazards.push({ type: 'wheel', x: cx() + b.face * 60, dir: b.face, sp: P2() ? 820 : 760, hi: b.hi, back: false, rot: 0 }); SFX.swing('n3'); setBoss('wheel_go', 9); } break;
    case 'wheel_go': b.poseT = .3; if (!hazards.some(h => h.type === 'wheel')) recover('wheel'); break;
    // ---- 杵 ----
    case 'tele_vajra': b.poseT = 1; b.crouchT = -.1; if (b.t <= 0) { b.poseT = -1; shake = 12; SFX.slam(); dust(cx(), GROUND, 16);
      for (const d of [-1, 1]) hazards.push({ type: 'ring', x: cx() + d * 50, dir: d, sp: 580 });
      if (P2()) for (const d of [-1, 1]) hazards.push({ type: 'ring', x: cx() + d * 50, dir: d, sp: 400, delay: .45 });
      setBoss('vajra_go', .3);
    } break;
    case 'vajra_go': b.poseT = -1; if (b.t <= 0) recover('vajra'); break;
    // ---- 弓 ----
    case 'tele_bow': faceP(); b.poseT = 1; if (b.t <= 0) { hazards.push({ type: 'arrow', x: cx() + b.face * 60, dir: b.face, sp: 1400, hi: b.hi }); SFX.dash(); setBoss('bow_go', .3); } break;
    case 'bow_go': b.poseT = -.4; if (b.t <= 0) recover('bow'); break;

    case 'recover': if (b.t <= 0) { if (Math.random() < CHAIN[P2() ? 1 : 0]) startAtk(); else setBoss('idle', P2() ? .12 : .25); } break;
    case 'roar':
      b.poseT = 1; shake = Math.max(shake, 5);
      if (b.t < 1.3 && !b.sub2) { b.sub2 = 1; p.vx = (toP > 0 ? 1 : -1) * 520; p.vy = -300; p.ground = false; for (let i = 0; i < 3; i++) ring(cx(), b.y + 80, RED, i * .15); }
      if (b.t <= 0) { b.sub2 = 0; setBoss('idle', .2); }
      break;
    case 'dead': b.crouchT = .8; if (Math.random() < .5) parts.push({ x: cx() + rand(-50, 50), y: b.y + rand(0, b.h), vx: rand(-60, 60), vy: rand(-160, -40), life: .9, max: .9, c: RED, r: rand(2, 4) }); break;
  }
  b.y = GROUND - b.h;
  const body = { x: b.x + 14, y: b.y + 30, w: b.w - 28, h: b.h - 30 };
  if (overlap(p, body) && !['dead', 'intro', 'sword_go'].includes(b.st) && p.dashT <= 0) {
    if (pcx() < cx()) p.x = Math.min(p.x, body.x - p.w); else p.x = Math.max(p.x, body.x + body.w);
    p.x = clamp(p.x, 8, VW - 8 - p.w);
  }
}
function breakArm(b) {
  const a = b.atk;
  if (!a || !b.arms[a] || broken(b) >= MAXBREAK) return;
  b.arms[a] = false; SFX.shatter(); shake = 14;
  texts.push({ x: cx(), y: b.y - 30, t: 1.3, m: 1.3, s: '斷臂！', col: '255,214,140', big: true });
  for (let i = 0; i < 16; i++) parts.push({ x: cx() + rand(-40, 40), y: b.y + rand(40, 120), vx: rand(-260, 260), vy: rand(-360, -80), life: .9, max: .9, c: RED, r: rand(2, 5), grav: 1 });
}

function hzBox(h) {
  if (h.type === 'fissure' || h.type === 'ring') return h.delay > 0 ? null : { x: h.x - 22, y: GROUND - 52, w: 44, h: 52 };
  if (h.type === 'wheel') return h.hi ? { x: h.x - 40, y: GROUND - 230, w: 80, h: 100 } : { x: h.x - 40, y: GROUND - 80, w: 80, h: 80 };
  if (h.type === 'arrow') return h.hi ? { x: h.x - 50, y: GROUND - 200, w: 100, h: 60 } : { x: h.x - 50, y: GROUND - 56, w: 100, h: 50 };
  return null;
}
function updateHazards(dt) {
  for (const h of hazards) {
    if (h.dead) continue;
    if (h.type === 'fissure' || h.type === 'ring') {
      if (h.delay > 0) { h.delay -= dt; continue; }
      h.x += h.dir * h.sp * dt;
      if (Math.random() < .6) parts.push({ x: h.x, y: GROUND - rand(0, 40), vx: -h.dir * rand(20, 80), vy: rand(-140, -40), life: .35, max: .35, c: h.type === 'ring' ? BOLT : GOLD, r: rand(2, 4) });
      if (h.x < -60 || h.x > VW + 60) h.dead = true;
    } else if (h.type === 'wheel') {
      h.x += h.dir * h.sp * dt; h.rot += dt * 20;
      if (!h.back && (h.x < 50 || h.x > VW - 50)) { h.back = true; h.dir = -h.dir; SFX.slam(); }
      if (h.back && Math.abs(h.x - cx()) < 40) h.dead = true;
      if (h.x < -100 || h.x > VW + 100) h.dead = true;
    } else if (h.type === 'arrow') { h.x += h.dir * h.sp * dt; if (h.x < -100 || h.x > VW + 100) h.dead = true; }
    const box = hzBox(h);
    if (box && hitBox(player, box)) hurtPlayer(DMG(), h.x);
  }
  hazards = hazards.filter(h => !h.dead);
}

// ---------------------------------------------------------------------
// 繪圖：紅色皮膚、三張臉、六隻手（斷掉的手只剩斷口）
// ---------------------------------------------------------------------
function weapon(a, len) {
  g.lineCap = 'round';
  if (a === 'sword') { g.strokeStyle = '#e8eef5'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 0); g.lineTo(len + 60, 0); g.stroke(); g.strokeStyle = '#c9a24a'; g.lineWidth = 7; g.beginPath(); g.moveTo(len - 4, -8); g.lineTo(len - 4, 8); g.stroke(); }
  else if (a === 'spear') { g.strokeStyle = '#6a4a2a'; g.lineWidth = 4; g.beginPath(); g.moveTo(-30, 0); g.lineTo(len + 90, 0); g.stroke(); g.fillStyle = '#e8eef5'; g.beginPath(); g.moveTo(len + 110, 0); g.lineTo(len + 88, -7); g.lineTo(len + 88, 7); g.fill(); }
  else if (a === 'axe') { g.strokeStyle = '#6a4a2a'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 0); g.lineTo(len + 50, 0); g.stroke(); g.fillStyle = '#cfd6e0'; g.beginPath(); g.moveTo(len + 36, -4); g.quadraticCurveTo(len + 70, -34, len + 56, -40); g.lineTo(len + 30, -6); g.fill(); }
  else if (a === 'wheel') { g.strokeStyle = '#ffd37a'; g.lineWidth = 4; g.beginPath(); g.arc(len + 20, 0, 18, 0, TAU); g.stroke(); for (let i = 0; i < 6; i++) { const t = i * PI / 3; g.beginPath(); g.moveTo(len + 20 + Math.cos(t) * 18, Math.sin(t) * 18); g.lineTo(len + 20 + Math.cos(t) * 26, Math.sin(t) * 26); g.stroke(); } }
  else if (a === 'vajra') { g.fillStyle = '#ffd37a'; g.fillRect(len, -5, 40, 10); g.beginPath(); g.ellipse(len, 0, 9, 14, 0, 0, TAU); g.ellipse(len + 40, 0, 9, 14, 0, 0, TAU); g.fill(); }
  else if (a === 'bow') { g.strokeStyle = '#8a5a2a'; g.lineWidth = 4; g.beginPath(); g.arc(len + 6, 0, 34, -1.2, 1.2); g.stroke(); g.strokeStyle = 'rgba(240,240,240,.8)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(len + 6 + Math.cos(-1.2) * 34, Math.sin(-1.2) * 34); g.lineTo(len + 6 + Math.cos(1.2) * 34, Math.sin(1.2) * 34); g.stroke(); }
}
function draw() {
  const b = boss, wf = b.flash > 0 ? '#ffffff' : null;
  if (b.st === 'dead' && b.t < 1.6) g.globalAlpha = Math.max(0, b.t / 1.6);
  const tele = b.st.startsWith('tele'), k = tele ? clamp(1 - b.t / b.tMax, 0, 1) : 0, sy = 1 - b.crouch * .35;
  g.save(); g.translate(cx(), GROUND); g.scale(b.face, sy);
  glowDot(0, -120, 150, [[0, RED, .15 + .2 * k], [1, RED, 0]]);
  g.fillStyle = wf || '#5a1410'; g.fillRect(-34, -80, 26, 80); g.fillRect(10, -80, 26, 80);
  g.fillStyle = wf || '#e8b030'; g.fillRect(-42, -96, 84, 22);
  g.fillStyle = wf || '#b8281c'; g.beginPath(); g.moveTo(-40, -80); g.lineTo(-48, -180); g.lineTo(48, -180); g.lineTo(40, -80); g.closePath(); g.fill();
  // 六隻手：上中下三對，進行中的那一招的手會動
  const slots = [['sword', -160, .5], ['spear', -150, 0], ['axe', -168, 1.2], ['wheel', -130, -.4], ['vajra', -176, 2], ['bow', -140, .2]];
  slots.forEach(([a, y, base], i) => {
    const front = i % 2 === 0, act = b.atk === a && (tele || b.st.startsWith(a)), ang = act ? (b.st.startsWith('tele') ? (a === 'wheel' || a === 'bow' ? (b.hi ? 1 : -.6) : 1.6) : -.4) : base * .5 + Math.sin(timer * 2 + i) * .08;
    g.save(); g.translate(front ? 36 : -36, y); g.scale(front ? 1 : -1, 1); g.rotate(-(front ? ang : -ang + PI * 0));
    if (b.arms[a]) { g.fillStyle = wf || '#a82418'; g.fillRect(0, -7, 54, 14); weapon(a, 54); }
    else { g.fillStyle = wf || '#a82418'; g.fillRect(0, -7, 16, 14); g.fillStyle = `rgb(${RED})`; g.beginPath(); g.arc(16, 0, 7, 0, TAU); g.fill(); }
    g.restore();
  });
  // 三張臉
  g.fillStyle = wf || '#c8301e'; g.beginPath(); g.ellipse(0, -204, 26, 28, 0, 0, TAU); g.fill();
  for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 26, -200, 14, 20, 0, 0, TAU); g.fill(); }
  g.fillStyle = `rgba(255,220,120,${.7 + .3 * k})`; g.fillRect(4, -210, 12, 4); g.fillRect(-12, -210, 9, 4); g.fillRect(28, -206, 6, 3); g.fillRect(-32, -206, 6, 3);
  g.fillStyle = wf || '#e8b030'; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 12 - 5, -228); g.lineTo(i * 12, -246 - (i ? 0 : 8)); g.lineTo(i * 12 + 5, -228); g.fill(); }
  g.restore(); g.globalAlpha = 1;
  if (b.st === 'tele_wheel' || b.st === 'tele_bow') {          // 輪、弓：兵器舉在等一下飛出去的高度（低＝跳、高＝別跳）
    const y = b.hi ? GROUND - (b.st === 'tele_bow' ? 170 : 180) : GROUND - (b.st === 'tele_bow' ? 30 : 40), x = cx() + b.face * 70;
    glowDot(x, y, 50, [[0, GOLD, .3 + .4 * k], [1, GOLD, 0]]);
    g.save(); g.translate(x, y); g.scale(b.face, 1); if (b.st === 'tele_wheel') g.rotate(timer * 10); weapon(b.st === 'tele_wheel' ? 'wheel' : 'bow', -20); g.restore();
  }
}
function drawHazards() {
  for (const h of hazards) {
    if (h.type === 'fissure' || h.type === 'ring') {
      if (h.delay > 0) continue;
      const c = h.type === 'ring' ? BOLT : GOLD;
      g.fillStyle = `rgba(${c},.95)`; g.beginPath(); g.moveTo(h.x - 24, GROUND); g.lineTo(h.x - 8, GROUND - 40); g.lineTo(h.x, GROUND - 54); g.lineTo(h.x + 9, GROUND - 34); g.lineTo(h.x + 24, GROUND); g.fill();
    } else if (h.type === 'wheel') {
      const y = h.hi ? GROUND - 180 : GROUND - 40;
      glowDot(h.x, y, 60, [[0, GOLD, .4], [1, GOLD, 0]]);
      g.save(); g.translate(h.x, y); g.rotate(h.rot); g.strokeStyle = '#ffd37a'; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 36, 0, TAU); g.stroke();
      for (let i = 0; i < 8; i++) { const t = i * PI / 4; g.beginPath(); g.moveTo(Math.cos(t) * 36, Math.sin(t) * 36); g.lineTo(Math.cos(t) * 50, Math.sin(t) * 50); g.stroke(); }
      g.restore();
    } else if (h.type === 'arrow') {
      const y = h.hi ? GROUND - 170 : GROUND - 30;
      g.strokeStyle = 'rgba(255,240,220,.95)'; g.lineWidth = 6; g.beginPath(); g.moveTo(h.x - h.dir * 90, y); g.lineTo(h.x + h.dir * 40, y); g.stroke();
      g.fillStyle = '#e8eef5'; g.beginPath(); g.moveTo(h.x + h.dir * 60, y); g.lineTo(h.x + h.dir * 36, y - 10); g.lineTo(h.x + h.dir * 36, y + 10); g.fill();
      g.strokeStyle = `rgba(${RED},.6)`; g.lineWidth = 2; g.beginPath(); g.moveTo(h.x - h.dir * 200, y); g.lineTo(h.x - h.dir * 90, y); g.stroke();
    }
  }
}

function paintBG(c) {                                         // 修羅道：血紅的天、燃燒的戰場、斷掉的兵器插在地上
  let gr = c.createLinearGradient(0, 0, 0, GROUND);
  gr.addColorStop(0, '#1a0606'); gr.addColorStop(.6, '#5a1010'); gr.addColorStop(1, '#a03018');
  c.fillStyle = gr; c.fillRect(0, 0, VW, VH);
  c.fillStyle = 'rgba(255,120,60,.15)'; c.beginPath(); c.arc(720, 380, 300, 0, TAU); c.fill();
  c.fillStyle = 'rgba(30,8,6,.9)'; c.beginPath(); c.moveTo(0, GROUND); c.lineTo(0, 600); for (let x = 0; x <= VW; x += 120) c.lineTo(x, 600 - (x % 240 ? 30 : 70)); c.lineTo(VW, GROUND); c.fill();
  c.strokeStyle = 'rgba(30,10,8,.95)'; c.lineWidth = 5;                  // 插在地上的兵器
  for (const [x, a] of [[160, .2], [330, -.3], [1150, .15], [1320, -.2]]) { c.beginPath(); c.moveTo(x, GROUND); c.lineTo(x + Math.sin(a) * 140, GROUND - Math.cos(a) * 140); c.stroke(); }
  gr = c.createLinearGradient(0, GROUND, 0, VH); gr.addColorStop(0, '#5a2014'); gr.addColorStop(1, '#1a0806');
  c.fillStyle = gr; c.fillRect(0, GROUND, VW, VH - GROUND);
  c.fillStyle = 'rgba(255,150,90,.3)'; c.fillRect(0, GROUND, VW, 3);
}

function onDamage(b) {
  if (b.hp <= b.maxHp / 2 && b.phase === 1) { b.phase = 2; b.combo = 0; setBoss('roar', 1.6); hazards = []; SFX.roar(); }
}
function create() {
  return { x: 1000, y: GROUND - 210, w: 110, h: 210, vx: 0, face: -1, hp: 560, maxHp: 560, phase: 1,
    st: 'intro', t: 1.2, flash: 0, last: '', pose: 0, crouch: 0, combo: 0, arms: Object.fromEntries(ARMS.map(a => [a, true])) };
}

BOSSES['six-arm-asura'] = {
  deflect: dfl({ tele: ARMS.map(a => 'tele_' + a), atk: ['sword_go', 'spear_go', 'axe_go', 'wheel_go', 'vajra_go', 'bow_go'],
    rest: b => { breakArm(b); b.combo = 0; b.vx = 0; setBoss('idle', .5); } }),
  name: '六臂修羅', name2: '六臂修羅・阿修羅道',
  create, update, updateHazards, draw, drawHazards, hzBox, onDamage,
  paintBG, noSnow: true, band: ['#5a2014', '#1a0806'],
  dmgMul: b => 1 + PER * broken(b),
  status: b => `斷臂 ${broken(b)} / ${MAXBREAK}（受到的傷害 +${Math.round(PER * broken(b) * 100)}%）`,
  debug: { go: a => startAtk(a) },
  hint: b => b.phase === 2
    ? '提示：六臂連擊三招連著出、前搖更短；每一招都可以彈刀，彈刀成功就打斷那隻手'
    : '提示：每隻手是一招，彈刀成功就打斷那隻手（那招不會再出、牠受到的傷害 +8%）；輪和箭看高度：低就跳、高就別跳'
};
})();
