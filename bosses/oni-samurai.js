// =====================================================================
// Boss：鬼武者・鎧（oni-samurai）—— 第 13 關
// 機制「破甲」：身上的黑漆鎧甲擋傷害 —— 有甲的時候牠只吃一半傷害，打掉的部分算在鎧甲上（頭上的鎧甲條）。
//   黃光彈刀成功再削掉 20 鎧甲。鎧甲打光 → 「破甲」跪下 3 秒，接著 12 秒沒有甲（傷害 ×1.3、身上冒紅光），之後怒吼重新穿上。
// 招式（前搖只用動作表現）：
//   薙刀橫掃：刀刃壓低貼地＝低掃（跳）；刀刃舉到肩上＝高掃（站著別跳）；可以彈刀
//   大上段：薙刀高舉過頭 → 往前劈下，劈中的地方裂開一道往前跑的地裂（跳）；可以彈刀
//   低身突刺：整個人壓低、刀尖朝前 → 貼地衝過來（跳過去）；可以彈刀
//   鬼火輪：從背後抓出燃燒的車輪丟出去，滾到牆再滾回來（跳兩次）
//   踏地：抬腳重踏，地面震波往兩邊跑（跳）；第二階段多一圈慢的
//   第二階段：三段斬（低→高→低，每段之間看刀的位置）、鬼影斬（三個影子武者從牠身上飛出去，站定舉刀，一個一個劈下）
// =====================================================================
(() => {
const WINDUP = { sweepLo: .62, sweepHi: .62, cleave: .72, lunge: .64, wheel: .6, stomp: .56, combo: .6, ghost: .7 };
const RECOVER = { sweepLo: .55, sweepHi: .55, cleave: .7, lunge: .75, wheel: .5, stomp: .45, combo: .7, ghost: .5 };
const CHAIN = [.6, .72];
const ARMOR = [44, 56], BARE = 12, DOWN = 3;
const RED = '255,80,60', EMBER = '255,150,60', SHADOW = '120,60,160';
const PK = () => boss.phase === 2 ? .8 : 1;
const P2 = () => boss.phase === 2;
const ATTACKS1 = ['sweepLo', 'sweepHi', 'cleave', 'lunge', 'wheel', 'stomp'];
const ATTACKS2 = ['sweepLo', 'sweepHi', 'cleave', 'lunge', 'wheel', 'stomp', 'combo', 'combo', 'ghost', 'ghost'];
const cx = () => boss.x + boss.w / 2, cy = () => boss.y + boss.h * .45;
const pcx = () => player.x + player.w / 2;
const armored = b => b.armor > 0 && !b.bareT;

function pickAttack() {
  const b = boss, list = (P2() ? ATTACKS2 : ATTACKS1).filter(a => a !== b.last);
  const F = window.__forceAtk;
  if (F && (b.fI || 0) < F.length) { b.fI = (b.fI || 0) + 1; return b.last = F[b.fI - 1]; }
  return b.last = list[Math.floor(Math.random() * list.length)];
}
function startAtk(a) {
  const b = boss; a = a || pickAttack();
  b.atk = a; b.face = pcx() > cx() ? 1 : -1;
  if (a === 'combo') { b.cSeq = ['lo', 'hi', 'lo']; b.cI = 0; }
  setBoss('tele_' + a, WINDUP[a] * PK());
}
function recover(a) { setBoss('recover', RECOVER[a] * PK()); }

function update(dt) {
  const b = boss, p = player;
  b.flash -= dt; b.t -= dt;
  b.pole += ((b.poleT ?? 0) - b.pole) * Math.min(1, dt * 12); b.poleT = 0;   // 薙刀角度：0 前平、1 舉高、-1 壓低、2 高舉過頭
  b.crouch += ((b.crouchT ?? 0) - b.crouch) * Math.min(1, dt * 12); b.crouchT = 0;
  if (b.bareT > 0 && b.st !== 'down_armor') { b.bareT -= dt; if (b.bareT <= 0 && !['dead', 'roar'].includes(b.st)) { b.bareT = 0; b.sw = null; setBoss('rearm', 1.2); } }
  const toP = pcx() - cx(), faceP = () => { b.face = toP > 0 ? 1 : -1; };
  if (b.st.startsWith('tele') && !b.sub) { b.sub = 1; SFX.windup(b.tMax); }

  switch (b.st) {
    case 'intro': if (b.t <= 0) setBoss('idle', .4); break;
    case 'idle': faceP(); if (b.t <= 0) setBoss('walk', rand(.15, .35)); break;
    case 'walk':
      faceP(); b.x = clamp(b.x + b.face * (Math.abs(toP) > 200 ? 1 : 0) * (P2() ? 170 : 140) * dt, 20, VW - 20 - b.w);
      if (b.t <= 0) startAtk();
      break;

    // ---- 薙刀橫掃（低：刀刃貼地／高：刀刃在肩上） ----
    case 'tele_sweepLo': case 'tele_sweepHi': case 'combo_wind': {
      const hi = b.st === 'tele_sweepHi' || (b.st === 'combo_wind' && b.cSeq[b.cI] === 'hi');
      b.poleT = hi ? 1 : -1; b.crouchT = hi ? 0 : .35;
      if (b.st !== 'combo_wind') faceP();
      if (b.t <= 0) { b.hi = hi; setBoss('sweep', .2); SFX.swing('n3'); shake = 5; }
      break;
    }
    case 'sweep': {
      b.poleT = b.hi ? 1.2 : -1.2; b.crouchT = b.hi ? 0 : .35;
      const x0 = b.face > 0 ? cx() - 40 : cx() - 440;
      b.sw = { x: x0, w: 480, hi: b.hi, k: 1 - b.t / b.tMax };
      const box = b.hi ? { x: x0, y: GROUND - 232, w: 480, h: 112 } : { x: x0, y: GROUND - 82, w: 480, h: 82 };
      if (hitBox(p, box)) hurtPlayer(1, cx());
      if (b.t <= 0) {
        b.sw = null;
        if (b.atk === 'combo' && b.cI < b.cSeq.length - 1) { b.cI++; setBoss('combo_wind', .42 * PK()); }
        else recover(b.atk === 'combo' ? 'combo' : b.hi ? 'sweepHi' : 'sweepLo');
      }
      break;
    }
    case 'tele_combo': b.poleT = b.cSeq[0] === 'hi' ? 1 : -1; b.crouchT = .35; faceP(); if (b.t <= 0) { b.hi = b.cSeq[0] === 'hi'; setBoss('sweep', .2); SFX.swing('n3'); } break;

    // ---- 大上段：高舉過頭往前劈，地裂往前跑 ----
    case 'tele_cleave': faceP(); b.poleT = 2.2; b.crouchT = -.1; if (b.t <= 0) { setBoss('cleave', .14); SFX.heavy(); } break;
    case 'cleave': {
      b.poleT = -.3; b.crouchT = .3;
      const ix = cx() + b.face * 150, box = { x: ix - 80, y: GROUND - 260, w: 160, h: 260 };
      if (hitBox(p, box)) hurtPlayer(1, ix);
      if (!b.sub2) { b.sub2 = 1; shake = 14; dust(ix, GROUND, 20); hazards.push({ type: 'fissure', x: ix, dir: b.face, sp: P2() ? 640 : 580, h: 48 }); for (let i = 0; i < 2; i++) ring(ix, GROUND - 10, EMBER, i * .1); }
      if (b.t <= 0) { b.sub2 = 0; recover('cleave'); }
      break;
    }

    // ---- 低身突刺：壓低身子貼地衝 ----
    case 'tele_lunge': faceP(); b.poleT = 0; b.crouchT = .55; if (b.t <= 0) { setBoss('lunge_go', .75); b.vx = b.face * (P2() ? 1250 : 1150); SFX.dash(); } break;
    case 'lunge_go': {
      b.poleT = 0; b.crouchT = .6;
      b.x += b.vx * dt;
      const box = { x: b.face > 0 ? b.x : b.x - 110, y: GROUND - 96, w: b.w + 110, h: 96 };
      if (hitBox(p, box)) hurtPlayer(1, cx());
      if (Math.random() < .8) dust(b.x + (b.face > 0 ? 0 : b.w), GROUND, 1);
      if (b.x < 20 || b.x + b.w > VW - 20 || b.t <= 0) { b.x = clamp(b.x, 20, VW - 20 - b.w); b.vx = 0; recover('lunge'); }
      break;
    }

    // ---- 鬼火輪：丟出去，滾到牆再滾回來 ----
    case 'tele_wheel': faceP(); b.poleT = .4; b.wheelHold = 1; if (b.t <= 0) {
      b.wheelHold = 0;
      hazards.push({ type: 'wheel', x: cx() + b.face * 70, dir: b.face, sp: P2() ? 760 : 680, r: 54, back: false, rot: 0 });
      SFX.swing('n3'); recover('wheel');
    } break;

    // ---- 踏地：震波往兩邊跑 ----
    case 'tele_stomp': b.crouchT = -.2; b.legUp = 1; if (b.t <= 0) {
      b.legUp = 0; shake = 12; SFX.slam(); dust(cx(), GROUND, 18);
      for (const d of [-1, 1]) hazards.push({ type: 'quake', x: cx() + d * 50, dir: d, sp: 540, h: 40 });
      if (P2()) for (const d of [-1, 1]) hazards.push({ type: 'quake', x: cx() + d * 50, dir: d, sp: 340, h: 34, delay: .5 });
      recover('stomp');
    } break;

    // ---- 鬼影斬（第二階段）：三個影子武者一個一個劈下 ----
    case 'tele_ghost': b.poleT = 2; if (b.t <= 0) {
      const xs = [pcx()], o = Math.random() < .5 ? 1 : -1;
      xs.push(clamp(pcx() + o * 280, 80, VW - 80), clamp(pcx() - o * 280, 80, VW - 80));
      xs.forEach((x, i) => hazards.push({ type: 'ghost', x: cx(), y: b.y + 40, fx: cx(), fy: b.y + 40, tx: x, t: 0, fly: .35, warn: .75 + i * .38, face: x > cx() ? -1 : 1 }));
      SFX.blink(); recover('ghost');
    } break;

    case 'recover': if (b.t <= 0) { if (Math.random() < CHAIN[P2() ? 1 : 0]) startAtk(); else setBoss('idle', P2() ? .15 : .3); } break;
    case 'down_armor':                                         // 破甲：跪下
      b.crouchT = .8; b.poleT = -1.4;
      if (b.t <= 0) setBoss('idle', .2);
      break;
    case 'rearm':                                              // 重新穿上鎧甲：怒吼
      b.poleT = 1.5; shake = Math.max(shake, 3);
      if (!b.sub2) { b.sub2 = 1; SFX.roar(); for (let i = 0; i < 3; i++) ring(cx(), cy(), EMBER, i * .12); }
      if (b.t <= 0) { b.sub2 = 0; b.armor = b.armorMax; setBoss('idle', .2); }
      break;
    case 'roar':
      b.poleT = 1.5; shake = Math.max(shake, 5);
      if (b.t < 1.3 && !b.sub2) { b.sub2 = 1; p.vx = (toP > 0 ? 1 : -1) * 520; p.vy = -300; p.ground = false; for (let i = 0; i < 3; i++) ring(cx(), cy(), RED, i * .15); }
      if (b.t <= 0) { b.sub2 = 0; b.armorMax = ARMOR[1]; b.armor = b.armorMax; b.bareT = 0; setBoss('idle', .2); }
      break;
    case 'dead': b.crouchT = .8; if (Math.random() < .5) parts.push({ x: cx() + rand(-60, 60), y: b.y + rand(0, b.h), vx: rand(-60, 60), vy: rand(-160, -40), life: .9, max: .9, c: EMBER, r: rand(2, 4) }); break;
  }
  b.y = GROUND - b.h;

  // 碰到身體只會被推開（突刺時另外算傷害）
  const body = { x: b.x + 16, y: b.y + 30, w: b.w - 32, h: b.h - 30 };
  if (overlap(p, body) && !['dead', 'intro', 'lunge_go'].includes(b.st) && p.dashT <= 0 && p.y + p.h > b.y + 50) {
    if (pcx() < cx()) p.x = Math.min(p.x, body.x - p.w); else p.x = Math.max(p.x, body.x + body.w);
    p.x = clamp(p.x, 8, VW - 8 - p.w);
  }
}

function breakArmor() {
  const b = boss; b.armor = 0; b.bareT = BARE; b.sw = null; b.vx = 0;
  setBoss('down_armor', DOWN); shake = 14; SFX.shatter(); SFX.slam();
  texts.push({ x: cx(), y: b.y - 30, t: 1.4, m: 1.4, s: '破甲！', col: '255,214,140', big: true });
  for (let i = 0; i < 26; i++) parts.push({ x: cx() + rand(-50, 50), y: b.y + rand(20, b.h - 40), vx: rand(-260, 260), vy: rand(-380, -80), life: 1, max: 1, c: '60,60,70', r: rand(3, 7), grav: 1 });
}

function hzBox(h) {
  if (h.type === 'fissure' || h.type === 'quake') return h.delay > 0 ? null : { x: h.x - 20, y: GROUND - h.h, w: 40, h: h.h };
  if (h.type === 'wheel') return { x: h.x - h.r * .8, y: GROUND - h.r * 1.8, w: h.r * 1.6, h: h.r * 1.8 };
  if (h.type === 'ghost' && h.act > 0) return { x: h.tx - 58, y: GROUND - 270, w: 116, h: 270 };
  return null;
}
function updateHazards(dt) {
  for (const h of hazards) {
    if (h.dead) continue;
    if (h.type === 'fissure' || h.type === 'quake') {
      if (h.delay > 0) { h.delay -= dt; continue; }
      h.x += h.dir * h.sp * dt;
      if (Math.random() < .7) parts.push({ x: h.x, y: GROUND - rand(0, h.h), vx: -h.dir * rand(20, 80), vy: rand(-140, -40), life: .4, max: .4, c: h.type === 'fissure' ? EMBER : '200,170,140', r: rand(2, 4) });
      if (h.x < -40 || h.x > VW + 40) h.dead = true;
    } else if (h.type === 'wheel') {
      h.x += h.dir * h.sp * dt; h.rot += h.dir * h.sp * dt / h.r;
      if (!h.back && (h.x < h.r + 10 || h.x > VW - h.r - 10)) { h.back = true; h.dir = -h.dir; shake = Math.max(shake, 5); SFX.slam(); }
      if (h.back && Math.abs(h.x - cx()) < 40) h.dead = true;
      if (h.back && (h.x < -80 || h.x > VW + 80)) h.dead = true;
      if (Math.random() < .9) parts.push({ x: h.x + rand(-h.r, h.r), y: GROUND - h.r + rand(-h.r, h.r), vx: rand(-40, 40), vy: rand(-160, -60), life: .4, max: .4, c: EMBER, r: rand(2, 4) });
    } else if (h.type === 'ghost') {
      h.t += dt;
      if (h.t < h.fly) { const e = EASE.out(h.t / h.fly); h.x = h.fx + (h.tx - h.fx) * e; h.y = h.fy + (GROUND - 200 - h.fy) * e; }
      else { h.x = h.tx; h.y = GROUND - 200; }
      if (h.t >= h.warn && h.act === undefined) { h.act = .18; shake = Math.max(shake, 8); SFX.heavy(); dust(h.tx, GROUND, 10); }
      if (h.act !== undefined) { h.act -= dt; if (h.act < -.25) h.dead = true; }
    }
    const box = hzBox(h);
    if (box && hitBox(player, box)) hurtPlayer(1, h.x);
  }
  hazards = hazards.filter(h => !h.dead);
}

// ---------------------------------------------------------------------
// 繪圖：紅皮膚、兩支角的鬼武者，黑漆鎧甲（破甲後鎧甲碎掉、身上冒紅光），拿長長的薙刀
// ---------------------------------------------------------------------
function drawNaginata(b, wf) {
  const a = -b.pole * .9;                                     // 0 前平、正值往上舉
  g.save(); g.translate(30, -128); g.rotate(a);
  g.strokeStyle = wf || '#4a2a1a'; g.lineWidth = 9; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-90, 0); g.lineTo(150, 0); g.stroke();
  g.strokeStyle = '#c9a24a'; g.lineWidth = 11; g.beginPath(); g.moveTo(140, 0); g.lineTo(152, 0); g.stroke();
  g.fillStyle = wf || '#e8eef5';                              // 彎刀刃
  g.beginPath(); g.moveTo(150, -5); g.quadraticCurveTo(205, -14, 240, -40); g.quadraticCurveTo(212, 2, 150, 6); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 2; g.beginPath(); g.moveTo(156, -4); g.quadraticCurveTo(205, -12, 236, -36); g.stroke();
  g.restore();
}
function draw() {
  const b = boss, P2b = P2(), arm = armored(b), wf = b.flash > 0 ? '#ffffff' : null;
  if (b.st === 'dead' && b.t < 1.6) g.globalAlpha = Math.max(0, b.t / 1.6);
  // 橫掃的刀光
  if (b.sw) {
    const y = b.sw.hi ? GROUND - 176 : GROUND - 40, x0 = b.sw.x, x1 = b.sw.x + b.sw.w;
    g.save(); g.globalCompositeOperation = 'lighter';
    const gr = g.createLinearGradient(b.face > 0 ? x0 : x1, 0, b.face > 0 ? x1 : x0, 0); gr.addColorStop(0, 'rgba(255,240,220,.05)'); gr.addColorStop(1, 'rgba(255,240,220,.85)');
    g.fillStyle = gr; g.beginPath(); g.ellipse((x0 + x1) / 2, y, (x1 - x0) / 2, b.sw.hi ? 50 : 40, 0, 0, TAU); g.fill();
    g.restore();
  }
  const tele = b.st.startsWith('tele') || b.st === 'combo_wind', k = tele ? clamp(1 - b.t / b.tMax, 0, 1) : 0;
  const cr = b.crouch, sy = 1 - cr * .38;
  g.save(); g.translate(cx(), b.y + b.h); g.scale(b.face, sy);
  if (tele) g.rotate(-.05 * k);
  // 破甲後：身上一圈紅光
  if (!arm) glowDot(0, -110, 130, [[0, RED, .35], [1, RED, 0]]);
  // 腿
  g.fillStyle = wf || '#7a1e1a'; g.fillRect(-36, -70, 26, 70); g.fillRect(12, -70, 26, 70);
  const legL = b.legUp ? -30 : 0;
  if (b.legUp) { g.fillStyle = wf || '#7a1e1a'; g.fillRect(12, -100, 26, 50); }
  g.fillStyle = wf || '#1d1a22'; g.fillRect(-40, -78, 34, 14); g.fillRect(8, -78 + legL, 34, 14);   // 脛甲
  // 身體（紅皮膚）
  g.fillStyle = wf || '#a52a22'; g.beginPath(); g.moveTo(-44, -70); g.lineTo(-50, -170); g.lineTo(50, -170); g.lineTo(44, -70); g.closePath(); g.fill();
  if (arm) {                                                  // 黑漆胸甲、草摺（腰甲）
    g.fillStyle = wf || '#1d1a22'; g.beginPath(); g.moveTo(-46, -84); g.lineTo(-50, -166); g.lineTo(50, -166); g.lineTo(46, -84); g.closePath(); g.fill();
    g.strokeStyle = '#c9a24a'; g.lineWidth = 2; for (let y = -150; y < -90; y += 14) { g.beginPath(); g.moveTo(-44, y); g.lineTo(44, y); g.stroke(); }
    g.fillStyle = wf || '#2a2430'; for (let i = 0; i < 4; i++) g.fillRect(-48 + i * 24, -86, 22, 34);
    g.fillStyle = '#c9a24a'; for (let i = 0; i < 4; i++) g.fillRect(-48 + i * 24, -60, 22, 3);
  } else {                                                    // 破甲：裂開的紅光紋路
    g.strokeStyle = `rgba(${EMBER},.9)`; g.lineWidth = 3;
    g.beginPath(); g.moveTo(-20, -160); g.lineTo(-6, -130); g.lineTo(-18, -100); g.moveTo(18, -150); g.lineTo(6, -118); g.lineTo(20, -88); g.stroke();
  }
  // 肩甲
  if (arm) { g.fillStyle = wf || '#1d1a22'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 34, -172); g.lineTo(s * 72, -160); g.lineTo(s * 66, -124); g.lineTo(s * 36, -134); g.closePath(); g.fill(); } }
  // 後面的手
  g.fillStyle = wf || '#a52a22'; g.save(); g.translate(-40, -160); g.rotate(.4 - b.pole * .3); g.fillRect(-10, 0, 20, 62); g.restore();
  // 頭：鬼面、兩支角、頭盔前立（金色月牙）
  g.fillStyle = wf || '#b8322a'; g.beginPath(); g.ellipse(0, -192, 24, 26, 0, 0, TAU); g.fill();
  g.fillStyle = wf || '#f0e6d0'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 12, -210); g.lineTo(s * 26, -246); g.lineTo(s * 20, -206); g.closePath(); g.fill(); }
  if (arm) {
    g.fillStyle = wf || '#1d1a22'; g.beginPath(); g.moveTo(-30, -196); g.quadraticCurveTo(0, -232, 30, -196); g.lineTo(34, -184); g.lineTo(-34, -184); g.closePath(); g.fill();
    g.strokeStyle = '#e8c45a'; g.lineWidth = 5; g.beginPath(); g.arc(0, -232, 24, PI * 1.15, PI * 1.85); g.stroke();
  }
  const eye = tele ? .6 + .4 * k : .6;
  g.fillStyle = `rgba(255,220,120,${eye})`; g.fillRect(4, -196, 14, 4); g.fillRect(-14, -196, 10, 4);
  g.fillStyle = '#f0e6d0'; g.beginPath(); g.moveTo(2, -176); g.lineTo(6, -168); g.lineTo(10, -176); g.fill(); g.beginPath(); g.moveTo(-10, -176); g.lineTo(-6, -168); g.lineTo(-2, -176); g.fill();   // 獠牙
  // 薙刀＋前面的手
  drawNaginata(b, wf);
  g.fillStyle = wf || '#a52a22'; g.save(); g.translate(36, -160); g.rotate(-.2 - b.pole * .5); g.fillRect(-10, 0, 20, 40); g.restore();
  if (b.wheelHold) { g.save(); g.translate(-60, -150); g.rotate(timer * 6); drawWheelShape(46); g.restore(); }
  g.restore(); g.globalAlpha = 1;
  if (b.st === 'down_armor') for (let i = 0; i < 3; i++) { const a = timer * 5 + i * 2.1; g.fillStyle = '#ffe48a'; g.beginPath(); g.arc(cx() + Math.cos(a) * 30, b.y + 40 + Math.sin(a) * 8, 4, 0, TAU); g.fill(); }
}
function drawWheelShape(r) {                                  // 鬼火輪：燃燒的木車輪
  g.strokeStyle = '#3a2416'; g.lineWidth = 9; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke();
  g.lineWidth = 5; for (let i = 0; i < 6; i++) { const a = i * PI / 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); g.stroke(); }
  g.fillStyle = '#c9a24a'; g.beginPath(); g.arc(0, 0, 9, 0, TAU); g.fill();
  g.strokeStyle = `rgba(${EMBER},.8)`; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, r + 6, 0, TAU); g.stroke();
}
function drawHazards() {
  for (const h of hazards) {
    if (h.type === 'fissure' || h.type === 'quake') {
      if (h.delay > 0) continue;
      const fire = h.type === 'fissure';
      const gr = g.createLinearGradient(0, GROUND - h.h, 0, GROUND);
      gr.addColorStop(0, fire ? 'rgba(255,220,140,.95)' : 'rgba(230,210,180,.95)'); gr.addColorStop(1, fire ? 'rgba(255,90,40,.75)' : 'rgba(140,110,90,.7)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(h.x - 24, GROUND); g.lineTo(h.x - 10, GROUND - h.h * .7); g.lineTo(h.x - 2, GROUND - h.h); g.lineTo(h.x + 8, GROUND - h.h * .6); g.lineTo(h.x + 24, GROUND); g.fill();
    } else if (h.type === 'wheel') {
      glowDot(h.x, GROUND - h.r, h.r * 1.6, [[0, EMBER, .45], [1, EMBER, 0]]);
      g.save(); g.translate(h.x, GROUND - h.r); g.rotate(h.rot); drawWheelShape(h.r); g.restore();
    } else if (h.type === 'ghost') {                          // 影子武者：紫黑色、舉刀 → 劈下
      const raise = h.act === undefined, k = clamp((h.t - h.fly) / Math.max(.01, h.warn - h.fly), 0, 1);
      if (raise && h.t > h.fly) { g.fillStyle = `rgba(${SHADOW},${.15 + .2 * Math.sin(timer * 20)})`; g.fillRect(h.tx - 58, GROUND - 4, 116, 6); }
      g.save(); g.translate(h.x, GROUND); g.scale(h.face, 1); g.globalAlpha = .82;
      g.fillStyle = 'rgba(34,16,48,.92)'; g.strokeStyle = `rgba(${SHADOW},.95)`; g.lineWidth = 4;
      g.beginPath(); g.moveTo(-30, 0); g.lineTo(-36, -150); g.lineTo(36, -150); g.lineTo(30, 0); g.closePath(); g.fill(); g.stroke();
      g.beginPath(); g.ellipse(0, -172, 20, 22, 0, 0, TAU); g.fill(); g.stroke();
      for (const s2 of [-1, 1]) { g.beginPath(); g.moveTo(s2 * 10, -188); g.lineTo(s2 * 22, -218); g.lineTo(s2 * 18, -184); g.closePath(); g.fill(); g.stroke(); }
      g.fillStyle = 'rgba(220,180,255,.9)'; g.fillRect(4, -176, 10, 3);
      const ang = raise ? -1.9 - .4 * k : .4;
      g.save(); g.translate(20, -130); g.rotate(ang); g.strokeStyle = 'rgba(230,210,255,.95)'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 0); g.lineTo(150, 0); g.stroke(); g.restore();
      g.restore(); g.globalAlpha = 1;
      if (!raise && h.act > -.1) { g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = `rgba(220,190,255,${Math.max(0, h.act + .1) * 3})`; g.fillRect(h.tx - 58, GROUND - 270, 116, 270); g.restore(); }
    }
  }
}

