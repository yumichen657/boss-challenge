// =====================================================================
// Boss：絡新婦（spider-bride）—— 第 21 關
// 上半身是穿紫色和服的女子，下半身是巨大的蜘蛛。
// 機制「蛛網」：牠會把蛛網噴在地上（一片寬 170，留 6 秒）。站在網上走路只剩 4 成速度、跳得比較低。
//   蛛網是可以打的目標（打 2 下割斷）。「絲引」時，站在網上的人會被絲線往牠那邊拉過去，接著一口咬下。
// 招式（前搖只用動作表現；每一招都從牠身上出來）：
//   蛛網彈：腹部翹起來 → 噴出兩顆（第二階段三顆）網球，落在你和你旁邊 260 的地方（被砸到會痛），變成一片蛛網
//   蛛足刺：前腳舉高 → 一步一步往你那邊刺三下（每一下前腳都會先舉起來；看腳尖在哪就退開）；可以彈刀
//   絲引：雙手抓住地上的絲線 → 站在蛛網上的人被往牠那邊拉 0.4 秒，接著一口咬下（咬牠前面 150；沒踩網就只是咬）；可以彈刀
//   垂絲落：沿著一根絲爬到天上 → 影子對準你 → 整隻掉下來砸地（走開），落地的地方留下一片蛛網
//   斷絲（第二階段）：背後張開一張大網 → 三條絲線一條一條橫掃過場地（貼地＝跳、頭上＝別跳）
// =====================================================================
(() => {
const WINDUP = { webshot: .6, stab: .5, reel: .62, drop: .6, snap: .62 };
const RECOVER = { webshot: .42, stab: .5, reel: .55, drop: .55, snap: .45 };
const CHAIN = [.7, .88];
const WEB = { w: 170, life: 6, slow: .6, hp: 2 };
const SILK = '235,230,245', VIO = '150,90,200', VENOM = '170,255,120';
const PK = () => boss.phase === 2 ? .82 : 1;
const P2 = () => boss.phase === 2;
const ATTACKS1 = ['webshot', 'stab', 'reel', 'drop'];
const ATTACKS2 = ['webshot', 'stab', 'reel', 'drop', 'snap', 'snap'];
const cx = () => boss.x + boss.w / 2;
const pcx = () => player.x + player.w / 2;
const webs = () => hazards.filter(h => h.type === 'web');
const onWeb = () => player.ground && webs().some(h => pcx() > h.x && pcx() < h.x + h.w);

function pickAttack() {
  const b = boss, list = (P2() ? ATTACKS2 : ATTACKS1).filter(a => a !== b.last && !(a === 'reel' && !webs().length));
  const F = window.__forceAtk;
  if (F && (b.fI || 0) < F.length) { b.fI = (b.fI || 0) + 1; return b.last = F[b.fI - 1]; }
  return b.last = list[Math.floor(Math.random() * list.length)];
}
function startAtk(a) {
  const b = boss; a = a || pickAttack();
  b.atk = a; b.face = pcx() > cx() ? 1 : -1;
  if (a === 'stab') { b.left = 3; b.sx = cx(); }
  if (a === 'snap') { b.seq = Math.random() < .5 ? ['lo', 'hi', 'lo'] : ['hi', 'lo', 'hi']; b.sI = 0; }
  setBoss('tele_' + a, WINDUP[a] * PK());
}
function recover(a) { setBoss('recover', RECOVER[a] * PK()); }
function addWeb(x) {
  const w = { type: 'web', x: clamp(x - WEB.w / 2, 0, VW - WEB.w), y: GROUND - 30, w: WEB.w, h: 30, hp: WEB.hp, life: WEB.life };
  hazards.push(w);
  const ws = webs(); if (ws.length > 4) ws[0].dead = true;
}

function update(dt) {
  const b = boss, p = player;
  b.flash -= dt; b.t -= dt;
  b.leg += ((b.legT ?? 0) - b.leg) * Math.min(1, dt * 14); b.legT = 0;
  b.abd += ((b.abdT ?? 0) - b.abd) * Math.min(1, dt * 10); b.abdT = 0;
  b.walk += dt * (b.st === 'walk' ? 10 : 2);
  const toP = pcx() - cx(), faceP = () => { b.face = toP > 0 ? 1 : -1; };
  if (b.st.startsWith('tele') && !b.sub) { b.sub = 1; SFX.windup(b.tMax); }

  switch (b.st) {
    case 'intro': if (b.t <= 0) setBoss('idle', .4); break;
    case 'idle': faceP(); if (b.t <= 0) setBoss('walk', rand(.15, .3)); break;
    case 'walk':
      faceP(); b.x = clamp(b.x + b.face * (Math.abs(toP) > 260 ? 1 : 0) * (P2() ? 200 : 170) * dt, 20, VW - 20 - b.w);
      if (b.t <= 0) startAtk();
      break;

    // ---- 蛛網彈 ----
    case 'tele_webshot': faceP(); b.abdT = 1; if (b.t <= 0) {
      const n = P2() ? 3 : 2, sx = cx() - b.face * 60, sy = b.y + 110, o = Math.random() < .5 ? 1 : -1;
      const xs = [pcx(), pcx() + o * 260, pcx() - o * 260].slice(0, n);
      for (const x of xs) { const tx = clamp(x, 60, VW - 60); hazards.push({ type: 'ball', x: sx, y: sy, fx: sx, fy: sy, tx, t: 0, fly: .75 }); }
      SFX.swing('n3'); recover('webshot');
    } break;

    // ---- 蛛足刺 ----
    case 'tele_stab': faceP(); b.legT = 1; if (b.t <= 0) stabNow(); break;
    case 'stab_go': {
      b.legT = -.6;
      if (b.t > .1 && hitBox(p, { x: b.stabX - 45, y: GROUND - 210, w: 90, h: 210 })) hurtPlayer(1, b.stabX);
      if (b.t <= 0) { if (b.left > 0) setBoss('stab_wind', .32 * PK()); else recover('stab'); }
      break;
    }
    case 'stab_wind': b.legT = 1; if (b.t <= 0) stabNow(); break;

    // ---- 絲引 ----
    case 'tele_reel': faceP(); b.legT = .3; b.grab = 1; if (b.t <= 0) { b.pulling = onWeb(); setBoss('reel_go', .4); SFX.dash(); } break;
    case 'reel_go':
      b.grab = 1;
      if (b.pulling) { const d = cx() - pcx(); if (Math.abs(d) > 170) p.x = clamp(p.x + Math.sign(d) * 620 * dt, 8, VW - 8 - p.w); }
      if (b.t <= 0) { b.grab = 0; setBoss('bite', .2); SFX.heavy(); shake = 10; }
      break;
    case 'bite': {
      b.legT = .5;
      if (hitBox(p, { x: b.face > 0 ? cx() : cx() - 150, y: GROUND - 200, w: 150, h: 200 })) hurtPlayer(1, cx());
      if (b.t <= 0) recover('reel');
      break;
    }

    // ---- 垂絲落 ----
    case 'tele_drop': b.legT = .8; if (b.t <= 0) { setBoss('climb', .5); b.y0 = b.y; SFX.dash(); } break;
    case 'climb': b.y = b.y0 - (b.y0 + 260) * EASE.io(1 - b.t / b.tMax); if (b.t <= 0) { b.dropX = clamp(pcx() - b.w / 2, 20, VW - 20 - b.w); setBoss('hang', .65); } break;
    case 'hang': b.x += (b.dropX - b.x) * Math.min(1, dt * 12); if (b.t <= 0) { b.x = b.dropX; setBoss('fall', .22); } break;
    case 'fall': {
      const k = 1 - b.t / b.tMax; b.y = -260 + (GROUND - b.h + 260) * k * k;
      if (k > .6 && hitBox(p, { x: b.x, y: b.y, w: b.w, h: b.h })) hurtPlayer(1, cx());
      if (b.t <= 0) { b.y = GROUND - b.h; shake = 14; SFX.slam(); dust(cx(), GROUND, 22); addWeb(cx()); setBoss('fall_land', .14); }
      break;
    }
    case 'fall_land': if (hitBox(p, { x: b.x - 30, y: GROUND - 120, w: b.w + 60, h: 120 })) hurtPlayer(1, cx()); if (b.t <= 0) recover('drop'); break;

    // ---- 斷絲 ----
    case 'tele_snap': b.legT = 1; b.weave = 1; if (b.t <= 0) { snapNow(); setBoss('snap_go', 9); } break;
    case 'snap_go': b.weave = 1; if (!hazards.some(h => h.type === 'strand')) { b.weave = 0; recover('snap'); } break;

    case 'recover': if (b.t <= 0) { if (Math.random() < CHAIN[P2() ? 1 : 0]) startAtk(); else setBoss('idle', P2() ? .15 : .3); } break;
    case 'roar':
      b.legT = 1; shake = Math.max(shake, 5);
      if (b.t < 1.3 && !b.sub2) { b.sub2 = 1; p.vx = (toP > 0 ? 1 : -1) * 520; p.vy = -300; p.ground = false; for (let i = 0; i < 3; i++) ring(cx(), b.y + 80, VIO, i * .15); }
      if (b.t <= 0) { b.sub2 = 0; setBoss('idle', .2); }
      break;
    case 'dead': b.legT = -1; if (Math.random() < .5) parts.push({ x: cx() + rand(-60, 60), y: b.y + rand(0, b.h), vx: rand(-60, 60), vy: rand(-160, -40), life: .9, max: .9, c: VIO, r: rand(2, 4) }); break;
  }
  if (!['climb', 'hang', 'fall'].includes(b.st)) b.y = GROUND - b.h;

  // 蛛網：站在網上變慢
  if (onWeb()) { p.x = clamp(p.x - p.vx * dt * WEB.slow, 8, VW - 8 - p.w); if (p.vy < 0 && !p.webJ) { p.vy *= .82; p.webJ = true; } }
  if (p.ground) p.webJ = false;
  const body = { x: b.x + 20, y: b.y + 60, w: b.w - 40, h: b.h - 60 };
  if (!['climb', 'hang', 'fall', 'dead', 'intro'].includes(b.st) && overlap(p, body) && p.dashT <= 0) {
    if (pcx() < cx()) p.x = Math.min(p.x, body.x - p.w); else p.x = Math.max(p.x, body.x + body.w);
    p.x = clamp(p.x, 8, VW - 8 - p.w);
  }
}
function stabNow() {
  const b = boss; b.left--;
  const i = 2 - b.left; b.stabX = clamp(b.sx + b.face * (150 + i * 130), 40, VW - 40);
  setBoss('stab_go', .2); SFX.swing('n2'); shake = 6; dust(b.stabX, GROUND, 8);
}
function snapNow() {
  const b = boss, lo = b.seq[b.sI] === 'lo', from = cx() < VW / 2 ? -1 : 1;
  hazards.push({ type: 'strand', lo, y: lo ? GROUND - 40 : GROUND - 180, x: from < 0 ? 0 : VW, dir: -from, sp: 1100, wait: .35 });
  b.sI++;
}

function hzBox(h) {
  if (h.type === 'ball' && h.boom > 0) return { x: h.tx - 50, y: GROUND - 80, w: 100, h: 80 };
  if (h.type === 'strand' && h.wait <= 0) return h.lo ? { x: h.x - 60, y: GROUND - 64, w: 120, h: 64 } : { x: h.x - 60, y: GROUND - 236, w: 120, h: 114 };
  return null;
}
function updateHazards(dt) {
  const b = boss;
  for (const h of hazards) {
    if (h.dead) continue;
    if (h.type === 'ball') {
      if (h.boom === undefined) {
        h.t += dt; const k = clamp(h.t / h.fly, 0, 1);
        h.x = h.fx + (h.tx - h.fx) * k; h.y = h.fy + (GROUND - 24 - h.fy) * k - 240 * 4 * k * (1 - k);
        if (k >= 1) { h.boom = .14; addWeb(h.tx); SFX.slam(); dust(h.tx, GROUND, 8); }
      } else { h.boom -= dt; if (h.boom < -.2) h.dead = true; }
    } else if (h.type === 'web') { h.life -= dt; if (h.life <= 0) h.dead = true; }
    else if (h.type === 'strand') {
      if (h.wait > 0) { h.wait -= dt; continue; }
      h.x += h.dir * h.sp * dt;
      if (h.x < -80 || h.x > VW + 80) { h.dead = true; if (b.st === 'snap_go' && b.sI < b.seq.length) snapNow(); }
    }
    const box = hzBox(h);
    if (box && hitBox(player, box)) hurtPlayer(1, h.x);
  }
  hazards = hazards.filter(h => !h.dead);
}
function targets() { return hazards.filter(h => h.type === 'web' && !h.dead); }
function targetDown(h) { h.dead = true; SFX.swing && SFX.swing('n1'); for (let i = 0; i < 8; i++) parts.push({ x: h.x + rand(0, h.w), y: GROUND - rand(0, 30), vx: rand(-120, 120), vy: rand(-200, -40), life: .6, max: .6, c: SILK, r: rand(1.5, 3) }); }

// ---------------------------------------------------------------------
// 繪圖
// ---------------------------------------------------------------------
function draw() {
  const b = boss, wf = b.flash > 0 ? '#ffffff' : null;
  if (b.st === 'dead' && b.t < 1.6) g.globalAlpha = Math.max(0, b.t / 1.6);
  if (b.st === 'climb' || b.st === 'hang' || b.st === 'fall') {                  // 垂下來的絲＋地上的影子
    g.strokeStyle = `rgba(${SILK},.8)`; g.lineWidth = 2; g.beginPath(); g.moveTo(cx(), -10); g.lineTo(cx(), b.y + 40); g.stroke();
    const tx = (b.st === 'hang' ? b.dropX : b.x) + b.w / 2, k = b.st === 'hang' ? 1 - b.t / b.tMax : b.st === 'fall' ? 1 : 0;
    if (b.st !== 'climb') { g.fillStyle = `rgba(20,10,30,${.35 + .45 * k})`; g.beginPath(); g.ellipse(tx, GROUND - 2, 90, 12, 0, 0, TAU); g.fill(); g.strokeStyle = `rgba(${SILK},${.4 + .5 * k})`; g.lineWidth = 2; g.beginPath(); g.ellipse(tx, GROUND - 2, 90, 12, 0, 0, TAU); g.stroke(); }
  }
  if (b.weave) { g.strokeStyle = `rgba(${SILK},.35)`; g.lineWidth = 1.5; for (let i = 0; i < 10; i++) { const a = i * PI / 9; g.beginPath(); g.moveTo(cx(), b.y + 40); g.lineTo(cx() + Math.cos(a) * 420 * (cx() < VW / 2 ? 1 : -1), b.y + 40 - Math.sin(a) * 300); g.stroke(); } for (let r = 80; r < 420; r += 70) { g.beginPath(); g.arc(cx(), b.y + 40, r, PI, TAU); g.stroke(); } }
  if (b.grab) for (const w of webs()) { g.strokeStyle = `rgba(${SILK},.7)`; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx() + b.face * 30, b.y + 90); g.lineTo(w.x + w.w / 2, GROUND - 6); g.stroke(); }
  const tele = b.st.startsWith('tele'), k = tele ? clamp(1 - b.t / b.tMax, 0, 1) : 0;
  g.save(); g.translate(cx(), b.y + b.h); g.scale(b.face, 1);
  // 蜘蛛腳（八隻）
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
    const front = i === 0 && s > 0, lift = front ? b.leg : 0, ph = Math.sin(b.walk + i * 1.3 + (s > 0 ? 0 : 1.5)) * 6;
    const hx = s * (10 + i * 12), hy = -90, kx = s * (60 + i * 26), ky = -140 - lift * 60 + ph, fx = s * (80 + i * 34) + (front ? lift * 30 : 0), fy = front && lift < 0 ? -10 : -lift * 40;
    g.strokeStyle = wf || '#7a5a98'; g.lineWidth = 7 - i; g.lineCap = 'round'; g.beginPath(); g.moveTo(hx, hy); g.lineTo(kx, ky); g.lineTo(fx, fy); g.stroke();
    if (front) { g.strokeStyle = wf || '#c8b0e0'; g.lineWidth = 3; g.beginPath(); g.moveTo(kx + (fx - kx) * .7, ky + (fy - ky) * .7); g.lineTo(fx, fy); g.stroke(); }
  }
  // 腹部（花紋）
  g.save(); g.translate(-50, -96); g.rotate(-.3 - b.abd * .5);
  g.fillStyle = wf || '#3a2050'; g.beginPath(); g.ellipse(-30, 0, 56, 40, 0, 0, TAU); g.fill();
  g.fillStyle = wf || '#e8c040'; g.beginPath(); g.ellipse(-30, -6, 20, 8, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(-46, 14, 12, 6, .3, 0, TAU); g.fill();
  if (b.abd > .3) glowDot(-80, 0, 30, [[0, SILK, .6 * b.abd], [1, SILK, 0]]);
  g.restore();
  // 上半身（紫色和服的女子）
  g.fillStyle = wf || '#6a3a90'; g.beginPath(); g.moveTo(-24, -96); g.lineTo(-20, -170); g.lineTo(20, -170); g.lineTo(24, -96); g.closePath(); g.fill();
  g.fillStyle = wf || '#e8c040'; g.fillRect(-22, -126, 44, 7);
  g.fillStyle = wf || '#f2e8ee'; g.beginPath(); g.ellipse(4, -186, 15, 17, 0, 0, TAU); g.fill();
  g.fillStyle = '#120c18'; g.beginPath(); g.ellipse(-2, -196, 20, 14, -.2, PI, TAU); g.fill(); g.beginPath(); g.moveTo(-16, -190); g.quadraticCurveTo(-26, -150, -18, -120); g.lineTo(-8, -160); g.fill();
  for (let i = 0; i < 4; i++) { g.fillStyle = `rgba(200,40,60,${.7 + .3 * k})`; g.beginPath(); g.arc(-2 + (i % 2) * 14, -190 + Math.floor(i / 2) * 6, 2.2, 0, TAU); g.fill(); }   // 四隻紅眼
  g.strokeStyle = wf || '#f2e8ee'; g.lineWidth = 6; g.beginPath(); g.moveTo(14, -160); g.lineTo(34 + b.grab * 10, -130 + b.grab * 20); g.stroke();
  g.restore(); g.globalAlpha = 1;
}
function drawHazards() {
  for (const h of hazards) {
    if (h.type === 'web') {
      const a = Math.min(1, h.life / .6), x = h.x, w = h.w;
      g.strokeStyle = `rgba(${SILK},${.65 * a})`; g.lineWidth = 1.5; g.beginPath();
      for (let i = 0; i <= 6; i++) { g.moveTo(x + w / 2, GROUND - 4); g.lineTo(x + i * w / 6, GROUND - 30 + Math.abs(i - 3) * 8); }
      for (let r = 1; r <= 3; r++) { g.moveTo(x + w / 2 - r * w / 7, GROUND - 4); g.quadraticCurveTo(x + w / 2, GROUND - 4 - r * 9, x + w / 2 + r * w / 7, GROUND - 4); }
      g.stroke();
      if (h.hp < WEB.hp) { g.strokeStyle = `rgba(${VIO},.8)`; g.strokeRect(x, GROUND - 34, w, 34); }
    } else if (h.type === 'ball') {
      if (h.boom === undefined) { const k = clamp(h.t / h.fly, 0, 1); g.fillStyle = `rgba(20,10,30,${.2 + .35 * k})`; g.beginPath(); g.ellipse(h.tx, GROUND - 2, 50, 8, 0, 0, TAU); g.fill(); g.fillStyle = `rgba(${SILK},.95)`; g.beginPath(); g.arc(h.x, h.y, 20, 0, TAU); g.fill(); g.strokeStyle = `rgba(${VIO},.8)`; g.lineWidth = 2; g.beginPath(); g.arc(h.x, h.y, 20, 0, TAU); g.moveTo(h.x - 20, h.y); g.lineTo(h.x + 20, h.y); g.moveTo(h.x, h.y - 20); g.lineTo(h.x, h.y + 20); g.stroke(); }
      else { const a = clamp((h.boom + .2) / .34, 0, 1); g.fillStyle = `rgba(${SILK},${.6 * a})`; g.beginPath(); g.ellipse(h.tx, GROUND - 30, 50 * (1.4 - .4 * a), 40, 0, 0, TAU); g.fill(); }
    } else if (h.type === 'strand') {                       // 斷絲：一條繃緊的白絲橫掃過來
      const y = h.y, a = h.wait > 0 ? .3 + .5 * (1 - h.wait / .35) : 1;
      g.strokeStyle = `rgba(${SILK},${a})`; g.lineWidth = h.wait > 0 ? 2 : 4;
      g.beginPath(); g.moveTo(h.x - 60 * h.dir, y - 30); g.lineTo(h.x, y); g.lineTo(h.x - 60 * h.dir, y + 30); g.stroke();
      if (h.wait <= 0) { g.strokeStyle = `rgba(${VIO},.6)`; g.lineWidth = 2; g.beginPath(); g.moveTo(h.dir > 0 ? 0 : VW, y); g.lineTo(h.x, y); g.stroke(); }
      else { g.setLineDash([6, 8]); g.strokeStyle = `rgba(${SILK},${.3 * a})`; g.beginPath(); g.moveTo(0, y); g.lineTo(VW, y); g.stroke(); g.setLineDash([]); }
    }
  }
}

function paintBG(c) {                                         // 廢棄的神社深處：掛滿蛛網的鳥居、紫色的霧、紅燈籠
  let gr = c.createLinearGradient(0, 0, 0, GROUND);
  gr.addColorStop(0, '#0e0814'); gr.addColorStop(.6, '#24142e'); gr.addColorStop(1, '#3e2448');
  c.fillStyle = gr; c.fillRect(0, 0, VW, VH);
  c.strokeStyle = 'rgba(220,210,235,.12)'; c.lineWidth = 1.2;                         // 背景的大蛛網
  for (const [x0, y0, R] of [[0, 0, 420], [VW, 60, 360]]) { for (let i = 0; i < 9; i++) { const a = (x0 ? PI / 2 : 0) + i * PI / 16; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 + Math.cos(a) * R * (x0 ? -1 : 1), y0 + Math.sin(a) * R); c.stroke(); } for (let r = 60; r < R; r += 55) { c.beginPath(); c.arc(x0, y0, r, x0 ? PI / 2 : 0, x0 ? PI : PI / 2); c.stroke(); } }
  c.fillStyle = 'rgba(80,20,30,.75)'; const tx = 980; c.fillRect(tx - 80, 540, 14, 200); c.fillRect(tx + 66, 540, 14, 200); c.fillRect(tx - 110, 526, 220, 14);
  c.fillStyle = 'rgba(200,50,60,.6)'; for (const x of [300, 520, 1240]) { c.beginPath(); c.ellipse(x, 470, 14, 20, 0, 0, TAU); c.fill(); }
  gr = c.createLinearGradient(0, GROUND, 0, VH); gr.addColorStop(0, '#2e1e36'); gr.addColorStop(1, '#0c0810');
  c.fillStyle = gr; c.fillRect(0, GROUND, VW, VH - GROUND);
  c.fillStyle = 'rgba(200,170,230,.25)'; c.fillRect(0, GROUND, VW, 3);
}

