// =====================================================================
// Boss：雷鼓天王（thunder-drum）—— 第 14 關（極難）
// 機制「鼓陣／節奏」：背後一圈八面雷鼓，整場跟著鼓點（BPM）走 —— 每一招都「落在拍子上」：
//   前搖剛好在某一拍結束、多段攻擊一拍一段，聽鼓聲、看背後的鼓亮就知道下一下什麼時候來。
//   每出完一招鼓速 +7 BPM（越打越快）；鼓速到頂 → 大招「百雷」→ 過熱倒地 4 秒（受到的傷害 ×1.5），之後鼓速回到起點。
//   黃光彈刀成功：鼓速 −18（想慢慢打就多彈刀；想快點打到過熱就別彈）。
//   極難：第二階段每一下扣 2 點。
//   主角的攻擊剛好打在拍子上（前後 0.09 秒）→ 傷害 ×1.25（頭上冒 ♪）。
// 招式（前搖只用動作表現）：
//   雷鼓擊：兩根鼓槌高舉 → 砸地，地面雷波往兩邊跑（跳）；第二階段下一拍再砸一次
//   腹鼓連打：鼓槌在胸前 → 一拍一下敲肚子上的鼓，鼓槌舉高＝頭上的音波（別跳）、鼓槌壓低＝貼地的音波（跳）；一定是高的先、低的後
//   落雷・鼓陣：一根鼓槌指天 → 鼓裡丟出一排雷種落在地上，兩拍後雷種被雷打中。
//     兩排雷種（相隔 120）輪流落雷，每一拍換一排 → 跟著拍子左右小步移動，站到「下一拍不會打雷」的那排中間
//   雷踏三連：蹲低 → 一拍跳起來、下一拍落在你起跳時站的地方（看地上的影子走開；可以彈刀）
//   百雷（鼓速到頂）：落雷 8 拍（第 4、8 拍順便砸地放雷波）→ 腹鼓高・低 → 過熱
// =====================================================================
(() => {
const WMIN = { slam: .58, belly: .58, thunder: .66, leap: .55, hundred: 1.0 };
const RECOVER = { slam: .5, belly: .42, thunder: .45, leap: .5, hundred: 0 };
const CHAIN = [.7, .86];
const BPM = { base: [96, 112], max: [132, 150], step: 7, deflect: 18 };
const HEAT = 4, ONBEAT = .09;
const BLUE = '140,200,255', GOLD = '255,210,110', VIO = '190,150,255';
const PK = () => boss.phase === 2 ? .85 : 1;
const P2 = () => boss.phase === 2;
const DMG = () => boss.phase === 2 ? 2 : 1;                     // 極難：第二階段每一下扣 2
const ATTACKS1 = ['slam', 'belly', 'thunder', 'leap'];
const ATTACKS2 = ['slam', 'belly', 'thunder', 'thunder', 'leap'];
const cx = () => boss.x + boss.w / 2, cy = () => boss.y + boss.h * .45;
const pcx = () => player.x + player.w / 2;
const beatLen = () => 60 / boss.bpm;
const toBeat = k => ((1 - boss.ph) + (k - 1)) * beatLen();    // 到「後面第 k 拍」還有幾秒
const ringC = () => ({ x: cx() - boss.face * 6, y: boss.y + 60 });   // 背後鼓圈的中心
const hot = b => b.st === 'down_heat';

function pickAttack() {
  const b = boss, list = (P2() ? ATTACKS2 : ATTACKS1).filter(a => a !== b.last);
  const F = window.__forceAtk;
  if (F && (b.fI || 0) < F.length) { b.fI = (b.fI || 0) + 1; return b.last = F[b.fI - 1]; }
  return b.last = list[Math.floor(Math.random() * list.length)];
}
// 前搖：取「至少 WMIN 秒以後」的第一拍當出手的那一拍
function startAtk(a) {
  const b = boss;
  a = a || (b.bpm >= BPM.max[P2() ? 1 : 0] ? 'hundred' : pickAttack());
  b.atk = a; b.face = pcx() > cx() ? 1 : -1;
  let k = 1; while (toBeat(k) < WMIN[a] * PK()) k++;
  b.rel = b.beatN + k;
  if (a === 'belly') { const n = P2() ? 4 : 3, nh = 1 + Math.floor(Math.random() * (n - 1)); b.seq = []; for (let i = 0; i < n; i++) b.seq.push(i < nh ? 'hi' : 'lo'); }   // 高的先、低的後：跳過貼地波還在空中時，下一拍的頭上波會打到 → 不排「低→高」
  if (a === 'thunder' || a === 'hundred') prepThunder(a === 'hundred');
  if (a === 'hundred') { SFX.roar(); for (let i = 0; i < 3; i++) ring(cx(), cy(), GOLD, i * .12); }
  setBoss('tele_' + a, toBeat(k) / 1.15);                    // telegraph.js 會把前搖 ×1.15 → 剛好等於到那一拍的時間
}
function recover(a) {
  const b = boss;
  b.bpm = Math.min(BPM.max[P2() ? 1 : 0], b.bpm + BPM.step);
  setBoss('recover', RECOVER[a] * PK());
}

// ---- 落雷：雷種的位置（兩排相隔 120 輪流）----
function prepThunder(big) {
  const b = boss, n = big ? 8 : P2() ? 7 : 5;
  const off = ((pcx() + 120) % 240 + 240) % 240;                 // 第一排落在你兩邊（第一下不會打到你），第二排就在你腳下
  b.strikes = [];
  for (let i = 0; i < n; i++) { const xs = []; for (let x = off + (i % 2 ? 120 : 0) - 240; x <= VW + 60; x += 240) if (x > -60) xs.push(x); b.strikes.push(xs); }
  b.sI = 0; b.big = big;
  throwSeeds(0);                                              // 第一排在前搖時就丟出去
}
function throwSeeds(i) {
  const b = boss; if (!b.strikes || i >= b.strikes.length) return;
  const R = ringC();
  b.strikes[i].forEach((x, j) => hazards.push({ type: 'seed', x: R.x, y: R.y, fx: R.x + Math.cos(j * 1.1) * 90, fy: R.y + Math.sin(j * 1.1) * 60, tx: x, t: 0, fly: .3, id: i }));
  b.drumLit = (b.drumLit || 0) + 1;
  tone(880 + (i % 2) * 220, .06, 'triangle', .035);
}
function strike(i) {
  const b = boss; if (!b.strikes || i >= b.strikes.length) return;
  for (const h of hazards) if (h.type === 'seed' && h.id === i) h.dead = true;
  const R = ringC();
  for (const x of b.strikes[i]) hazards.push({ type: 'bolt', x, act: .08, life: .34, sx: R.x, sy: R.y, seed: Math.random() * 99 });
  shake = Math.max(shake, 7); SFX.slam(); noiseBurst(.12, .14, 2400); flash = Math.max(flash, .05);
}

function wave(lo, dirs) {
  for (const d of dirs || [-1, 1]) hazards.push({ type: 'wave', x: cx() + d * 50, dir: d, sp: P2() ? 620 : 570, lo });
}
function beatFx() {                                            // 每一拍：鼓圈亮一下、低低的「咚」
  const b = boss;
  b.pulse = 1;
  if (state === 'play') tone(b.phase === 2 ? 66 : 58, .1, 'sine', .07, .5);
}

function update(dt) {
  const b = boss, p = player;
  b.flash -= dt; b.t -= dt;
  b.pulse = Math.max(0, b.pulse - dt * 4);
  // 鼓點
  b.onBeat = false;
  if (b.st !== 'dead') { b.ph += dt / beatLen(); if (b.ph >= 1) { b.ph -= 1; b.beatN++; b.onBeat = true; beatFx(); } }
  const beat = b.onBeat;
  b.aF += ((b.aFT ?? 0) - b.aF) * Math.min(1, dt * 14); b.aB += ((b.aBT ?? 0) - b.aB) * Math.min(1, dt * 14);   // 前手、後手的角度（0 前平、正值往上）
  b.aFT = -.6 + Math.sin(b.ph * TAU) * .15; b.aBT = -.6 - Math.sin(b.ph * TAU) * .15;   // 平常：跟著拍子晃鼓槌
  b.crouch += ((b.crouchT ?? 0) - b.crouch) * Math.min(1, dt * 12); b.crouchT = 0;
  const toP = pcx() - cx(), faceP = () => { b.face = toP > 0 ? 1 : -1; };
  if (b.st.startsWith('tele') && !b.sub) { b.sub = 1; SFX.windup(b.tMax); }
  const rel = () => beat && b.beatN >= b.rel;

  switch (b.st) {
    case 'intro': if (b.t <= 0) setBoss('idle', .4); break;
    case 'idle': faceP(); if (b.t <= 0) setBoss('walk', rand(.15, .35)); break;
    case 'walk':
      faceP(); b.x = clamp(b.x + b.face * (Math.abs(toP) > 240 ? 1 : 0) * (P2() ? 170 : 140) * dt, 30, VW - 30 - b.w);
      if (b.t <= 0) startAtk();
      break;

    // ---- 雷鼓擊 ----
    case 'tele_slam': faceP(); b.aFT = 2.3; b.aBT = 2.1; b.crouchT = -.1; if (rel()) { b.left = P2() ? 2 : 1; slamNow(); setBoss('slam_go', 9); } break;
    case 'slam_go':
      b.aFT = b.hitT > 0 ? -1.3 : 2.1; b.aBT = b.hitT > 0 ? -1.2 : 1.9; b.crouchT = b.hitT > 0 ? .3 : 0; b.hitT -= dt;
      if (b.hitT > 0) { const box = { x: cx() - 120, y: GROUND - 70, w: 240, h: 70 }; if (hitBox(p, box)) hurtPlayer(DMG(), cx()); }
      if (beat && b.left > 0) slamNow();
      if (b.left <= 0 && b.hitT <= -.12) recover('slam');
      break;

    // ---- 腹鼓連打 ----
    case 'tele_belly': { faceP(); const s = b.seq[0]; b.aFT = s === 'hi' ? 1.2 : -1.1; b.aBT = s === 'hi' ? 1.0 : -1.0; b.crouchT = s === 'hi' ? -.05 : .25; if (rel()) { b.bI = 0; bellyNow(); setBoss('belly_go', 9); } break; }
    case 'belly_go': {
      const nx = b.seq[b.bI + 1], s = b.hitT > 0 ? b.seq[b.bI] : nx || b.seq[b.bI]; b.hitT -= dt;
      b.aFT = s === 'hi' ? (b.hitT > 0 ? .6 : 1.2) : (b.hitT > 0 ? -.4 : -1.1); b.aBT = b.aFT - .2; b.crouchT = s === 'hi' ? -.05 : .25;
      if (beat && nx) { b.bI++; bellyNow(); }
      if (!nx && b.hitT <= -.1) recover('belly');
      break;
    }

    // ---- 落雷・鼓陣（也是百雷的前半）----
    case 'tele_thunder': case 'tele_hundred':
      faceP(); b.aFT = 2.6; b.aBT = b.st === 'tele_hundred' ? 2.6 : -.4; b.crouchT = -.08;
      if (rel()) { throwSeeds(1); setBoss('thunder_go', 30); }
      break;
    case 'thunder_go':
      b.aFT = 2.6 - (b.hitT > 0 ? 1 : 0); b.aBT = b.big ? 2.4 : -.4; b.hitT -= dt;
      if (beat) {
        strike(b.sI); b.hitT = .12;
        if (b.big && (b.sI === 3 || b.sI === 7)) { wave(true); b.aBT = -1.2; dust(cx(), GROUND, 14); }
        throwSeeds(b.sI + 2); b.sI++;
        if (b.sI >= b.strikes.length) {
          b.strikes = null;
          if (b.big) { b.seq = ['hi', 'lo']; b.bI = -1; b.skip = 2; setBoss('belly_fin', 9); }   // 隔兩拍再敲（上一拍的貼地雷波跳完要先落地）
          else recover('thunder');
        }
      }
      break;
    case 'belly_fin': {                                        // 百雷的最後：腹鼓高・低
      const s = b.seq[Math.max(0, b.bI + (b.hitT > 0 ? 0 : 1))] || 'lo'; b.hitT -= dt;
      b.aFT = s === 'hi' ? 1.2 : -1.1; b.aBT = b.aFT - .2;
      if (beat && b.skip > 0) b.skip--;
      else if (beat && b.bI < b.seq.length - 1) { b.bI++; bellyNow(); }
      if (b.bI >= b.seq.length - 1 && b.hitT <= -.4) overheat();
      break;
    }

    // ---- 雷踏三連 ----
    case 'tele_leap': faceP(); b.crouchT = .45; b.aFT = -.2; b.aBT = 1.6; if (rel()) { b.left = P2() ? 4 : 3; leapOff(); } break;
    case 'leap_air': {
      const k = clamp(1 - b.t / b.tMax, 0, 1);
      b.x = b.lx0 + (b.lx1 - b.lx0) * k; b.air = 330 * 4 * k * (1 - k); b.aFT = 2.2; b.aBT = 2.0; b.crouchT = -.1;
      if (beat || b.t <= -.05) {                               // 落地（在拍子上）
        b.x = b.lx1; b.air = 0; setBoss('leap_land', .16); shake = 12; SFX.heavy(); dust(cx(), GROUND, 18);
        for (let i = 0; i < 2; i++) ring(cx(), GROUND - 10, BLUE, i * .08);
        spark(cx(), GROUND - 10, 14, BLUE, 600, .9, -PI / 2);
      }
      break;
    }
    case 'leap_land': {
      b.aFT = -1.3; b.aBT = -1.2; b.crouchT = .4;
      const box = { x: cx() - 130, y: GROUND - 130, w: 260, h: 130 };
      if (hitBox(p, box)) hurtPlayer(DMG(), cx());
      if (b.t <= 0) { b.left--; if (b.left > 0) setBoss('leap_wait', 9); else recover('leap'); }
      break;
    }
    case 'leap_wait': b.crouchT = .45; faceP(); if (beat) leapOff(); break;

    case 'recover': if (b.t <= 0) { if (Math.random() < CHAIN[P2() ? 1 : 0]) startAtk(); else setBoss('idle', P2() ? .15 : .3); } break;
    case 'down_heat':                                          // 過熱：坐倒在地上、鼓圈冒煙
      b.crouchT = .7; b.aFT = -1.4; b.aBT = -1.4;
      if (Math.random() < .4) parts.push({ x: ringC().x + rand(-90, 90), y: ringC().y + rand(-90, 60), vx: rand(-20, 20), vy: rand(-90, -40), life: 1, max: 1, c: '150,150,160', r: rand(4, 8) });
      if (b.t <= 0) { b.bpm = BPM.base[P2() ? 1 : 0]; setBoss('idle', .3); }
      break;
    case 'roar':
      b.aFT = 2.4; b.aBT = 2.4; shake = Math.max(shake, 5);
      if (b.t < 1.3 && !b.sub2) { b.sub2 = 1; p.vx = (toP > 0 ? 1 : -1) * 520; p.vy = -300; p.ground = false; for (let i = 0; i < 3; i++) ring(cx(), cy(), GOLD, i * .15); }
      if (b.t <= 0) { b.sub2 = 0; b.bpm = BPM.base[1]; setBoss('idle', .2); }
      break;
    case 'dead': b.crouchT = .8; if (Math.random() < .5) parts.push({ x: cx() + rand(-60, 60), y: b.y + rand(0, b.h), vx: rand(-60, 60), vy: rand(-160, -40), life: .9, max: .9, c: BLUE, r: rand(2, 4) }); break;
  }
  b.y = GROUND - b.h - (b.air || 0);

  const body = { x: b.x + 18, y: b.y + 40, w: b.w - 36, h: b.h - 40 };
  if (!b.air && overlap(p, body) && !['dead', 'intro'].includes(b.st) && p.dashT <= 0 && p.y + p.h > b.y + 60) {
    if (pcx() < cx()) p.x = Math.min(p.x, body.x - p.w); else p.x = Math.max(p.x, body.x + body.w);
    p.x = clamp(p.x, 8, VW - 8 - p.w);
  }
}
function slamNow() {
  const b = boss; b.left--; b.hitT = .14;
  wave(true); shake = 12; SFX.slam(); dust(cx(), GROUND, 18); ring(cx(), GROUND - 8, BLUE);
}
function bellyNow() {
  const b = boss, s = b.seq[b.bI]; b.hitT = .12;
  wave(s === 'lo'); ring(cx() + b.face * 30, cy(), s === 'lo' ? BLUE : VIO); tone(s === 'lo' ? 90 : 140, .14, 'square', .06, .6); shake = Math.max(shake, 6);
}
function leapOff() {
  const b = boss;
  const tx = clamp(pcx() - b.w / 2, 30, VW - 30 - b.w), d = clamp(tx - b.x, -560, 560);
  b.lx0 = b.x; b.lx1 = clamp(b.x + d, 30, VW - 30 - b.w); b.face = b.lx1 >= b.x ? 1 : -1;
  setBoss('leap_air', toBeat(1)); SFX.dash(); dust(cx(), GROUND, 10);
}
function overheat() {
  const b = boss; setBoss('down_heat', HEAT); b.air = 0; shake = 10; SFX.shatter();
  texts.push({ x: cx(), y: b.y - 30, t: 1.4, m: 1.4, s: '過熱！', col: '255,214,140', big: true });
  for (let i = 0; i < 20; i++) parts.push({ x: ringC().x + rand(-100, 100), y: ringC().y + rand(-100, 80), vx: rand(-200, 200), vy: rand(-300, -60), life: .8, max: .8, c: GOLD, r: rand(2, 4) });
}

function hzBox(h) {
  if (h.type === 'wave') return h.lo ? { x: h.x - 22, y: GROUND - 50, w: 44, h: 50 } : { x: h.x - 26, y: GROUND - 245, w: 52, h: 130 };
  if (h.type === 'bolt' && h.act > 0) return { x: h.x - 55, y: 0, w: 110, h: GROUND };
  return null;
}
function updateHazards(dt) {
  for (const h of hazards) {
    if (h.dead) continue;
    if (h.type === 'wave') {
      h.x += h.dir * h.sp * dt;
      if (h.lo && Math.random() < .5) parts.push({ x: h.x, y: GROUND - rand(0, 40), vx: -h.dir * rand(20, 80), vy: rand(-140, -40), life: .35, max: .35, c: BLUE, r: rand(2, 3.5) });
      if (h.x < -60 || h.x > VW + 60) h.dead = true;
    } else if (h.type === 'seed') {
      h.t += dt;
      const k = clamp(h.t / h.fly, 0, 1), e = EASE.out(k);
      h.x = h.fx + (h.tx - h.fx) * e; h.y = h.fy + (GROUND - 12 - h.fy) * k * k - 120 * 4 * k * (1 - k);
    } else if (h.type === 'bolt') {
      h.act -= dt; h.life -= dt; if (h.life <= 0) h.dead = true;
    }
    const box = hzBox(h);
    if (box && hitBox(player, box)) hurtPlayer(DMG(), h.x);
  }
  hazards = hazards.filter(h => !h.dead);
}

// ---------------------------------------------------------------------
// 繪圖：靛藍皮膚、金色眼睛的雷神，腰圍虎皮，背後一圈八面太鼓（巴紋），兩手拿鼓槌
// ---------------------------------------------------------------------
function drawDrum(x, y, r, lit, wf) {
  g.fillStyle = wf || '#7a2a1c'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  g.fillStyle = wf || (lit > 0 ? `rgb(${200 + 55 * lit | 0},${210 + 45 * lit | 0},255)` : '#e9dcc0'); g.beginPath(); g.arc(x, y, r * .76, 0, TAU); g.fill();
  if (!wf) {                                                  // 三巴紋
    g.fillStyle = lit > .3 ? '#2a5aa8' : '#8a2a1c';
    for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + timer * .6; g.beginPath(); g.arc(x + Math.cos(a) * r * .3, y + Math.sin(a) * r * .3, r * .16, 0, TAU); g.fill(); }
    g.fillStyle = '#d9b45a'; for (let i = 0; i < 8; i++) { const a = i * TAU / 8; g.fillRect(x + Math.cos(a) * r * .88 - 1.5, y + Math.sin(a) * r * .88 - 1.5, 3, 3); }
  }
}
function drawStick(a, wf) {
  g.save(); g.rotate(-a);
  g.strokeStyle = wf || '#c9a24a'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(78, 0); g.stroke();
  g.fillStyle = wf || '#f4ead0'; g.beginPath(); g.arc(82, 0, 9, 0, TAU); g.fill();
  g.restore();
}
function draw() {
  const b = boss, wf = b.flash > 0 ? '#ffffff' : null;
  if (b.st === 'dead' && b.t < 1.6) g.globalAlpha = Math.max(0, b.t / 1.6);
  if (b.air > 0) { g.fillStyle = 'rgba(10,20,40,.45)'; g.beginPath(); g.ellipse(cx(), GROUND - 2, 70 - b.air * .08, 10, 0, 0, TAU); g.fill(); }
  if (b.st === 'leap_air') {                                   // 落點：地上的影子＋一圈越縮越小的藍光
    const x = b.lx1 + b.w / 2, k = clamp(1 - b.t / b.tMax, 0, 1);
    g.fillStyle = `rgba(10,20,40,${.25 + .3 * k})`; g.beginPath(); g.ellipse(x, GROUND - 2, 130, 14, 0, 0, TAU); g.fill();
    g.strokeStyle = `rgba(${BLUE},${.4 + .5 * k})`; g.lineWidth = 3; g.beginPath(); g.ellipse(x, GROUND - 2, 130 * (1.25 - .25 * k), 14, 0, 0, TAU); g.stroke();
  }
  const tele = b.st.startsWith('tele'), k = tele ? clamp(1 - b.t / b.tMax, 0, 1) : 0, cr = b.crouch, sy = 1 - cr * .35;
  const R = ringC(), pulse = b.pulse, heat = hot(b);
  // 背後的鼓圈（跟著拍子亮）
  g.save(); g.translate(R.x, R.y);
  const glowA = heat ? .1 : .18 + .35 * pulse + (tele ? .25 * k : 0);
  glowDot(0, 0, 175, [[0, heat ? '255,150,80' : BLUE, glowA], [1, BLUE, 0]]);
  g.strokeStyle = wf || '#d9b45a'; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 112, 0, TAU); g.stroke();
  const spin = timer * (heat ? .1 : .35);
  for (let i = 0; i < 8; i++) {
    const a = spin + i * TAU / 8, lit = (tele && b.atk !== 'slam' ? (k * 8 > i ? 1 : 0) : 0) || pulse * (i % 2 ? .6 : 1);
    drawDrum(Math.cos(a) * 112, Math.sin(a) * 112, 23, heat ? 0 : lit, wf);
  }
  g.restore();
  g.save(); g.translate(cx(), b.y + b.h); g.scale(b.face, sy);
  // 腿＋虎皮
  g.fillStyle = wf || '#2b3a78'; g.fillRect(-38, -74, 28, 74); g.fillRect(12, -74, 28, 74);
  g.fillStyle = wf || '#e8b030'; g.beginPath(); g.moveTo(-48, -60); g.lineTo(-52, -104); g.lineTo(52, -104); g.lineTo(48, -60); g.lineTo(20, -48); g.lineTo(-10, -60); g.closePath(); g.fill();
  if (!wf) { g.fillStyle = '#2a1a10'; for (const x of [-36, -14, 10, 32]) { g.beginPath(); g.moveTo(x, -102); g.lineTo(x + 6, -80); g.lineTo(x - 2, -66); g.lineTo(x + 2, -84); g.closePath(); g.fill(); } }
  // 身體
  g.fillStyle = wf || '#34479a'; g.beginPath(); g.moveTo(-46, -100); g.lineTo(-56, -178); g.lineTo(56, -178); g.lineTo(46, -100); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(20,30,70,.6)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -172); g.lineTo(0, -130); g.moveTo(-24, -150); g.quadraticCurveTo(0, -140, 24, -150); g.stroke();
  // 肚子上的小鼓
  drawDrum(16, -126, 20, b.st === 'belly_go' || b.st === 'belly_fin' ? Math.max(0, b.hitT) * 8 : 0, wf);
  // 後手
  g.save(); g.translate(-40, -168); g.fillStyle = wf || '#34479a'; g.save(); g.rotate(-b.aB + PI / 2); g.fillRect(-10, 0, 20, 58); g.restore();
  g.translate(Math.cos(b.aB) * 58, -Math.sin(b.aB) * 58); drawStick(b.aB, wf); g.restore();
  // 頭：亂髮、兩支短角、金色眼睛、張口
  g.fillStyle = wf || '#3c52a8'; g.beginPath(); g.ellipse(4, -200, 26, 26, 0, 0, TAU); g.fill();
  g.fillStyle = wf || '#e8ecf5'; for (let i = 0; i < 7; i++) { const a = -2.9 + i * .38; g.beginPath(); g.moveTo(4 + Math.cos(a) * 20, -200 + Math.sin(a) * 20); g.lineTo(4 + Math.cos(a) * 48, -204 + Math.sin(a) * 44 + Math.sin(timer * 6 + i) * 3); g.lineTo(4 + Math.cos(a + .2) * 22, -200 + Math.sin(a + .2) * 22); g.closePath(); g.fill(); }
  g.fillStyle = wf || '#f4e6b8'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(4 + s * 10, -222); g.lineTo(4 + s * 16, -244); g.lineTo(4 + s * 20, -218); g.closePath(); g.fill(); }
  const eye = heat ? .3 : .7 + .3 * (tele ? k : pulse);
  g.fillStyle = `rgba(255,220,90,${eye})`; g.fillRect(10, -206, 13, 5); g.fillRect(-8, -206, 10, 5);
  g.fillStyle = '#1a1020'; g.beginPath(); g.ellipse(14, -186, 9, tele ? 6 : 3, 0, 0, TAU); g.fill();
  // 前手
  g.save(); g.translate(40, -168); g.fillStyle = wf || '#3c52a8'; g.save(); g.rotate(-b.aF + PI / 2); g.fillRect(-10, 0, 20, 58); g.restore();
  g.translate(Math.cos(b.aF) * 58, -Math.sin(b.aF) * 58); drawStick(b.aF, wf); g.restore();
  g.restore(); g.globalAlpha = 1;
  if (heat) for (let i = 0; i < 3; i++) { const a = timer * 5 + i * 2.1; g.fillStyle = '#ffe48a'; g.beginPath(); g.arc(cx() + Math.cos(a) * 30, b.y + 40 + Math.sin(a) * 8, 4, 0, TAU); g.fill(); }
}
function boltPath(x0, y0, x1, y1, seed, n) {                   // 鋸齒閃電（固定 seed：同一道雷不會每格亂跳）
  g.beginPath(); g.moveTo(x0, y0);
  for (let i = 1; i < n; i++) { const t = i / n, j = Math.sin(seed * 13.7 + i * 7.3) * 26; g.lineTo(x0 + (x1 - x0) * t + j, y0 + (y1 - y0) * t + Math.cos(seed + i * 3.1) * 10); }
  g.lineTo(x1, y1);
}
function drawHazards() {
  g.save(); g.globalCompositeOperation = 'lighter';
  for (const h of hazards) {
    if (h.type === 'wave') {
      if (h.lo) {
        const gr = g.createLinearGradient(0, GROUND - 56, 0, GROUND); gr.addColorStop(0, 'rgba(200,230,255,.95)'); gr.addColorStop(1, `rgba(${BLUE},.55)`);
        g.fillStyle = gr; g.beginPath(); g.moveTo(h.x - 26, GROUND); g.lineTo(h.x - 8, GROUND - 40); g.lineTo(h.x, GROUND - 56); g.lineTo(h.x + 9, GROUND - 36); g.lineTo(h.x + 26, GROUND); g.fill();
      } else {                                                 // 頭上的音波：直立的弧
        g.strokeStyle = `rgba(${VIO},.9)`; g.lineWidth = 8; g.beginPath(); g.ellipse(h.x - h.dir * 20, GROUND - 180, 26, 66, 0, h.dir > 0 ? -1.3 : PI - 1.3, h.dir > 0 ? 1.3 : PI + 1.3); g.stroke();
        g.strokeStyle = 'rgba(240,230,255,.9)'; g.lineWidth = 3; g.stroke();
      }
    } else if (h.type === 'seed') {                              // 雷種：在地上劈啪作響的小雷球
      const r = 9 + Math.sin(timer * 30 + h.tx) * 2;
      glowDot(h.x, h.y, 34, [[0, BLUE, .7], [1, BLUE, 0]]);
      g.fillStyle = '#eaf4ff'; g.beginPath(); g.arc(h.x, h.y, r * .6, 0, TAU); g.fill();
      if (h.t > h.fly) { g.strokeStyle = `rgba(${BLUE},.5)`; g.lineWidth = 2; g.beginPath(); g.moveTo(h.tx - 60, GROUND - 1); g.lineTo(h.tx + 60, GROUND - 1); g.stroke(); }
    } else if (h.type === 'bolt') {                              // 雷：從鼓圈往上衝、再從天上劈到雷種
      const a = clamp(h.life / .34, 0, 1);
      g.strokeStyle = `rgba(${BLUE},${.5 * a})`; g.lineWidth = 34 * a + 6; boltPath(h.x, -10, h.x, GROUND, h.seed, 9); g.stroke();
      g.strokeStyle = `rgba(235,245,255,${a})`; g.lineWidth = 6 * a + 2; g.stroke();
      if (h.act > 0) { g.strokeStyle = `rgba(${BLUE},.5)`; g.lineWidth = 2; boltPath(h.sx, h.sy, h.sx + (h.x - h.sx) * .3, -10, h.seed + 1, 5); g.stroke(); }
      if (h.act > 0) glowDot(h.x, GROUND - 10, 90, [[0, '230,240,255', .8], [1, BLUE, 0]]);
    }
  }
  g.restore();
}