function paintBG(c) {                                         // 燃燒的城下町：暗紅夜空、遠方著火的天守閣、旗幟
  let gr = c.createLinearGradient(0, 0, 0, GROUND);
  gr.addColorStop(0, '#1a0c0c'); gr.addColorStop(.55, '#4a1610'); gr.addColorStop(1, '#7a2a14');
  c.fillStyle = gr; c.fillRect(0, 0, VW, VH);
  const fg = c.createRadialGradient(980, 420, 30, 980, 420, 420); fg.addColorStop(0, 'rgba(255,140,60,.45)'); fg.addColorStop(1, 'rgba(255,90,40,0)');
  c.fillStyle = fg; c.fillRect(500, 0, 940, GROUND);
  c.fillStyle = 'rgba(20,8,8,.85)';                                     // 天守閣剪影
  const tx = 980;
  c.fillRect(tx - 120, 460, 240, 280); c.beginPath(); c.moveTo(tx - 170, 470); c.lineTo(tx, 400); c.lineTo(tx + 170, 470); c.fill();
  c.fillRect(tx - 80, 330, 160, 80); c.beginPath(); c.moveTo(tx - 125, 340); c.lineTo(tx, 280); c.lineTo(tx + 125, 340); c.fill();
  c.fillRect(tx - 45, 220, 90, 70); c.beginPath(); c.moveTo(tx - 80, 230); c.lineTo(tx, 180); c.lineTo(tx + 80, 230); c.fill();
  c.fillStyle = 'rgba(255,170,80,.6)'; for (const [x, y] of [[-60, 500], [30, 520], [-20, 360], [40, 250]]) c.fillRect(tx + x, y, 14, 18);   // 著火的窗
  c.fillStyle = 'rgba(25,10,10,.8)';                                    // 近處的屋頂
  c.beginPath(); c.moveTo(0, GROUND); for (let x = 0; x <= VW; x += 160) { c.lineTo(x, 640); c.lineTo(x + 80, 610); c.lineTo(x + 160, 640); } c.lineTo(VW, GROUND); c.fill();
  for (const x of [120, 360, 1260]) {                                   // 旗幟
    c.fillStyle = 'rgba(20,8,8,.9)'; c.fillRect(x, 420, 5, 320);
    c.fillStyle = 'rgba(150,30,24,.85)'; c.fillRect(x + 5, 430, 46, 120);
    c.fillStyle = 'rgba(240,220,180,.7)'; c.beginPath(); c.arc(x + 28, 470, 12, 0, TAU); c.fill();
  }
  gr = c.createLinearGradient(0, GROUND, 0, VH); gr.addColorStop(0, '#4a2018'); gr.addColorStop(1, '#1e0c08');
  c.fillStyle = gr; c.fillRect(0, GROUND, VW, VH - GROUND);
  c.fillStyle = 'rgba(255,150,80,.3)'; c.fillRect(0, GROUND, VW, 3);
}
function drawBack() {                                          // 往上飄的火星
  for (let i = 0; i < 18; i++) {
    const y = VH - (i * 113 + timer * (40 + i % 4 * 12)) % VH, x = (i * 197.3) % VW + Math.sin(timer * 1.3 + i) * 20;
    g.fillStyle = `rgba(255,${150 + (i % 3) * 30},70,${.35 + (i % 3) * .15})`; g.fillRect(x, y, 3, 3);
  }
}

