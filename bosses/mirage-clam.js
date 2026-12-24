// =====================================================================
// Boss：蜃（mirage-clam）—— 第 23 關
// 海邊一隻巨大的蛤蜊，殼裡含著一顆發光的珍珠，吐出來的蜃氣會變成海市蜃樓。
// 機制「幻影」：每一招都會跟著假的幻影一起出現 —— 從半透明、會晃動的「幻蜃」身上出來。
//   真的：顏色實心、地上有影子；假的：半透明、一閃一閃、沒有影子，碰到也不會痛。
//   第一階段每招一個幻影，第二階段兩個。看清楚哪個是真的，只躲真的就好。
// 招式（前搖只用動作表現；每一招都從牠身上或幻蜃身上出來）：
//   珠彈：殼張開、珍珠發亮 → 珍珠吐出來，一跳一跳地滾向你（低的時候跳過去）；幻蜃也吐假的
//   潮柱：殼裡冒泡 → 你腳下和你兩邊 300 冒出泡泡，0.7 秒後噴出水柱（走開）；假的泡泡夾在中間
//   合殼震：殼大大張開 → 用力合上，水波往兩邊跑（跳）；幻蜃在別的地方也合殼
//   夾擊：殼張開往你那邊跳 → 合上夾住（看殼落在哪）；可以彈刀
//   幻海（第二階段）：兩個幻蜃出現在你兩邊，一個是真的（實心、有影子）、一個是假的，都往你夾過來
// =====================================================================
(() => {
const WINDUP = { pearl: .6, geyser: .55, clap: .62, clamp: .55, mirror: .7 };
const RECOVER = { pearl: .45, geyser: .42, clap: .45, clamp: .55, mirror: .5 };
const CHAIN = [.72, .9];
const PEARL = '255,245,230', SEA = '120,200,230', MIRA = '200,170,255';
const PK = () => boss.phase === 2 ? .82 : 1;
const P2 = () => boss.phase === 2;
const NF = () => P2() ? 2 : 1;
const ATTACKS1 = ['pearl', 'geyser', 'clap', 'clamp'];
const ATTACKS2 = ['pearl', 'geyser', 'clap', 'clamp', 'mirror', 'mirror'];
const cx = () => boss.x + boss.w / 2;
const pcx = () => player.x + player.w / 2;

function pickAttack() {
  const b = boss, list = (P2() ? ATTACKS2 : ATTACKS1).filter(a => a !== b.last);
  const F = window.__forceAtk;
  if (F && (b.fI || 0) < F.length) { b.fI = (b.fI || 0) + 1; return b.last = F[b.fI - 1]; }
  return b.last = list[Math.floor(Math.random() * list.length)];
}
function ghostXs() {                                           // 幻蜃的位置：離本體和你都有一段距離
  const out = [], b = boss;
  for (let i = 0; i < NF(); i++) { let x, k = 0; do { x = rand(120, VW - 120); k++; } while (k < 30 && (Math.abs(x - cx()) < 260 || out.some(o => Math.abs(o - x) < 240))); out.push(x); }
  return out;
}
function startAtk(a) {
  const b = boss; a = a || pickAttack();
  b.atk = a; b.face = pcx() > cx() ? 1 : -1;
  b.ghosts = a === 'clamp' || a === 'mirror' ? [] : ghostXs().map(x => ({ x, a: 0 }));
  setBoss('tele_' + a, WINDUP[a] * PK());
}
function recover(a) { setBoss('recover', RECOVER[a] * PK()); }

function update(dt) {
  const b = boss, p = player;
  b.flash -= dt; b.t -= dt;
  b.open += ((b.openT ?? .15) - b.open) * Math.min(1, dt * 12); b.openT = .15;
  if (b.ghosts) for (const gh of b.ghosts) gh.a = Math.min(1, gh.a + dt * 3);
  const toP = pcx() - cx(), faceP = () => { b.face = toP > 0 ? 1 : -1; };
  if (b.st.startsWith('tele') && !b.sub) { b.sub = 1; SFX.windup(b.tMax); }

  switch (b.st) {
    case 'intro': if (b.t <= 0) setBoss('idle', .4); break;
    case 'idle': faceP(); if (b.t <= 0) setBoss('walk', rand(.2, .4)); break;
    case 'walk':
      faceP(); b.x = clamp(b.x + b.face * (Math.abs(toP) > 300 ? 1 : 0) * 110 * dt, 20, VW - 20 - b.w);
      if (b.t <= 0) startAtk();
      break;

    // ---- 珠彈 ----
    case 'tele_pearl': faceP(); b.openT = .8; if (b.t <= 0) {
      hazards.push({ type: 'pearl', x: cx() + b.face * 60, dir: b.face, ph: 0, fake: false });
      for (const gh of b.ghosts) hazards.push({ type: 'pearl', x: gh.x, dir: pcx() > gh.x ? 1 : -1, ph: rand(0, 1), fake: true });
      SFX.swing('n3'); setBoss('pearl_go', 9);
    } break;
    case 'pearl_go': b.openT = .5; if (!hazards.some(h => h.type === 'pearl' && !h.fake)) { hazards = hazards.filter(h => h.type !== 'pearl'); b.ghosts = []; recover('pearl'); } break;

    // ---- 潮柱 ----
    case 'tele_geyser': b.openT = .4; if (b.t <= 0) {
      const c = clamp(pcx(), 60, VW - 60);
      for (const d of [-300, 0, 300]) { const x = c + d; if (x > 30 && x < VW - 30) hazards.push({ type: 'geyser', x, t: 0, warn: .7, fake: false }); }
      for (let i = 0; i < NF(); i++) { const d = (i ? -150 : 150) * (Math.random() < .5 ? 1 : -1), x = c + d; if (x > 30 && x < VW - 30) hazards.push({ type: 'geyser', x, t: 0, warn: .7, fake: true }); }
      SFX.charge && SFX.charge(); b.ghosts = []; recover('geyser');
    } break;

    // ---- 合殼震 ----
    case 'tele_clap': b.openT = 1.2; if (b.t <= 0) {
      shake = 12; SFX.slam(); dust(cx(), GROUND, 16); b.open = 0;
      for (const d of [-1, 1]) hazards.push({ type: 'wave', x: cx() + d * 100, dir: d, sp: P2() ? 600 : 560, fake: false });
      for (const gh of b.ghosts) for (const d of [-1, 1]) hazards.push({ type: 'wave', x: gh.x + d * 100, dir: d, sp: rand(480, 640), fake: true });
      setBoss('clap_rec', .35);
    } break;
    case 'clap_rec': if (b.t <= 0) { b.ghosts = []; recover('clap'); } break;

    // ---- 夾擊 ----
    case 'tele_clamp': faceP(); b.openT = 1; if (b.t <= 0) { b.lx0 = b.x; b.lx1 = clamp(pcx() - b.w / 2, 20, VW - 20 - b.w); setBoss('clamp_air', .5); SFX.dash(); } break;
    case 'clamp_air': {
      const k = clamp(1 - b.t / b.tMax, 0, 1); b.openT = 1.1;
      b.x = b.lx0 + (b.lx1 - b.lx0) * k; b.air = 220 * 4 * k * (1 - k);
      if (b.t <= 0) { b.air = 0; setBoss('clamp_shut', .16); SFX.heavy(); shake = 12; dust(cx(), GROUND, 16); }
      break;
    }
    case 'clamp_shut': b.openT = 0; b.open = 0; if (hitBox(p, { x: b.x - 20, y: GROUND - 150, w: b.w + 40, h: 150 })) hurtPlayer(1, cx()); if (b.t <= 0) recover('clamp'); break;

    // ---- 幻海 ----
    case 'tele_mirror': b.openT = 1; if (b.t <= 0) {
      const real = Math.random() < .5 ? 1 : -1, c = clamp(pcx(), 300, VW - 300);
      for (const s of [-1, 1]) hazards.push({ type: 'gclam', x: c + s * 300, dir: -s, t: 0, warn: .8, fake: s !== real, tx: c });
      SFX.blink(); setBoss('mirror_go', 9);
    } break;
    case 'mirror_go': b.openT = .5; if (!hazards.some(h => h.type === 'gclam')) recover('mirror'); break;

    case 'recover': if (b.t <= 0) { if (Math.random() < CHAIN[P2() ? 1 : 0]) startAtk(); else setBoss('idle', P2() ? .15 : .3); } break;
    case 'roar':
      b.openT = 1.2; shake = Math.max(shake, 5);
      if (b.t < 1.3 && !b.sub2) { b.sub2 = 1; p.vx = (toP > 0 ? 1 : -1) * 520; p.vy = -300; p.ground = false; for (let i = 0; i < 3; i++) ring(cx(), b.y + 60, MIRA, i * .15); }
      if (b.t <= 0) { b.sub2 = 0; setBoss('idle', .2); }
      break;
    case 'dead': b.openT = 1; if (Math.random() < .5) parts.push({ x: cx() + rand(-80, 80), y: b.y + rand(0, b.h), vx: rand(-60, 60), vy: rand(-160, -40), life: .9, max: .9, c: SEA, r: rand(2, 4) }); break;
  }
  b.y = GROUND - b.h - (b.air || 0);
  const body = { x: b.x + 20, y: b.y + 30, w: b.w - 40, h: b.h - 30 };
  if (!b.air && overlap(p, body) && !['dead', 'intro', 'clamp_shut'].includes(b.st) && p.dashT <= 0) {
    if (pcx() < cx()) p.x = Math.min(p.x, body.x - p.w); else p.x = Math.max(p.x, body.x + body.w);
    p.x = clamp(p.x, 8, VW - 8 - p.w);
  }
}

function pearlY(h) { const k = h.ph % 1; return GROUND - 34 - 110 * 4 * k * (1 - k); }   // 一跳一跳：k 在 0 附近＝貼地
function hzBox(h) {
  if (h.fake) return null;
  if (h.type === 'pearl') { const y = pearlY(h); return { x: h.x - 30, y: y - 30, w: 60, h: 60 }; }
  if (h.type === 'geyser' && h.act > 0) return { x: h.x - 60, y: GROUND - 260, w: 120, h: 260 };
  if (h.type === 'wave') return { x: h.x - 24, y: GROUND - 54, w: 48, h: 54 };
  if (h.type === 'gclam' && h.ph === 'shut') return { x: h.x - 90, y: GROUND - 140, w: 180, h: 140 };
  return null;
}
function updateHazards(dt) {
  for (const h of hazards) {
    if (h.dead) continue;
    if (h.type === 'pearl') {
      h.x += h.dir * 500 * dt; h.ph += dt / .62;
      if (h.ph % 1 < dt / .62 && !h.fake) { SFX.slam(); dust(h.x, GROUND, 6); }
      if (h.x < -60 || h.x > VW + 60) h.dead = true;
    } else if (h.type === 'geyser') {
      h.t += dt; if (h.t >= h.warn && h.act === undefined) { h.act = .2; if (!h.fake) { SFX.heavy(); shake = Math.max(shake, 6); } }
      if (h.act !== undefined) { h.act -= dt; if (h.act < -.35) h.dead = true; }
    } else if (h.type === 'wave') {
      h.x += h.dir * h.sp * dt; if (h.x < -60 || h.x > VW + 60) h.dead = true;
    } else if (h.type === 'gclam') {                           // 幻海的幻蜃：先浮出來，再跳向你合上
      h.t += dt;
      if (!h.ph && h.t >= h.warn) { h.ph = 'jump'; h.t = 0; h.x0 = h.x; }
      if (h.ph === 'jump') { const k = Math.min(1, h.t / .45); h.x = h.x0 + (h.tx + h.dir * -40 - h.x0) * k; h.air = 200 * 4 * k * (1 - k); if (k >= 1) { h.ph = 'shut'; h.t = 0; h.air = 0; if (!h.fake) { SFX.heavy(); shake = Math.max(shake, 10); } } }
      else if (h.ph === 'shut' && h.t > .16) { h.ph = 'fade'; h.t = 0; }
      else if (h.ph === 'fade' && h.t > .4) h.dead = true;
    }
    const box = hzBox(h);
    if (box && hitBox(player, box)) hurtPlayer(1, h.x);
  }
  hazards = hazards.filter(h => !h.dead);
}

// ---------------------------------------------------------------------
// 繪圖
// ---------------------------------------------------------------------
function drawClam(x, y, w, h, open, fake, wf) {               // 蛤蜊：下殼＋往上掀的上殼＋珍珠
  const a = fake ? .35 + .15 * Math.sin(timer * 14 + x) : 1;
  g.save(); g.globalAlpha *= a;
  if (!fake) { g.fillStyle = 'rgba(10,20,30,.35)'; g.beginPath(); g.ellipse(x, GROUND - 2, w * .55, 12, 0, 0, TAU); g.fill(); }
  const base = fake ? `rgb(${MIRA})` : (wf || '#d8b8a0'), top = fake ? `rgb(${MIRA})` : (wf || '#e8cdb8');
  g.fillStyle = base; g.beginPath(); g.ellipse(x, y, w / 2, h * .42, 0, 0, PI); g.closePath(); g.fill();          // 下殼（碗狀）
  if (!fake) { g.strokeStyle = 'rgba(120,80,60,.45)'; g.lineWidth = 3; for (let i = 1; i < 8; i++) { const a = i / 8 * PI; g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + Math.cos(a) * w / 2, y + Math.sin(a) * h * .42); g.stroke(); } }
  if (open > .2) { glowDot(x, y - 10, 46, [[0, PEARL, .8], [1, PEARL, 0]]); g.fillStyle = fake ? `rgba(${PEARL},.6)` : `rgb(${PEARL})`; g.beginPath(); g.arc(x, y - 14, 18, 0, TAU); g.fill(); }
  g.save(); g.translate(x + w / 2, y); g.rotate(open * .9);                                   // 上殼：以後面的鉸鏈為軸往上掀
  g.fillStyle = top; g.beginPath(); g.ellipse(-w / 2, 0, w / 2, h * .5, 0, PI, TAU); g.closePath(); g.fill();
  if (!fake) { g.strokeStyle = 'rgba(120,80,60,.5)'; g.lineWidth = 3; for (let i = 1; i < 8; i++) { const a = PI + i / 8 * PI; g.beginPath(); g.moveTo(0, 0); g.lineTo(-w / 2 + Math.cos(a) * w / 2, Math.sin(a) * h * .5); g.stroke(); } g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; g.beginPath(); g.ellipse(-w / 2, 0, w / 2 - 6, h * .5 - 6, 0, PI * 1.15, PI * 1.6); g.stroke(); }
  g.restore();
  g.restore();
}
function draw() {
  const b = boss, wf = b.flash > 0 ? '#ffffff' : null;
  if (b.st === 'dead' && b.t < 1.6) g.globalAlpha = Math.max(0, b.t / 1.6);
  if (b.st === 'clamp_air') { const x = b.lx1 + b.w / 2; g.fillStyle = 'rgba(10,20,30,.4)'; g.beginPath(); g.ellipse(x, GROUND - 2, b.w * .6, 13, 0, 0, TAU); g.fill(); }
  if (b.ghosts) for (const gh of b.ghosts) { g.globalAlpha = gh.a; drawClam(gh.x, GROUND - 46, b.w, b.h, b.open, true); g.globalAlpha = 1; }
  drawClam(cx(), b.y + b.h - 46, b.w, b.h, b.open, false, wf);
  if (b.st === 'tele_geyser') for (let i = 0; i < 4; i++) { const yy = b.y + b.h - 60 - ((timer * 120 + i * 30) % 120); g.fillStyle = `rgba(${SEA},.6)`; g.beginPath(); g.arc(cx() + Math.sin(i * 2 + timer * 4) * 20, yy, 5, 0, TAU); g.fill(); }
  g.globalAlpha = 1;
}
function drawHazards() {
  const b = boss;
  for (const h of hazards) {
    const fa = h.fake ? .38 + .18 * Math.sin(timer * 14 + h.x * .1) : 1;
    g.save(); g.globalAlpha = fa;
    if (h.type === 'pearl') {
      const y = pearlY(h);
      if (!h.fake) { g.fillStyle = 'rgba(10,20,30,.4)'; g.beginPath(); g.ellipse(h.x, GROUND - 2, 30, 7, 0, 0, TAU); g.fill(); }
      glowDot(h.x, y, 50, [[0, h.fake ? MIRA : PEARL, .7], [1, PEARL, 0]]);
      g.fillStyle = h.fake ? `rgb(${MIRA})` : `rgb(${PEARL})`; g.beginPath(); g.arc(h.x, y, 28, 0, TAU); g.fill();
      if (!h.fake) { g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(h.x - 9, y - 9, 8, 0, TAU); g.fill(); }
    } else if (h.type === 'geyser') {
      if (h.act === undefined) {
        const k = h.t / h.warn;
        if (!h.fake) { g.fillStyle = `rgba(10,30,50,${.25 + .3 * k})`; g.beginPath(); g.ellipse(h.x, GROUND - 2, 60, 10, 0, 0, TAU); g.fill(); }
        g.fillStyle = h.fake ? `rgba(${MIRA},.8)` : `rgba(${SEA},.95)`; for (let i = 0; i < 5; i++) { const bx = h.x + (i - 2) * 22, by = GROUND - 6 - ((timer * 90 + i * 17) % (20 + 40 * k)); g.beginPath(); g.arc(bx, by, 4 + 3 * k, 0, TAU); g.fill(); }
      } else {
        const a = clamp((h.act + .35) / .55, 0, 1);
        g.fillStyle = h.fake ? `rgba(${MIRA},${.6 * a})` : `rgba(${SEA},${.9 * a})`; g.fillRect(h.x - 50, GROUND - 260 * a, 100, 260 * a);
        g.fillStyle = `rgba(255,255,255,${.7 * a})`; g.fillRect(h.x - 16, GROUND - 260 * a, 32, 260 * a);
      }
    } else if (h.type === 'wave') {
      g.fillStyle = h.fake ? `rgb(${MIRA})` : `rgba(${SEA},.95)`; g.beginPath(); g.moveTo(h.x - 26, GROUND); g.quadraticCurveTo(h.x - 4, GROUND - 70, h.x + h.dir * 20, GROUND - 48); g.quadraticCurveTo(h.x + h.dir * 8, GROUND - 20, h.x + 26, GROUND); g.fill();
      if (!h.fake) { g.fillStyle = 'rgba(10,30,50,.3)'; g.fillRect(h.x - 26, GROUND - 3, 52, 3); }
    } else if (h.type === 'gclam') {
      const y = GROUND - 46 - (h.air || 0), open = h.ph === 'shut' || h.ph === 'fade' ? 0 : 1;
      g.globalAlpha = h.ph === 'fade' ? (1 - h.t / .4) * fa : Math.min(1, h.t * 3 + (h.ph ? 1 : 0)) * fa;
      drawClam(h.x, y, b.w * .8, b.h * .8, open, h.fake);
    }
    g.restore();
  }
}

function paintBG(c) {                                         // 黃昏的海邊：遠方海面上浮著一座海市蜃樓的宮殿
  let gr = c.createLinearGradient(0, 0, 0, GROUND);
  gr.addColorStop(0, '#2a2050'); gr.addColorStop(.55, '#c87a7a'); gr.addColorStop(.75, '#f0c090'); gr.addColorStop(1, '#5a90a8');
  c.fillStyle = gr; c.fillRect(0, 0, VW, VH);
  c.fillStyle = 'rgba(255,230,200,.25)';                                          // 海市蜃樓的宮殿（半透明）
  const px = 900; c.fillRect(px - 200, 420, 400, 80); c.beginPath(); c.moveTo(px - 240, 420); c.lineTo(px, 340); c.lineTo(px + 240, 420); c.fill();
  c.fillRect(px - 120, 300, 240, 60); c.beginPath(); c.moveTo(px - 150, 300); c.lineTo(px, 240); c.lineTo(px + 150, 300); c.fill();
  c.fillStyle = 'rgba(60,110,140,.9)'; c.fillRect(0, 540, VW, 200);                 // 海
  c.strokeStyle = 'rgba(255,220,180,.35)'; c.lineWidth = 2; for (let i = 0; i < 12; i++) { const y = 560 + i * 14; c.beginPath(); c.moveTo((i * 137) % VW, y); c.lineTo((i * 137) % VW + 120, y); c.stroke(); }
  gr = c.createLinearGradient(0, GROUND, 0, VH); gr.addColorStop(0, '#d8c8a0'); gr.addColorStop(1, '#7a6a50');
  c.fillStyle = gr; c.fillRect(0, GROUND, VW, VH - GROUND);
  c.fillStyle = 'rgba(255,250,230,.5)'; c.fillRect(0, GROUND, VW, 3);
}

function onDamage(b) {
  if (b.hp <= b.maxHp / 2 && b.phase === 1) { b.phase = 2; b.air = 0; b.ghosts = []; setBoss('roar', 1.6); hazards = []; SFX.roar(); }
}
function create() {
  return { x: 1000, y: GROUND - 140, w: 220, h: 140, face: -1, hp: 380, maxHp: 380, phase: 1,
    st: 'intro', t: 1.2, flash: 0, last: '', open: .15, air: 0, ghosts: [] };
}

BOSSES['mirage-clam'] = {
  deflect: dfl({ tele: ['tele_clamp', 'clamp_air'], atk: ['clamp_shut'], rest: b => { b.air = 0; setBoss('idle', .5); } }),
  name: '蜃', name2: '蜃・幻海',
  create, update, updateHazards, draw, drawHazards, hzBox, onDamage,
  paintBG, noSnow: true, band: ['#d8c8a0', '#7a6a50'],
  status: b => `幻影：每招 ${NF()} 個（半透明、一閃一閃、沒有影子的是假的）`,
  debug: { go: a => startAtk(a) },
  hint: b => b.phase === 2
    ? '提示：幻海的兩個幻蜃只有一個是真的——實心、地上有影子的那個才會夾到你'
    : '提示：半透明、一閃一閃、沒有影子的都是假的，碰到不會痛；只躲實心、有影子的'
};
})();