function paintBG(c) {                                         // 雷雲籠罩的山頂神社：深藍天空、厚雲、鳥居剪影
  let gr = c.createLinearGradient(0, 0, 0, GROUND);
  gr.addColorStop(0, '#070b1c'); gr.addColorStop(.6, '#16204a'); gr.addColorStop(1, '#2a3566');
  c.fillStyle = gr; c.fillRect(0, 0, VW, VH);
  for (let i = 0; i < 9; i++) {                                         // 雲
    const x = (i * 211) % VW, y = 60 + (i % 3) * 50, r = 160 + (i % 4) * 40;
    const cg = c.createRadialGradient(x, y, 10, x, y, r); cg.addColorStop(0, 'rgba(70,80,130,.55)'); cg.addColorStop(1, 'rgba(40,50,100,0)');
    c.fillStyle = cg; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  c.fillStyle = 'rgba(10,14,34,.9)';                                     // 山
  c.beginPath(); c.moveTo(0, GROUND); c.lineTo(0, 560); c.lineTo(260, 470); c.lineTo(520, 560); c.lineTo(820, 430); c.lineTo(1120, 540); c.lineTo(1440, 470); c.lineTo(1440, GROUND); c.fill();
  c.fillStyle = 'rgba(120,30,30,.85)';                                   // 鳥居
  const tx = 300; c.fillRect(tx - 70, 520, 14, 220); c.fillRect(tx + 56, 520, 14, 220); c.fillRect(tx - 100, 506, 200, 14); c.fillRect(tx - 80, 540, 160, 9);
  c.fillStyle = 'rgba(15,18,40,.9)';                                     // 石燈籠
  for (const x of [1000, 1240]) { c.fillRect(x - 8, 640, 16, 100); c.fillRect(x - 22, 612, 44, 30); c.beginPath(); c.moveTo(x - 30, 614); c.lineTo(x, 590); c.lineTo(x + 30, 614); c.fill(); }
  c.fillStyle = 'rgba(160,200,255,.35)'; for (const x of [1000, 1240]) c.fillRect(x - 10, 618, 20, 18);
  gr = c.createLinearGradient(0, GROUND, 0, VH); gr.addColorStop(0, '#2a3054'); gr.addColorStop(1, '#0c0f22');
  c.fillStyle = gr; c.fillRect(0, GROUND, VW, VH - GROUND);
  c.fillStyle = 'rgba(150,190,255,.3)'; c.fillRect(0, GROUND, VW, 3);
}
function drawBack() {                                          // 斜斜的雨＋拍子上遠方的雲閃一下
  const b = boss;
  if (b && b.pulse > .6 && b.st === 'thunder_go') { g.fillStyle = `rgba(160,190,255,${(b.pulse - .6) * .25})`; g.fillRect(0, 0, VW, GROUND); }
  g.strokeStyle = 'rgba(170,190,230,.25)'; g.lineWidth = 1.5; g.beginPath();
  for (let i = 0; i < 40; i++) {
    const x = (i * 97.3 + timer * 260) % (VW + 100) - 50, y = (i * 173 + timer * 900) % GROUND;
    g.moveTo(x, y); g.lineTo(x - 8, y + 26);
  }
  g.stroke();
}

function onDamage(b) {
  if (b.hp <= b.maxHp / 2 && b.phase === 1) {
    b.phase = 2; b.air = 0; b.strikes = null;
    setBoss('roar', 1.6); hazards = hazards.filter(h => h.type === 'wave'); SFX.roar();
  }
}
function create() {
  return { x: 1060, y: GROUND - 220, w: 130, h: 220, vx: 0, face: -1, hp: 420, maxHp: 420, phase: 1,
    st: 'intro', t: 1.2, flash: 0, last: '', crouch: 0, aF: -.6, aB: -.6, bpm: BPM.base[0], ph: 0, beatN: 0, pulse: 0, air: 0, hitT: 0 };
}
function onBeatNow(b) { if (b.exhaust > 0 || b.st === 'dead') return false; const d = Math.min(b.ph, 1 - b.ph) * beatLen(); return d < ONBEAT; }

BOSSES['thunder-drum'] = {
  deflect: dfl({ tele: ['tele_slam', 'tele_leap', 'leap_air'], atk: ['slam_go', 'leap_land'],
    rest: b => {
      b.air = 0; b.y = GROUND - b.h; setBoss('idle', .5);
      b.bpm = Math.max(BPM.base[P2() ? 1 : 0], b.bpm - BPM.deflect);
      texts.push({ x: cx(), y: b.y - 20, t: 1, m: 1, s: `鼓速 −${BPM.deflect}`, col: GOLD });
    } }),
  name: '雷鼓天王', name2: '雷鼓天王・百雷',
  create, update, updateHazards, draw, drawHazards, hzBox, onDamage,
  paintBG, drawBack, noSnow: true, band: ['#2a3054', '#0c0f22'],
  dmgMul: b => {
    let m = hot(b) ? 1.5 : 1;
    if (onBeatNow(b)) { m *= 1.25; if (!b.noteT || timer - b.noteT > .2) { b.noteT = timer; texts.push({ x: player.x + player.w / 2, y: player.y - 16, t: .5, m: .5, s: '♪', col: GOLD }); } }
    return m;
  },
  status: b => hot(b) ? `過熱！傷害 ×1.5（${Math.max(0, b.t).toFixed(1)}s）` : `鼓速 ${b.bpm} BPM（到 ${BPM.max[b.phase === 2 ? 1 : 0]} → 百雷）`,
  debug: { go: a => startAtk(a) },
  hint: b => b.phase === 2
    ? '提示：落雷是兩排雷種輪流打，每一拍往旁邊小步移到「下一拍不會打雷」的那排中間；腹鼓看鼓槌：壓低就跳、舉高別跳'
    : '提示：每一招都落在鼓點上，聽「咚」的節奏；打在拍子上傷害 ×1.25。鼓速到頂會放百雷，撐過去牠就過熱倒地'
};
})();