function onDamage(b) {
  const lost = Math.max(0, (b.lastHp ?? b.hp) - b.hp); b.lastHp = b.hp;
  if (lost > 0 && armored(b)) {                               // 有甲：打掉的傷害算在鎧甲上（Boss 本身只吃一半＝dmgMul .5，所以鎧甲扣「一半的兩倍」）
    b.armor = Math.max(0, b.armor - lost * 2);
    if (b.armor <= 0 && !['dead', 'roar'].includes(b.st)) breakArmor();
  }
  if (b.hp <= b.maxHp / 2 && b.phase === 1) { b.phase = 2; b.sw = null; b.bareT = 0; setBoss('roar', 1.6); hazards = hazards.filter(h => h.type === 'quake'); SFX.roar(); }
}
function create() {
  return { x: 1060, y: GROUND - 210, w: 120, h: 210, vx: 0, face: -1, hp: 440, maxHp: 440, lastHp: 440, phase: 1,
    st: 'intro', t: 1.2, flash: 0, last: '', pole: 0, crouch: 0, armor: ARMOR[0], armorMax: ARMOR[0], bareT: 0 };
}

BOSSES['oni-samurai'] = {
  deflect: dfl({ tele: ['tele_sweepLo', 'tele_sweepHi', 'combo_wind', 'tele_combo', 'tele_cleave', 'tele_lunge'], atk: ['sweep', 'cleave', 'lunge_go'],
    rest: b => {
      b.sw = null; b.vx = 0; setBoss('idle', .5);
      if (armored(b)) { b.armor = Math.max(0, b.armor - 20); texts.push({ x: cx(), y: b.y - 20, t: 1, m: 1, s: '鎧甲 −20', col: EMBER }); if (b.armor <= 0) breakArmor(); }
    } }),
  name: '鬼武者・鎧', name2: '鬼武者・修羅鎧',
  create, update, updateHazards, draw, drawHazards, hzBox, onDamage,
  paintBG, drawBack, noSnow: true, band: ['#4a2018', '#1e0c08'],
  dmgMul: b => armored(b) ? .5 : 1.3,
  status: b => armored(b) ? `鎧甲 ${Math.ceil(b.armor)} / ${b.armorMax}（傷害減半）` : `破甲！傷害 ×1.3（${Math.max(0, b.bareT).toFixed(1)}s）`,
  debug: { go: a => startAtk(a) },
  hint: b => b.phase === 2
    ? '提示：三段斬是低→高→低，每一刀前看刀刃在哪（貼地就跳、在肩上就別跳）；影子武者站定舉刀後才劈，一個一個躲'
    : '提示：有鎧甲的時候傷害減半，把鎧甲打光牠會跪下，接著 12 秒沒有甲；彈刀成功會削掉一大塊鎧甲'
};
})();