function onDamage(b) {
  if (b.hp <= b.maxHp / 2 && b.phase === 1 && !['climb', 'hang', 'fall'].includes(b.st)) { b.phase = 2; b.grab = 0; b.weave = 0; setBoss('roar', 1.6); hazards = hazards.filter(h => h.type === 'web'); SFX.roar(); }
}
function create() {
  return { x: 1000, y: GROUND - 200, w: 150, h: 200, face: -1, hp: 380, maxHp: 380, phase: 1,
    st: 'intro', t: 1.2, flash: 0, last: '', leg: 0, abd: 0, walk: 0, grab: 0, weave: 0 };
}

BOSSES['spider-bride'] = {
  deflect: dfl({ tele: ['tele_stab', 'stab_wind', 'tele_reel', 'reel_go'], atk: ['stab_go', 'bite'], rest: b => { b.grab = 0; setBoss('idle', .5); } }),
  name: '絡新婦', name2: '絡新婦・千絲',
  create, update, updateHazards, draw, drawHazards, hzBox, onDamage, targets, targetDown,
  paintBG, noSnow: true, band: ['#2e1e36', '#0c0810'],
  immune: b => b.st === 'climb' || b.st === 'hang',
  status: b => `地上的蛛網 ${webs().length} 片（踩到變慢；打 2 下割斷）${onWeb() ? '｜你在網上！' : ''}`,
  debug: { go: a => startAtk(a) },
  hint: b => b.phase === 2
    ? '提示：斷絲一條一條掃過來，先看虛線在哪個高度：貼地就跳、頭上就別跳；別站在網上等絲引'
    : '提示：蛛網踩到會變慢，打 2 下就割斷；牠抓住絲線時趕快離開網子，不然會被拉過去咬'
};
})();
