// =====================================================================
// Boss：炎獄蠍（第 5 關）
// 住在火山洞裡的巨大黑曜石蠍子。前搖全部用動作表現（沒有文字、沒有輔助線）：
//   尾針突刺：尾巴往後高高捲起、尾針一直抖 → 朝你刺過來（刺到地上會卡住一下：輸出時機）
//   雙鉗橫掃：兩隻鉗子張開舉高、身體往後縮 → 往前猛衝、鉗子貼地剪過去（要跳）
//   鑽地：身體左右抖、一直挖土 → 鑽進地下，地面隆起的土堆會追著你 → 土堆停下、裂縫發光 → 從下面衝出來
//   熔岩噴吐：尾巴直直舉起、尾針越來越亮 → 往上噴出好幾團岩漿，落地變成岩漿池（平台擋得住）
//   反擊甩尾：沒有破綻的時候一直砍牠 → 身體一縮、尾巴往後一甩 → 貼地掃一圈（要跳或衝刺躲開）
//   第二階段（剩一半）「熔核」：外殼的裂縫發出橘光；多一招「岩柱」（前腳抬起、重重踩下 → 左右兩邊一根接一根冒出岩漿柱），
//   尾針會連刺兩次、鑽地會連續衝出來兩次
// 所有狀態都存在 boss 和 hazards 裡（錄影工具才能存檔／讀檔）
// =====================================================================
(() => {
const HP = 240;
const LAVA = '255,120,40', EMBER = '255,190,90', HOT = '255,230,160';
const W1 = { stab: .66, sweep: .58, burrow: .6, spit: .62, pillar: .62 };   // 前搖秒數（難度以劍鬼為標準）
const P2 = () => boss.phase === 2, K = () => P2() ? .8 : 1;
const cx = () => boss.x + boss.w / 2;
const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2;

function create() {
  return { x: 1040, y: GROUND - 96, w: 200, h: 96, vx: 0, face: -1, hp: HP, maxHp: HP, phase: 1,
    st: 'intro', t: 1.2, tMax: 1.2, flash: 0, last: '', walkPh: 0, lean: 0, claw: 0, rear: 0, sink: 0, glow: 0, heat: 0, shakeX: 0,
    tip: { x: 1040, y: GROUND - 300 }, straight: 0, combo: 0, mx: 0, rise: 0 };
}
function faceP() { boss.face = pcx() > cx() ? 1 : -1; }
function startAttack() {                                     // 出招：一次會連出好幾招（chain＝後面還要接幾招）
  const a = pickAttack(); boss.move = a; boss.combo = P2() && (a === 'stab' || a === 'burrow') ? 1 : 0; faceP(); setBoss('tele_' + a, W1[a] * K());
}
function pickAttack() {
  const list = (P2() ? ['stab', 'sweep', 'burrow', 'spit', 'pillar', 'stab', 'pillar'] : ['stab', 'sweep', 'burrow', 'spit', 'stab']).filter(a => a !== boss.last);
  const a = list[Math.floor(rand(0, list.length))]; boss.last = a; return a;
}
// 尾巴：從身體後面接出去的一條曲線（二次貝茲曲線），尾端是尾針
function tailBase(b = boss) { return [b.x + b.w / 2 - b.face * 78, b.y + 26 + b.sink * 320]; }
function tailCtrl(b = boss) {
  const [bx, by] = tailBase(b), tx = b.tip.x, ty = b.tip.y;
  const curvedX = (bx + tx) / 2 - b.face * 40, curvedY = Math.min(by, ty) - 90;
  return [curvedX + ((bx + tx) / 2 - curvedX) * b.straight, curvedY + ((by + ty) / 2 - curvedY) * b.straight];
}
function tailPt(t, b = boss) {
  const [x0, y0] = tailBase(b), [x1, y1] = tailCtrl(b), x2 = b.tip.x, y2 = b.tip.y, u = 1 - t;
  return [u * u * x0 + 2 * u * t * x1 + t * t * x2, u * u * y0 + 2 * u * t * y1 + t * t * y2];
}
function restTip(b = boss) { return [b.x + b.w / 2 + b.face * 26, b.y - 104 + Math.sin(b.walkPh * .5) * 6 + b.sink * 320]; }
function moveTip(tx, ty, k) { const b = boss; b.tip.x += (tx - b.tip.x) * k; b.tip.y += (ty - b.tip.y) * k; }

// ---------------------------------------------------------------------
// 更新
// ---------------------------------------------------------------------
function update(dt) {
  const b = boss, p = player, ease = 1 - Math.exp(-dt * 10);
  b.flash -= dt; b.t -= dt; b.shakeX = 0; b.hitN = Math.max(0, (b.hitN || 0) - dt * .8);   // 反擊計數會慢慢消掉
  if (P2()) b.heat = Math.min(1, b.heat + dt);
  let lean = 0, claw = 0, rear = 0, glow = 0, straight = 0, tipGoal = restTip();
  const k = b.tMax ? clamp(1 - b.t / b.tMax, 0, 1) : 1;

  switch (b.st) {
    case 'intro': if (b.t <= 0) setBoss('idle', .5); break;
    case 'idle': faceP(); if (b.t <= 0) setBoss('walk', rand(.15, .35) * K()); break;
    case 'walk': {
      faceP(); const d = Math.abs(pcx() - cx());
      if (d > 170) { b.x += b.face * (P2() ? 105 : 80) * dt; b.walkPh += dt * 9; }
      b.x = clamp(b.x, 20, VW - 20 - b.w);
      if (b.t <= 0) { b.chain = P2() ? (Math.random() < .5 ? 3 : 2) : Math.random() < .6 ? 2 : 1; startAttack(); }
      break;
    }
    // ---- 尾針突刺 ----
    case 'tele_stab': {
      faceP(); lean = -.6 * k; const [bx] = tailBase();
      tipGoal = [bx - b.face * 30 + rand(-1, 1) * 6 * k, b.y - 170 + rand(-1, 1) * 6 * k];   // 往後高高捲起，越接近出手抖得越厲害
      if (b.t <= 0) {
        const [x0, y0] = tailBase(), dx = pcx() - x0, dy = pcy() - y0, L = Math.hypot(dx, dy), R = Math.min(L, 470);
        b.sx = x0 + dx / L * R; b.sy = Math.min(GROUND - 6, y0 + dy / L * R + (L > R ? 0 : 10));
        SFX.slash(); tone(160, .2, 'sawtooth', .1, .4); setBoss('stab', .26);
      }
      break;
    }
    case 'stab': {
      lean = .4; straight = 1; tipGoal = [b.sx, b.sy];
      moveTip(b.sx, b.sy, 1 - Math.exp(-dt * 40));
      for (let i = 4; i <= 10; i++) { const [x, y] = tailPt(i / 10); if (hitBox(p, { x: x - 15, y: y - 15, w: 30, h: 30 })) { hurtPlayer(1, x); break; } }
      if (b.t <= 0) {
        if (b.sy > GROUND - 30) { shake = 6; dust(b.sx, GROUND, 10); spark(b.sx, GROUND - 4, 10, EMBER, 400, .9, -PI / 2); }
        if (b.combo > 0) { b.combo--; setBoss('tele_stab', .42); }       // 熔核：拔出來馬上再刺一次
        else setBoss('stuck', b.sy > GROUND - 30 ? .7 : .45);
      }
      break;
    }
    case 'stuck':                                         // 尾針卡在地上：拔不出來，用力扭
      straight = 1; tipGoal = [b.sx, b.sy]; lean = .3 + Math.sin(b.t * 30) * .05; b.shakeX = Math.sin(b.t * 50) * 2;
      if (b.t <= 0) setBoss('recover', .35);
      break;

    // ---- 雙鉗橫掃 ----
    case 'tele_sweep':
      faceP(); lean = -.9 * k; claw = k; b.shakeX = Math.sin(b.t * 70) * 2 * k;
      if (b.t <= 0) { b.vx = b.face * (P2() ? 880 : 800); SFX.dash(); setBoss('sweep', .42); }
      break;
    case 'sweep': {
      lean = .5; claw = -1; b.x += b.vx * dt; b.vx *= Math.exp(-dt * 3); b.walkPh += dt * 30;
      if (b.x < 20 || b.x + b.w > VW - 20) { b.x = clamp(b.x, 20, VW - 20 - b.w); b.vx = 0; }
      if (Math.random() < .6) dust(b.x + (b.face > 0 ? 0 : b.w), GROUND, 1);
      const hb = { x: b.face > 0 ? b.x + b.w - 20 : b.x - 90, y: GROUND - 62, w: 110, h: 62 };
      if (hitBox(p, hb)) hurtPlayer(1, cx());
      if (b.t <= 0) setBoss('recover', .6 * K());
      break;
    }

    // ---- 鑽地 ----
    case 'tele_burrow':
      lean = .5; b.shakeX = Math.sin(b.t * 60) * 4; b.walkPh += dt * 25;
      if (Math.random() < dt * 30) dust(cx() + rand(-90, 90), GROUND, 2);
      if (b.t <= 0) { SFX.slam(); setBoss('sink', .45); }
      break;
    case 'sink':
      b.sink = k; lean = .6; if (Math.random() < dt * 40) dust(cx() + rand(-100, 100), GROUND, 2);
      if (b.t <= 0) { b.sink = 1; b.mx = cx(); setBoss('under', b.combo < 1 && P2() ? 1.0 : 1.5); }
      break;
    case 'under': {                                        // 地底：土堆追著你跑
      b.sink = 1; const d = pcx() - b.mx; b.mx += Math.sign(d) * Math.min(Math.abs(d), (P2() ? 400 : 340) * dt);
      b.mx = clamp(b.mx, 80, VW - 80);
      if (Math.random() < dt * 40) dust(b.mx + rand(-30, 30), GROUND, 1);
      if (b.t <= 0) { tone(90, .5, 'sawtooth', .08, 2); setBoss('surface_warn', .5 * K()); }
      break;
    }
    case 'surface_warn':                                   // 土堆停下、裂縫發光
      b.sink = 1; if (Math.random() < dt * 50) spark(b.mx + rand(-70, 70), GROUND, 1, EMBER, 260, .5, -PI / 2);
      if (b.t <= 0) {
        b.x = b.mx - b.w / 2; b.x = clamp(b.x, 20, VW - 20 - b.w); b.face = pcx() > b.mx ? 1 : -1;
        shake = 14; SFX.slam(); noiseBurst(.4, .25, 400); dust(b.mx, GROUND, 24); spark(b.mx, GROUND, 24, LAVA, 700, .8, -PI / 2);
        setBoss('erupt', .5); b.rise = 0;
      }
      break;
    case 'erupt': {                                        // 衝出地面：往上竄再落回來
      const q = k; b.sink = 0; b.rise = Math.sin(q * PI) * 170; claw = 1; lean = -.4;
      if (q < .55) { const hb = { x: b.mx - 95, y: GROUND - 240, w: 190, h: 240 }; if (hitBox(p, hb)) hurtPlayer(1, b.mx); }
      if (b.t <= 0) {
        b.rise = 0; shake = 8; dust(cx(), GROUND, 16);
        if (b.combo > 0) { b.combo--; setBoss('sink', .3); }
        else setBoss('recover', .7 * K());
      }
      break;
    }

    // ---- 熔岩噴吐 ----
    case 'tele_spit':
      faceP(); lean = -.3 * k; glow = k; tipGoal = [cx() - b.face * 10, b.y - 200];
      if (Math.random() < dt * 30 * k) spark(b.tip.x, b.tip.y, 1, EMBER, 160, PI);
      if (b.t <= 0) { fireSpit(); setBoss('recover', .55 * K()); }
      break;

    // ---- 岩柱（第二階段）----
    case 'tele_pillar':
      faceP(); rear = k; claw = .6 * k; lean = -.2 * k;
      if (b.t <= 0) {
        shake = 14; SFX.slam(); dust(cx(), GROUND, 20);
        for (const dir of [-1, 1]) for (let i = 1; i < 16; i++) {
          const x = cx() + dir * (60 + i * 105); if (x < 10 || x > VW - 10) break;
          hazards.push({ type: 'pillar', x, t: 0, delay: i * .085, warn: .45, up: .32 });
        }
        setBoss('recover', .65);
      }
      break;

    // ---- 反擊甩尾：沒有破綻的時候一直被打 → 身體一縮、尾巴往後一甩 → 貼地轉一圈掃過去 ----
    case 'tele_swipe':
      lean = -.5; b.shakeX = Math.sin(b.t * 90) * 3; tipGoal = [cx() - b.face * 150, b.y - 40];
      if (b.t <= 0) { SFX.slash(); noiseBurst(.2, .15, 1500); setBoss('swipe', .24); }
      break;
    case 'swipe': {
      lean = .3; straight = .6; const q = k, a = -PI / 2 - b.face * (PI / 2 + q * PI * 1.6);   // 尾針繞著身體轉
      tipGoal = [cx() + Math.cos(a) * 190, Math.min(GROUND - 14, b.y + 40 + Math.sin(a) * 60)];
      moveTip(tipGoal[0], tipGoal[1], 1 - Math.exp(-dt * 50));
      if (hitBox(p, { x: cx() - 200, y: GROUND - 110, w: 400, h: 110 }) && Math.abs(b.tip.x - pcx()) < 70) hurtPlayer(1, cx());
      if (b.t <= 0) setBoss('recover', .55);
      break;
    }
    case 'recover':
      lean = .15;
      if (b.t <= 0) { if (b.chain > 0) { b.chain--; startAttack(); } else setBoss('idle', P2() ? .12 : .22); }
      break;
    case 'roar':                                           // 熔核：外殼裂開發光，把你震開
      rear = .7; claw = 1; b.shakeX = Math.sin(b.t * 90) * 4; shake = Math.max(shake, 5);
      if (b.t < 1.3 && !b.sub) { b.sub = 1; p.vx = (pcx() > cx() ? 1 : -1) * 520; p.vy = -320; p.ground = false;
        for (let i = 0; i < 3; i++) ring(cx(), b.y + 40, LAVA, i * .15); }
      if (Math.random() < dt * 40) spark(cx() + rand(-90, 90), b.y + rand(0, 60), 1, LAVA, 300, PI, -PI / 2);
      if (b.t <= 0) setBoss('idle', .3);
      break;
    case 'dead':
      b.sink = 0; if (Math.random() < dt * 30) shatter(b.x + rand(0, b.w), b.y + rand(0, b.h), 1, LAVA);
      break;
  }
  if (b.st !== 'stab' && b.st !== 'stuck' && b.st !== 'swipe') moveTip(tipGoal[0], tipGoal[1], ease);
  const s = 1 - Math.exp(-dt * 12);
  b.lean += (lean - b.lean) * s; b.claw += (claw - b.claw) * s; b.rear += (rear - b.rear) * s; b.glow += (glow - b.glow) * s; b.straight += (straight - b.straight) * (1 - Math.exp(-dt * 20));

  // 身體碰撞：衝刺、衝出地面時撞到會受傷；平常只會被推開
  if (b.sink < .5 && !['dead', 'intro'].includes(b.st)) {
    const body = { x: b.x + 22, y: b.y + 30 - b.rise, w: b.w - 44, h: b.h - 30 };
    if (overlap(p, body)) {
      if (b.st === 'sweep' || b.st === 'erupt') hurtPlayer(1, cx());
      else if (p.dashT <= 0 && p.y + p.h > body.y + 20) {
        if (pcx() < cx()) p.x = Math.min(p.x, body.x - p.w); else p.x = Math.max(p.x, body.x + body.w);
        p.x = clamp(p.x, 8, VW - 8 - p.w);
      }
    }
  }
}
function fireSpit() {
  const b = boss, n = P2() ? 7 : 5, x0 = b.tip.x, y0 = b.tip.y;
  const targets = [pcx()]; for (let i = 1; i < n; i++) targets.push(clamp(pcx() + rand(-480, 480), 60, VW - 60));
  targets.forEach((tx, i) => {
    const T = .95 + i * .12, vx = (tx - x0) / T, vy = ((GROUND - 20) - y0 - .5 * 1400 * T * T) / T;
    hazards.push({ type: 'glob', x: x0, y: y0, vx, vy, r: 15 });
  });
  flare(x0, y0, 120, LAVA, .2); tone(140, .35, 'sawtooth', .12, .6); noiseBurst(.25, .15, 900);
}

// ---------------------------------------------------------------------
// 攻擊物
// ---------------------------------------------------------------------
function pillarH(h) { const t = h.t - h.delay - h.warn; if (t < 0) return 0; if (t < .07) return t / .07; if (t < h.up) return 1; return Math.max(0, 1 - (t - h.up) / .15); }
function hzBox(h) {
  if (h.type === 'glob') return { x: h.x - 13, y: h.y - 13, w: 26, h: 26 };
  if (h.type === 'pool') return h.t > h.max - .25 ? null : { x: h.x - h.w / 2, y: h.y - 12, w: h.w, h: 14 };
  if (h.type === 'pillar') { const k = pillarH(h); return k > 0 ? { x: h.x - 22, y: GROUND - 125 * k, w: 44, h: 125 * k } : null; }
  return null;
}
function updateHazards(dt) {
  for (const h of hazards) {
    if (h.type === 'glob') {
      h.vy += 1400 * dt; h.x += h.vx * dt; h.y += h.vy * dt;
      const sy = surfaceUnder(h.x, h.y - h.vy * dt, h.y);
      if (sy !== null) {
        h.dead = true; const t = P2() ? 4.5 : 3.5;
        hazards.push({ type: 'pool', x: h.x, y: sy, w: 96, t, max: t });
        spark(h.x, sy - 4, 10, LAVA, 380, .9, -PI / 2); noiseBurst(.12, .1, 700);
      }
      if (h.x < -50 || h.x > VW + 50) h.dead = true;
    } else if (h.type === 'pool') {
      h.t -= dt; if (h.t <= 0) h.dead = true;
      if (Math.random() < dt * 6) parts.push({ x: h.x + rand(-h.w / 2, h.w / 2), y: h.y - 2, vx: 0, vy: rand(-60, -30), life: .5, max: .5, c: EMBER, r: rand(1.5, 3) });
    } else if (h.type === 'pillar') {
      h.t += dt; if (h.t > h.delay + h.warn + h.up + .2) h.dead = true;
      if (pillarH(h) === 1 && Math.random() < dt * 30) spark(h.x + rand(-18, 18), GROUND - rand(0, 120), 1, EMBER, 200, .4, -PI / 2);
    }
    const box = hzBox(h);
    if (box && !h.dead && hitBox(player, box)) { hurtPlayer(1, h.x); if (h.type === 'glob') h.dead = true; }
  }
  hazards = hazards.filter(h => !h.dead);
}
function surfaceUnder(x, y0, y1) {                          // 這一步有沒有落到地面或平台上（平台擋得住岩漿）
  if (y1 >= GROUND) return GROUND;
  for (const pl of PLATS) if (x > pl.x && x < pl.x + pl.w && y0 <= pl.y && y1 >= pl.y) return pl.y;
  return null;
}
function slashHazards(hb) {                                // 岩漿團可以用武器打散
  for (const h of hazards) if (h.type === 'glob' && !h.dead && overlap(hb, hzBox(h))) { h.dead = true; spark(h.x, h.y, 10, LAVA, 450, PI); SFX.shatter(); }
}
function onDamage(b) {
  if (['idle', 'walk'].includes(b.st) || b.st.startsWith('tele_') && b.st !== 'tele_swipe') {   // 沒破綻時連續被打：反擊
    b.hitN = (b.hitN || 0) + 1;
    if (b.hitN >= (P2() ? 3 : 4)) { b.hitN = 0; b.chain = 0; b.combo = 0; faceP(); setBoss('tele_swipe', .32); }
  }
  if (b.phase === 1 && b.hp <= HP / 2) { b.phase = 2; hazards = hazards.filter(h => h.type === 'pool'); b.sink = 0; b.rise = 0; b.combo = 0; b.chain = 0; setBoss('roar', 1.6); SFX.roar(); }
}
const immune = b => b.sink > .5;                           // 鑽在地底下：打不到

// ---------------------------------------------------------------------
// 畫：蠍子
// ---------------------------------------------------------------------
function drawLeg(x, y, ph, side, white, len) {               // 一隻腳：往外伸再往下踩
  const lift = Math.max(0, Math.sin(ph)) * 10, sw = Math.cos(ph) * 12;
  const kx = x + side * 22 + sw * .5, ky = y - 18 - lift, fx = x + side * 40 + sw, fy = 0;
  g.strokeStyle = white ? '#fff' : '#3b2421'; g.lineWidth = 9; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(x, y); g.lineTo(kx, ky - 16); g.lineTo(fx, Math.min(fy, ky + len)); g.stroke();
  if (!white) { g.strokeStyle = 'rgba(255,140,70,.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y - 3); g.lineTo(kx, ky - 19); g.stroke(); }
}
function drawScorp(b) {
  const white = b.flash > 0, f = b.face, heat = b.heat, base = GROUND - b.rise + b.sink * 160;
  const shell = white ? '#fff' : '#4a2a27', shell2 = white ? '#fff' : '#74443a', seam = `rgba(${LAVA},${.35 + .55 * heat})`;
  g.save();
  if (b.sink > 0) { g.beginPath(); g.rect(-200, -200, VW + 400, GROUND + 200); g.clip(); }   // 鑽地時地面以下不畫
  if (b.st === 'dead') g.globalAlpha = clamp(b.t / 2, 0, 1);
  g.translate(cx() + b.shakeX, base);
  // 腳（八隻：每邊四隻，交替踩）
  for (let i = 0; i < 4; i++) {
    const lx = -70 + i * 40;
    drawLeg(lx * f, -40, b.walkPh + i * 1.6, -1, white, 60);
    drawLeg(lx * f, -40, b.walkPh + i * 1.6 + PI, 1, white, 60);
  }
  g.scale(f, 1);
  g.rotate(-b.rear * .22 + b.lean * .05);                    // 抬起前腳（岩柱）／往前撲、往後縮
  g.translate(b.lean * 14, 0);
  // 身體：一節一節的甲殼
  for (let i = 0; i < 5; i++) {
    const x = -78 + i * 30, w = 34 + (i === 4 ? 14 : 0), hgt = 40 + (i === 4 ? 4 : 0);
    const gr = g.createLinearGradient(0, -86, 0, -30); gr.addColorStop(0, shell2); gr.addColorStop(1, shell);
    g.fillStyle = gr; g.beginPath(); g.ellipse(x + w / 2, -58, w / 2 + 5, hgt / 2 + 4, 0, 0, TAU); g.fill();
    if (!white) { g.strokeStyle = 'rgba(255,170,110,.45)'; g.lineWidth = 2; g.beginPath(); g.ellipse(x + w / 2, -58, w / 2 + 5, hgt / 2 + 4, 0, PI * 1.15, PI * 1.85); g.stroke(); }
    if (!white) { g.strokeStyle = seam; g.lineWidth = 2; g.beginPath(); g.arc(x + w / 2, -56, hgt / 2 - 4, -2.4, -.7); g.stroke(); }
  }
  // 頭：小眼睛（第二階段變亮）
  g.fillStyle = shell2; g.beginPath(); g.ellipse(84, -52, 26, 20, 0, 0, TAU); g.fill();
  g.fillStyle = `rgba(${heat > .5 ? HOT : LAVA},1)`; for (const [ex, ey] of [[96, -60], [90, -64], [100, -54]]) { g.beginPath(); g.arc(ex, ey, 2.6, 0, TAU); g.fill(); }
  // 鉗子：claw ＞0 舉高張開，＜0 往前貼地剪
  for (const side of [-1, 1]) {
    const up = b.claw, ax = 96, ay = -50 + side * 4;
    const ex = ax + 40 - up * 6, ey = ay + 10 - up * 44 + (up < 0 ? 30 : 0) + side * 6;
    const hx = ex + 44 + (up < 0 ? 26 : 0), hy = ey + (up < 0 ? 18 : -up * 26);
    g.strokeStyle = shell2; g.lineWidth = 15; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(ax, ay); g.lineTo(ex, ey); g.lineTo(hx - 14, hy); g.stroke();
    const open = up > 0 ? .55 * up : .12;                   // 鉗口：張開的角度
    g.fillStyle = shell; g.save(); g.translate(hx - 14, hy);
    g.fillStyle = shell2; g.beginPath(); g.ellipse(-2, 0, 16, 12, 0, 0, TAU); g.fill();
    g.fillStyle = shell; g.rotate(-open); g.beginPath(); g.moveTo(0, -10); g.quadraticCurveTo(34, -20, 50, -2); g.lineTo(4, 3); g.fill();
    g.rotate(open * 2); g.beginPath(); g.moveTo(0, 10); g.quadraticCurveTo(30, 16, 42, 2); g.lineTo(4, -3); g.fill();
    g.restore();
  }
  g.restore();
  // 尾巴：沿著曲線排一節一節的甲殼，最後是發光的尾針
  g.save(); if (b.sink > 0) { g.beginPath(); g.rect(-200, -200, VW + 400, GROUND + 200); g.clip(); }
  if (b.st === 'dead') g.globalAlpha = clamp(b.t / 2, 0, 1);
  g.translate(b.shakeX, -b.rise);
  const N = 24, pts = []; for (let i = 0; i <= N; i++) pts.push(tailPt(i / N));
  g.lineCap = 'round';
  for (let i = 0; i < N; i++) { g.strokeStyle = shell2; g.lineWidth = 30 - i * .7; g.beginPath(); g.moveTo(...pts[i]); g.lineTo(...pts[i + 1]); g.stroke(); }
  for (let i = 2; i < N; i += 3) {                            // 一節一節的接縫
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i + 1], a = Math.atan2(y1 - y0, x1 - x0), r = (30 - i * .7) / 2, [x, y] = pts[i];
    g.strokeStyle = white ? '#fff' : heat > 0 ? seam : '#3a201d'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(x - Math.sin(a) * r, y + Math.cos(a) * r); g.lineTo(x + Math.sin(a) * r, y - Math.cos(a) * r); g.stroke();
  }
  const [x8, y8] = tailPt(.9), a = Math.atan2(b.tip.y - y8, b.tip.x - x8);
  g.translate(b.tip.x, b.tip.y); g.rotate(a);
  const gl = .3 + b.glow * .7 + heat * .2;
  const gr = g.createRadialGradient(6, 0, 0, 6, 0, 28 + b.glow * 26); gr.addColorStop(0, `rgba(${HOT},${gl})`); gr.addColorStop(1, `rgba(${LAVA},0)`);
  g.fillStyle = gr; g.beginPath(); g.arc(6, 0, 28 + b.glow * 26, 0, TAU); g.fill();
  g.fillStyle = white ? '#fff' : `rgb(${b.glow > .5 ? HOT : EMBER})`;
  g.beginPath(); g.moveTo(-8, -9); g.quadraticCurveTo(14, -8, 26, 0); g.quadraticCurveTo(14, 8, -8, 9); g.closePath(); g.fill();
  g.restore();
}
function draw() {
  const b = boss;
  if (b.st === 'under' || b.st === 'surface_warn' || b.st === 'sink') {   // 地面上的土堆
    const x = b.st === 'sink' ? cx() : b.mx, w = b.st === 'sink' ? 120 * b.sink : 70, hgt = b.st === 'surface_warn' ? 16 + Math.sin(timer * 60) * 3 : 12;
    g.fillStyle = '#3a2420'; g.beginPath(); g.ellipse(x, GROUND, w, hgt, 0, PI, TAU); g.fill();
    if (b.st === 'surface_warn') {                       // 裂縫發光
      g.strokeStyle = `rgba(${EMBER},${.5 + .5 * Math.sin(timer * 40)})`; g.lineWidth = 3; g.beginPath();
      for (const d of [-1, 1]) { g.moveTo(x, GROUND - 2); g.lineTo(x + d * 30, GROUND - 6); g.lineTo(x + d * 55, GROUND - 1); g.lineTo(x + d * 80, GROUND - 4); }
      g.stroke();
    }
  }
  drawScorp(b);
}
function drawHazards() {
  for (const h of hazards) {
    if (h.type === 'glob') {
      glowDot(h.x, h.y, 26, [[0, HOT, 1], [.5, LAVA, .9], [1, LAVA, 0]]);   // 柔光：特效圖庫（js/fxatlas.js）
      g.fillStyle = 'rgba(60,20,10,.6)'; g.beginPath(); g.arc(h.x - 4, h.y + 3, 5, 0, TAU); g.fill();
    } else if (h.type === 'pool') {
      const life = Math.min(1, h.t / .5), grow = Math.min(1, (h.max - h.t) / .2);
      g.save(); g.globalAlpha = life;
      const w = h.w * grow, gr = g.createLinearGradient(0, h.y - 10, 0, h.y + 4); gr.addColorStop(0, `rgba(${HOT},.95)`); gr.addColorStop(1, `rgba(${LAVA},.85)`);
      g.fillStyle = gr; g.beginPath(); g.ellipse(h.x, h.y, w / 2, 9, 0, PI, TAU); g.fill();
      g.fillStyle = `rgba(${LAVA},.25)`; g.fillRect(h.x - w / 2, h.y - 26, w, 26 * (.5 + .5 * Math.sin(timer * 8 + h.x)));
      g.restore();
    } else if (h.type === 'pillar') {
      const t = h.t - h.delay;
      if (t > 0 && t < h.warn) {                          // 冒出來之前：地面裂開、冒火星
        g.strokeStyle = `rgba(${EMBER},${.45 + .45 * Math.sin(timer * 40)})`; g.lineWidth = 3;
        g.beginPath(); g.moveTo(h.x - 20, GROUND + 1); g.lineTo(h.x - 6, GROUND - 3); g.lineTo(h.x + 6, GROUND + 2); g.lineTo(h.x + 20, GROUND - 1); g.stroke();
      }
      const k = pillarH(h);
      if (k > 0) {
        const hh = 125 * k, gr = g.createLinearGradient(h.x - 22, 0, h.x + 22, 0);
        gr.addColorStop(0, `rgba(${LAVA},.85)`); gr.addColorStop(.5, `rgba(${HOT},1)`); gr.addColorStop(1, `rgba(${LAVA},.85)`);
        g.fillStyle = gr; g.beginPath(); g.moveTo(h.x - 22, GROUND); g.quadraticCurveTo(h.x - 18, GROUND - hh * .7, h.x - 6, GROUND - hh);
        g.quadraticCurveTo(h.x, GROUND - hh - 14, h.x + 6, GROUND - hh); g.quadraticCurveTo(h.x + 18, GROUND - hh * .7, h.x + 22, GROUND); g.fill();
      }
    }
  }
}

// ---------------------------------------------------------------------
// 場景：火山洞
// ---------------------------------------------------------------------
function paintBG(c) {
  let gr = c.createLinearGradient(0, 0, 0, VH); gr.addColorStop(0, '#0d0405'); gr.addColorStop(.55, '#2a0b07'); gr.addColorStop(1, '#4a1508');
  c.fillStyle = gr; c.fillRect(0, 0, VW, VH);
  // 遠方的岩壁（兩層）
  [['#1c0806', 520, 150, .006], ['#140504', 600, 110, .011]].forEach(([col, y0, amp, fq], k) => {
    c.fillStyle = col; c.beginPath(); c.moveTo(0, VH);
    for (let x = 0; x <= VW; x += 8) c.lineTo(x, y0 - Math.abs(Math.sin(x * fq + k)) * amp - Math.sin(x * fq * 4.3) * amp * .2);
    c.lineTo(VW, VH); c.fill();
  });
  // 從洞頂垂下來的鐘乳石
  c.fillStyle = '#0a0303';
  for (let x = 0; x < VW; x += 46) { const h = 40 + Math.abs(Math.sin(x * .07)) * 90; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 23, h); c.lineTo(x + 46, 0); c.fill(); }
  // 兩邊的岩漿瀑布
  for (const x of [70, VW - 110]) {
    gr = c.createLinearGradient(x, 0, x + 40, 0); gr.addColorStop(0, 'rgba(255,90,30,0)'); gr.addColorStop(.5, 'rgba(255,150,60,.75)'); gr.addColorStop(1, 'rgba(255,90,30,0)');
    c.fillStyle = gr; c.fillRect(x, 90, 40, GROUND - 90);
    const gg = c.createRadialGradient(x + 20, GROUND, 0, x + 20, GROUND, 160); gg.addColorStop(0, 'rgba(255,120,40,.35)'); gg.addColorStop(1, 'rgba(255,120,40,0)');
    c.fillStyle = gg; c.fillRect(x - 140, GROUND - 160, 320, 320);
  }
  // 地面：黑色玄武岩＋發光的裂縫
  gr = c.createLinearGradient(0, GROUND, 0, VH); gr.addColorStop(0, '#2b1512'); gr.addColorStop(1, '#120706');
  c.fillStyle = gr; c.fillRect(0, GROUND, VW, VH - GROUND);
  c.fillStyle = 'rgba(255,140,60,.7)'; c.fillRect(0, GROUND, VW, 2);
  c.strokeStyle = 'rgba(255,110,40,.45)'; c.lineWidth = 2;
  for (let i = 0; i < 18; i++) { let x = rand(0, VW), y = GROUND + rand(10, 50); c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 4; j++) { x += rand(15, 40); y += rand(-6, 6); c.lineTo(x, y); } c.stroke(); }
}
function drawBack() {                                       // 往上飄的火星
  for (let i = 0; i < 50; i++) {
    const sp = 30 + (i % 7) * 12, y = VH - ((timer * sp + i * 131) % (VH + 40)), x = (i * 197.3) % VW + Math.sin(timer * .7 + i) * 18;
    g.fillStyle = `rgba(${EMBER},${.25 + (i % 5) * .1})`; g.fillRect(x, y, 2, 2);
  }
}
function drawPlat(pl) {                                     // 玄武岩平台：底下有發光的裂縫
  const gr = g.createLinearGradient(0, pl.y, 0, pl.y + 20); gr.addColorStop(0, '#4a2a22'); gr.addColorStop(1, '#1c0d0a');
  g.fillStyle = gr; g.beginPath(); g.moveTo(pl.x, pl.y); g.lineTo(pl.x + pl.w, pl.y); g.lineTo(pl.x + pl.w - 10, pl.y + 20); g.lineTo(pl.x + 14, pl.y + 24); g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,150,70,.8)'; g.fillRect(pl.x + 4, pl.y, pl.w - 8, 2);
  g.strokeStyle = 'rgba(255,110,40,.5)'; g.lineWidth = 1.5; g.beginPath();
  for (let x = pl.x + 20; x < pl.x + pl.w - 20; x += 44) { g.moveTo(x, pl.y + 4); g.lineTo(x + 10, pl.y + 12); g.lineTo(x + 4, pl.y + 19); }
  g.stroke();
}

BOSSES['magma-scorpion'] = {
  deflect: dfl({ tele: ['tele_stab', 'tele_swipe'], atk: ['stab', 'swipe'], rest: b => { b.combo = 0; b.chain = 0; b.hitN = 0; setBoss('idle', .5); } }),   // 黃光彈刀（js/deflect.js）：尾刺、反擊橫掃
  name: '炎獄蠍', name2: '炎獄蠍・熔核',
  create, update, updateHazards, draw, drawHazards, hzBox, onDamage, slashHazards, immune,
  paintBG, drawBack, drawPlat, noSnow: true, band: ['#2b1512', '#120706'],
  debug: { go: a => { boss.move = a; boss.chain = 0; boss.combo = P2() && (a === 'stab' || a === 'burrow') ? 1 : 0; setBoss('tele_' + a, W1[a]); } },
  hint: b => b.phase === 2 ? '提示：前腳抬起重重踩下＝左右冒岩柱，站上平台或跳過去；尾針、鑽地都會連續兩次' : '提示：尾針刺到地上會卡住，是打牠的好機會；土堆停下來發光就要閃開'
};
})();
