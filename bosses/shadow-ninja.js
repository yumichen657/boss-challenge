// =====================================================================
// Boss：無面影忍（shadow-ninja）—— 第 17 關
// 機制「光與影」：夜裡的庭院，地上四座石燈籠，亮著的燈籠照出一圈光（半徑 170）。
//   影忍站在光裡＝現形，受到的傷害 ×1.4；站在暗處＝融進影子，受到的傷害 ×0.6。
//   「滅燈」會把牠衝過的燈籠吹熄；熄掉的燈籠打一下就重新點亮（燈籠是可以打的目標）。
//   暗處看不清楚，但牠的面具、刀光、影子裡的眼睛、手裏劍都會發光，招式一定看得到。
// 招式（前搖只用動作表現；每一招都從牠身上或影分身出來）：
//   影步斬：蹲下融進地面，變成一灘有兩隻眼睛的影子滑到你腳下，停住 0.5 秒（眼睛越來越亮）後往上斬出來（走開）；連兩次（第二階段三次）；可以彈刀
//   大手裏劍：手壓低拿＝先貼地飛出去（跳）、撞牆後從頭上飛回來（別跳）；手舉高拿＝反過來；第二階段丟兩次（一低一高）
//   滅燈：刀橫在身側、壓低身子 → 沿地面衝到場邊（跳過去），經過的燈籠全部熄掉；第二階段衝過去再衝回來
//   影分身（打不到）：從身上分出兩個（第二階段三個）影子跳到你兩邊，一個一個發亮後貼地橫衝過來（跳）
//   月影居合（第二階段）：收刀、刀鞘上一道月光越來越亮 → 一刀橫斬整個場地（貼地，跳）；可以彈刀
// =====================================================================
(() => {
const WINDUP = { step: .5, shuriken: .62, snuff: .66, clones: .7, iai: .95 };
const RECOVER = { step: .5, shuriken: .4, snuff: .55, clones: .45, iai: .7 };
const CHAIN = [.76, .82];
const LIGHT_R = 170, LX = [200, 560, 880, 1240];
const MOON = '200,220,255', EYE = '255,80,90', FIRE = '255,190,110';
const PK = () => boss.phase === 2 ? .82 : 1;
const P2 = () => boss.phase === 2;
const ATTACKS1 = ['step', 'shuriken', 'snuff', 'clones'];
const ATTACKS2 = ['step', 'shuriken', 'snuff', 'clones', 'iai', 'iai'];
const cx = () => boss.x + boss.w / 2;
const pcx = () => player.x + player.w / 2;
const lit = b => b.lamps.some(l => l.lit && Math.abs(l.c - (b.x + b.w / 2)) < LIGHT_R);
let dark = null, dg = null, holeSpr = null;
const DY = 440, Q = 4;                                        // Q：黑暗圖層的縮小倍率（放大時不做平滑，比較快）                                               // 黑暗從這個高度往下蓋                                   // 黑暗的圖層（四分之一大小）

function pickAttack() {
  const b = boss, list = (P2() ? ATTACKS2 : ATTACKS1).filter(a => a !== b.last && !(a === 'snuff' && !b.lamps.some(l => l.lit)));
  const F = window.__forceAtk;
  if (F && (b.fI || 0) < F.length) { b.fI = (b.fI || 0) + 1; return b.last = F[b.fI - 1]; }
  return b.last = list[Math.floor(Math.random() * list.length)];
}
function startAtk(a) {
  const b = boss; a = a || pickAttack();
  b.atk = a; b.face = pcx() > cx() ? 1 : -1;
  if (a === 'step') b.left = P2() ? 3 : 2;
  if (a === 'shuriken') { b.seq = P2() ? (Math.random() < .5 ? ['lo', 'hi'] : ['hi', 'lo']) : [Math.random() < .5 ? 'lo' : 'hi']; b.sI = 0; }
  if (a === 'snuff') b.left = P2() ? 2 : 1;
  setBoss('tele_' + a, WINDUP[a] * PK());
}
function recover(a) { setBoss('recover', RECOVER[a] * PK()); }

function update(dt) {
  const b = boss, p = player;
  b.flash -= dt; b.t -= dt;
  b.crouch += ((b.crouchT ?? 0) - b.crouch) * Math.min(1, dt * 12); b.crouchT = 0;
  b.arm += ((b.armT ?? 0) - b.arm) * Math.min(1, dt * 12); b.armT = 0;
  b.melt += ((b.meltT ?? 0) - b.melt) * Math.min(1, dt * 10); b.meltT = 0;
  for (const l of b.lamps) l.k += ((l.lit ? 1 : 0) - l.k) * Math.min(1, dt * 6);
  const toP = pcx() - cx(), faceP = () => { b.face = toP > 0 ? 1 : -1; };
  if (b.st.startsWith('tele') && !b.sub) { b.sub = 1; SFX.windup(b.tMax); }

  switch (b.st) {
    case 'intro': if (b.t <= 0) setBoss('idle', .4); break;
    case 'idle': faceP(); if (b.t <= 0) setBoss('walk', rand(.15, .3)); break;
    case 'walk':
      faceP(); b.x = clamp(b.x + b.face * (Math.abs(toP) > 220 ? 1 : 0) * (P2() ? 230 : 200) * dt, 20, VW - 20 - b.w);
      if (b.t <= 0) startAtk();
      break;

    // ---- 影步斬 ----
    case 'tele_step': faceP(); b.crouchT = .6; b.meltT = 1; if (b.t <= 0) stepOff(); break;
    case 'step_go': {
      b.meltT = 1; b.melt = 1;
      const d = b.tx - cx(); b.x += Math.sign(d) * Math.min(Math.abs(d), 950 * dt);
      if (Math.random() < .6) parts.push({ x: cx() + rand(-30, 30), y: GROUND - 3, vx: rand(-30, 30), vy: rand(-40, -10), life: .4, max: .4, c: '40,30,60', r: rand(3, 6) });
      if (Math.abs(d) < 2) setBoss('step_aim', .5 / 1.15);
      break;
    }
    case 'step_aim': b.meltT = 1; b.melt = 1; if (b.t <= 0) { setBoss('step_rise', .2); SFX.swing('n3'); shake = 8; dust(cx(), GROUND, 12); } break;
    case 'step_rise': {
      b.meltT = 0; b.melt = Math.min(b.melt, .3); b.armT = 2.2; b.crouchT = -.1;
      if (hitBox(p, { x: cx() - 70, y: GROUND - 230, w: 140, h: 230 })) hurtPlayer(1, cx());
      if (b.t <= 0) { b.left--; if (b.left > 0) setBoss('tele_step', .35); else recover('step'); }
      break;
    }

    // ---- 大手裏劍 ----
    case 'tele_shuriken': faceP(); b.armT = b.seq[b.sI] === 'lo' ? -1 : 1.6; b.crouchT = b.seq[b.sI] === 'lo' ? .3 : 0; b.hold = 1; if (b.t <= 0) {
      b.hold = 0;
      const lo = b.seq[b.sI] === 'lo';
      hazards.push({ type: 'star', x: cx() + b.face * 40, y: lo ? GROUND - 40 : GROUND - 175, dir: b.face, sp: P2() ? 880 : 820, lo, back: false, rot: 0 });
      SFX.swing('n3'); setBoss('star_go', 9);
    } break;
    case 'star_go':
      b.armT = .4;
      if (!hazards.some(h => h.type === 'star')) { b.sI++; if (b.sI < b.seq.length) setBoss('tele_shuriken', .42 * PK()); else recover('shuriken'); }
      break;

    // ---- 滅燈 ----
    case 'tele_snuff': faceP(); b.crouchT = .55; b.armT = -.3; if (b.t <= 0) snuffGo(); break;
    case 'snuff_go': {
      b.crouchT = .6; b.armT = -.3;
      b.x += b.vx * dt;
      const box = { x: b.x - 10, y: GROUND - 120, w: b.w + 20, h: 120 };
      if (hitBox(p, box)) hurtPlayer(1, cx());
      for (const l of b.lamps) if (l.lit && Math.abs(l.c - cx()) < 40) { l.lit = false; l.hp = 1; SFX.blink(); for (let i = 0; i < 10; i++) parts.push({ x: l.c, y: GROUND - 90, vx: rand(-80, 80), vy: rand(-140, -40), life: .7, max: .7, c: '120,120,130', r: rand(3, 6) }); }
      if (Math.random() < .8) parts.push({ x: cx() - Math.sign(b.vx) * 40, y: GROUND - rand(10, 90), vx: -b.vx * .15, vy: rand(-30, 30), life: .3, max: .3, c: '60,40,90', r: rand(3, 5) });
      if (b.x < 20 || b.x + b.w > VW - 20) {
        b.x = clamp(b.x, 20, VW - 20 - b.w); b.left--;
        if (b.left > 0) { b.face = -b.face; setBoss('snuff_turn', .4); } else recover('snuff');
      }
      break;
    }
    case 'snuff_turn': b.crouchT = .55; if (b.t <= 0) { b.vx = b.face * 1300; setBoss('snuff_go', 3); SFX.dash(); } break;

    // ---- 影分身 ----
    case 'tele_clones': b.armT = 1.2; if (b.t <= 0) {
      const n = P2() ? 3 : 2, s0 = Math.random() < .5 ? 1 : -1;
      for (let i = 0; i < n; i++) {
        const side = i % 2 ? -s0 : s0, tx = clamp(pcx() + side * (380 + i * 60), 40, VW - 40), dir = tx < pcx() ? 1 : -1;
        hazards.push({ type: 'clone', x: cx(), fx: cx(), tx, dir, t: 0, fly: .4, warn: .9 + i * .55, act: undefined });
      }
      SFX.blink(); recover('clones');
    } break;

    // ---- 月影居合 ----
    case 'tele_iai': faceP(); b.crouchT = .4; b.armT = -.8; if (b.t <= 0) { setBoss('iai_go', .2); SFX.heavy(); shake = 14; flash = Math.max(flash, .12); } break;
    case 'iai_go':
      b.armT = .2; b.crouchT = .3;
      if (hitBox(p, { x: 0, y: GROUND - 60, w: VW, h: 60 })) hurtPlayer(1, cx());
      if (b.t <= 0) recover('iai');
      break;

    case 'recover': if (b.t <= 0) { if (Math.random() < CHAIN[P2() ? 1 : 0]) startAtk(); else setBoss('idle', P2() ? .15 : .3); } break;
    case 'roar':
      b.armT = 2; shake = Math.max(shake, 5);
      if (b.t < 1.3 && !b.sub2) { b.sub2 = 1; p.vx = (toP > 0 ? 1 : -1) * 520; p.vy = -300; p.ground = false; for (let i = 0; i < 3; i++) ring(cx(), b.y + 80, EYE, i * .15); for (const l of b.lamps) l.lit = false, l.hp = 1; }
      if (b.t <= 0) { b.sub2 = 0; setBoss('idle', .2); }
      break;
    case 'dead': b.crouchT = .8; if (Math.random() < .5) parts.push({ x: cx() + rand(-40, 40), y: b.y + rand(0, b.h), vx: rand(-40, 40), vy: rand(-160, -40), life: .9, max: .9, c: '60,40,90', r: rand(3, 5) }); break;
  }
  b.y = GROUND - b.h;

  const body = { x: b.x + 10, y: b.y + 30, w: b.w - 20, h: b.h - 30 };
  if (b.melt < .5 && overlap(p, body) && !['dead', 'intro', 'snuff_go'].includes(b.st) && p.dashT <= 0) {
    if (pcx() < cx()) p.x = Math.min(p.x, body.x - p.w); else p.x = Math.max(p.x, body.x + body.w);
    p.x = clamp(p.x, 8, VW - 8 - p.w);
  }
}
function stepOff() { const b = boss; b.tx = clamp(pcx() - b.w / 2, 20, VW - 20 - b.w) + b.w / 2; setBoss('step_go', 2); SFX.blink(); }
function snuffGo() { const b = boss; b.vx = b.face * 1300; setBoss('snuff_go', 3); SFX.dash(); }

function hzBox(h) {
  if (h.type === 'star') return { x: h.x - 40, y: h.y - 40, w: 80, h: 80 };
  if (h.type === 'clone' && h.act === 'go') return { x: h.x - 30, y: GROUND - 90, w: 60, h: 90 };
  return null;
}
function updateHazards(dt) {
  const b = boss;
  for (const h of hazards) {
    if (h.dead) continue;
    if (h.type === 'star') {
      h.x += h.dir * h.sp * dt; h.rot += dt * 22;
      if (!h.back && (h.x < 50 || h.x > VW - 50)) { h.back = true; h.dir = -h.dir; h.lo = !h.lo; h.y = h.lo ? GROUND - 40 : GROUND - 175; SFX.slam(); shake = Math.max(shake, 4); }
      if (h.back && Math.abs(h.x - cx()) < 40) h.dead = true;
      if (h.x < -100 || h.x > VW + 100) h.dead = true;
    } else if (h.type === 'clone') {
      h.t += dt;
      if (h.act === undefined) {
        const k = clamp(h.t / h.fly, 0, 1); h.x = h.fx + (h.tx - h.fx) * EASE.out(k); h.y = GROUND - 200 * 4 * k * (1 - k);
        if (h.t >= h.warn) { h.act = 'go'; h.vx = h.dir * 1150; SFX.dash(); }
      } else {
        h.x += h.vx * dt;
        if (Math.random() < .7) parts.push({ x: h.x - h.dir * 30, y: GROUND - rand(10, 80), vx: -h.vx * .1, vy: 0, life: .3, max: .3, c: '70,50,110', r: rand(3, 5) });
        if (h.x < -60 || h.x > VW + 60) h.dead = true;
      }
    }
    const box = hzBox(h);
    if (box && hitBox(player, box)) hurtPlayer(1, h.x);
  }
  hazards = hazards.filter(h => !h.dead);
}
// 熄掉的燈籠：打一下就點亮
function targets() { const b = boss; return b && b.lamps ? b.lamps.filter(l => !l.lit) : []; }
function targetDown(l) { l.lit = true; l.hp = 1; SFX.ready && SFX.ready(); for (let i = 0; i < 12; i++) parts.push({ x: l.c + rand(-10, 10), y: GROUND - 90, vx: rand(-100, 100), vy: rand(-200, -60), life: .6, max: .6, c: FIRE, r: rand(2, 3.5) }); }

// ---------------------------------------------------------------------
// 繪圖：黑色忍者裝、白色沒有五官的面具、背上一把直刀
// ---------------------------------------------------------------------
function drawNinja(x, alpha, face, crouch, arm, wf, shadow) {
  g.save(); g.translate(x, GROUND); g.scale(face, 1 - crouch * .35); g.globalAlpha *= alpha;
  const body = shadow ? 'rgba(30,20,50,.9)' : wf || '#16141c';
  g.fillStyle = body; g.fillRect(-26, -70, 20, 70); g.fillRect(6, -70, 20, 70);
  g.beginPath(); g.moveTo(-28, -66); g.lineTo(-32, -150); g.lineTo(32, -150); g.lineTo(28, -66); g.closePath(); g.fill();
  g.fillStyle = shadow ? 'rgba(120,60,180,.8)' : '#5b2a86'; g.fillRect(-30, -96, 60, 8);           // 腰帶
  g.fillStyle = body; g.beginPath(); g.ellipse(0, -170, 20, 22, 0, 0, TAU); g.fill();
  g.fillStyle = shadow ? 'rgba(220,200,255,.6)' : wf || '#ecebf0'; g.beginPath(); g.ellipse(6, -170, 15, 18, 0, 0, TAU); g.fill();   // 白面具（沒有五官）
  g.strokeStyle = shadow ? 'rgba(120,60,180,.8)' : '#5b2a86'; g.lineWidth = 4; g.beginPath(); g.moveTo(-18, -178); g.quadraticCurveTo(-40, -172 + Math.sin(timer * 8) * 4, -52, -160); g.stroke();   // 頭巾的帶子
  g.save(); g.translate(24, -140); g.rotate(-arm * .9);
  g.fillStyle = body; g.fillRect(-6, -6, 46, 12);
  g.strokeStyle = shadow ? 'rgba(230,220,255,.9)' : '#dfe6f0'; g.lineWidth = 4; g.beginPath(); g.moveTo(40, 0); g.lineTo(118, 0); g.stroke();
  g.restore();
  g.restore();
}
function draw() {
  const b = boss, wf = b.flash > 0 ? '#ffffff' : null;
  if (b.st === 'dead' && b.t < 1.6) g.globalAlpha = Math.max(0, b.t / 1.6);
  if (b.melt > .05) {                                         // 地上的影子
    g.fillStyle = `rgba(20,10,35,${.85 * b.melt})`; g.beginPath(); g.ellipse(cx(), GROUND - 2, 60, 12, 0, 0, TAU); g.fill();
  }
  if (b.melt < .95) drawNinja(cx(), 1 - b.melt, b.face, b.crouch, b.arm, wf, false);
  if (b.hold) { g.save(); g.translate(cx() + b.face * 30, b.y + (b.arm > 0 ? 30 : 140)); g.rotate(timer * 8); drawStar(36, false); g.restore(); }
  g.globalAlpha = 1;
}
function drawStar(r, glow) {
  g.fillStyle = glow ? `rgba(${MOON},.9)` : '#9aa3b4';
  g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * PI / 4, rr = i % 2 ? r * .35 : r; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fill();
  g.fillStyle = '#1a1a22'; g.beginPath(); g.arc(0, 0, r * .16, 0, TAU); g.fill();
}
function drawLamp(l) {
  const x = l.c, y = GROUND;
  g.fillStyle = '#4a4a54'; g.fillRect(x - 8, y - 70, 16, 70); g.fillRect(x - 24, y - 12, 48, 12);
  g.fillRect(x - 20, y - 104, 40, 34); g.beginPath(); g.moveTo(x - 30, y - 104); g.lineTo(x, y - 128); g.lineTo(x + 30, y - 104); g.fill();
  g.fillStyle = l.k > .5 ? `rgba(${FIRE},${.6 + .4 * l.k})` : '#1c1c22'; g.fillRect(x - 11, y - 98, 22, 20);
  if (!l.lit) { g.strokeStyle = `rgba(${FIRE},${.35 + .25 * Math.sin(timer * 4)})`; g.lineWidth = 2; g.strokeRect(x - 22, y - 106, 44, 38); }   // 熄了：提示可以打
}
function drawHazards() {
  const b = boss;
  for (const l of b.lamps) drawLamp(l);
  for (const h of hazards) {
    if (h.type === 'star') { g.save(); g.translate(h.x, h.y); g.rotate(h.rot); drawStar(40, false); g.restore(); }
    else if (h.type === 'clone') drawNinja(h.x, .85, h.act === 'go' ? Math.sign(h.vx) : (pcx() > h.x ? 1 : -1), h.act === 'go' ? .5 : .3, -.3, null, true);
  }
}
// 黑暗：四分之一大小的圖層，挖掉燈籠的光圈和主角身邊一圈；再把會發光的東西（面具、眼睛、刀光、手裏劍、影分身）畫在黑暗上面
function drawFront() {
  const b = boss; if (!b) return;
  if (!dark) { dark = document.createElement('canvas'); dark.width = VW / Q; dark.height = (VH - DY) / Q; dg = dark.getContext('2d'); }   // 只蓋地面附近（天空本來就是暗的背景）：省一半的畫面
  dg.globalCompositeOperation = 'source-over'; dg.clearRect(0, 0, dark.width, dark.height);
  dg.fillStyle = P2() ? 'rgba(4,4,12,.8)' : 'rgba(4,4,12,.72)'; dg.fillRect(0, 0, dark.width, dark.height);
  dg.globalCompositeOperation = 'destination-out';
  if (!holeSpr) {                                               // 光圈的遮罩畫一次存起來（每格只貼圖，不重新做漸層）
    holeSpr = document.createElement('canvas'); holeSpr.width = holeSpr.height = 64; const hg = holeSpr.getContext('2d');
    const gr = hg.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(.75, 'rgba(0,0,0,.85)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    hg.fillStyle = gr; hg.fillRect(0, 0, 64, 64);
  }
  const hole = (x, y, r, a) => { dg.globalAlpha = a; dg.drawImage(holeSpr, (x - r) / Q, (y - DY - r) / Q, 2 * r / Q, 2 * r / Q); dg.globalAlpha = 1; };
  for (const l of b.lamps) if (l.k > .02) hole(l.c, GROUND - 70, LIGHT_R + 60, l.k);
  hole(pcx(), player.y + player.h / 2, 150, .85);
  const sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false; g.drawImage(dark, 0, DY, VW, VH - DY); g.imageSmoothingEnabled = sm;
  const fade = g.createLinearGradient(0, DY - 60, 0, DY); fade.addColorStop(0, 'rgba(4,4,12,0)'); fade.addColorStop(1, `rgba(4,4,12,${P2() ? .8 : .72})`); g.fillStyle = fade; g.fillRect(0, DY - 60, VW, 60);
  // 發光的部分
  g.save(); g.globalCompositeOperation = 'lighter';
  for (const l of b.lamps) if (l.k > .02) {                    // 燈籠的光圈：地上一圈暖光＋邊界（影忍走進這圈就算在光裡）
    glowDot(l.c, GROUND - 50, LIGHT_R * .8, [[0, FIRE, .18 * l.k], [1, FIRE, 0]]);
    g.strokeStyle = `rgba(${FIRE},${.35 * l.k})`; g.lineWidth = 2; g.beginPath(); g.ellipse(l.c, GROUND + 2, LIGHT_R, 10, 0, 0, TAU); g.stroke();
  }
  const tele = b.st.startsWith('tele') || b.st === 'step_aim', k = tele ? clamp(1 - b.t / b.tMax, 0, 1) : 0;
  if (b.melt < .9 && b.st !== 'dead') {
    const mx = cx() + b.face * 6, my = b.y + b.h - (170 * (1 - b.crouch * .35));
    glowDot(mx, my, 26, [[0, MOON, .5 * (1 - b.melt)], [1, MOON, 0]]);
    g.fillStyle = `rgba(${MOON},${.55 * (1 - b.melt)})`; g.beginPath(); g.ellipse(mx, my, 13, 16, 0, 0, TAU); g.fill();
    if (tele) { const bx = cx() + b.face * 60, by = b.y + b.h - 140 * (1 - b.crouch * .35); glowDot(bx, by, 40 + 30 * k, [[0, MOON, .4 + .5 * k], [1, MOON, 0]]); }
  }
  if (b.melt > .5 && b.st !== 'dead') {                       // 影子裡的兩隻紅眼
    const a = b.st === 'step_aim' ? .5 + .5 * k : .5;
    g.fillStyle = `rgba(${EYE},${a})`; g.fillRect(cx() - 14, GROUND - 10, 9, 4); g.fillRect(cx() + 5, GROUND - 10, 9, 4);
    if (b.st === 'step_aim') glowDot(cx(), GROUND - 8, 50 + 40 * k, [[0, EYE, .35 * k], [1, EYE, 0]]);
  }
  if (b.st === 'tele_iai') { g.strokeStyle = `rgba(${MOON},${.3 + .7 * k})`; g.lineWidth = 2 + 4 * k; g.beginPath(); g.moveTo(cx() - 40, b.y + b.h - 120); g.lineTo(cx() + 40, b.y + b.h - 120); g.stroke(); }
  if (b.st === 'iai_go') { g.fillStyle = `rgba(${MOON},${.7 * b.t / .2})`; g.fillRect(0, GROUND - 60, VW, 60); }
  for (const h of hazards) {
    if (h.type === 'star') { g.save(); g.translate(h.x, h.y); g.rotate(h.rot); g.globalAlpha = .55; drawStar(40, true); g.restore(); glowDot(h.x, h.y, 60, [[0, MOON, .3], [1, MOON, 0]]); }
    else if (h.type === 'clone') {
      const warnK = h.act === undefined ? clamp((h.t - h.fly) / Math.max(.01, h.warn - h.fly), 0, 1) : 1;
      glowDot(h.x, GROUND - 90, 50 + 30 * warnK, [[0, '170,120,255', .25 + .35 * warnK], [1, '170,120,255', 0]]);
      g.fillStyle = `rgba(${EYE},${.4 + .6 * warnK})`; g.fillRect(h.x - 8, GROUND - 176, 16, 4);
    }
  }
  if (b.sw) {}
  g.restore();
}

function paintBG(c) {                                         // 夜裡的庭院：深藍夜空、滿月、竹林剪影、白牆
  let gr = c.createLinearGradient(0, 0, 0, GROUND);
  gr.addColorStop(0, '#05070f'); gr.addColorStop(.7, '#101a2c'); gr.addColorStop(1, '#1a2234');
  c.fillStyle = gr; c.fillRect(0, 0, VW, VH);
  c.fillStyle = 'rgba(235,240,255,.95)'; c.beginPath(); c.arc(VW * .8, 110, 54, 0, TAU); c.fill();
  c.fillStyle = 'rgba(20,26,38,.95)'; c.fillRect(0, 560, VW, 180);                         // 白牆（暗）
  c.fillStyle = 'rgba(40,44,56,.95)'; c.fillRect(0, 540, VW, 22);
  c.fillStyle = 'rgba(8,12,18,.95)';                                     // 竹林
  for (let i = 0; i < 30; i++) { const x = (i * 53.7) % VW; c.fillRect(x, 120 + (i % 5) * 40, 8, 420); }
  gr = c.createLinearGradient(0, GROUND, 0, VH); gr.addColorStop(0, '#2a2e3a'); gr.addColorStop(1, '#0c0e14');
  c.fillStyle = gr; c.fillRect(0, GROUND, VW, VH - GROUND);
  c.fillStyle = 'rgba(160,170,200,.25)'; c.fillRect(0, GROUND, VW, 3);
}
function drawBack() {                                          // 飄落的竹葉
  g.fillStyle = 'rgba(120,150,130,.35)';
  for (let i = 0; i < 14; i++) { const x = (i * 113 + Math.sin(timer + i) * 30 + timer * 20) % VW, y = (i * 71 + timer * 40) % GROUND; g.save(); g.translate(x, y); g.rotate(timer + i); g.fillRect(-6, -1.5, 12, 3); g.restore(); }
}

function onDamage(b) {
  if (b.hp <= b.maxHp / 2 && b.phase === 1) { b.phase = 2; b.melt = 0; b.hold = 0; setBoss('roar', 1.6); hazards = []; SFX.roar(); }
}
function create() {
  return { x: 1000, y: GROUND - 200, w: 70, h: 200, face: -1, hp: 380, maxHp: 380, phase: 1,
    st: 'intro', t: 1.2, flash: 0, last: '', crouch: 0, arm: 0, melt: 0,
    lamps: LX.map(c => ({ c, x: c - 25, y: GROUND - 130, w: 50, h: 130, lit: true, k: 1, hp: 1 })) };
}

BOSSES['shadow-ninja'] = {
  deflect: dfl({ tele: ['step_aim', 'tele_iai'], atk: ['step_rise', 'iai_go'], rest: b => { b.melt = 0; setBoss('idle', .5); } }),
  name: '無面影忍', name2: '無面影忍・月影',
  create, update, updateHazards, draw, drawHazards, drawFront, hzBox, onDamage, targets, targetDown,
  paintBG, drawBack, noSnow: true, band: ['#2a2e3a', '#0c0e14'],
  immune: b => b.melt > .6,
  dmgMul: b => lit(b) ? 1.4 : .6,
  status: b => `燈籠 ${b.lamps.filter(l => l.lit).length} / 4 亮著｜${lit(b) ? '牠在光裡：傷害 ×1.4' : '牠在暗處：傷害 ×0.6'}`,
  debug: { go: a => startAtk(a) },
  hint: b => b.phase === 2
    ? '提示：燈全熄了就打燈籠把它點亮，把影忍引到光裡打；月影居合看刀鞘上的月光，亮到最亮時跳'
    : '提示：影忍站在燈籠的光裡傷害 ×1.4、在暗處 ×0.6；熄掉的燈籠打一下就重新點亮。手裏劍看手的高度：壓低先跳、舉高先別跳'
};
})();
