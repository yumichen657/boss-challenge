// =====================================================================
// Boss：雷鷹・霹靂（第 3 關）
// 一直飛在空中的巨鳥 —— 劍士要跳上平台（二段跳）、或趁它俯衝落地的時候才砍得到；弓箭手可以從平台上射
//
// 招式（前搖都靠動作判斷，沒有文字、沒有輔助線）：
//   俯衝爪擊：飛高、翅膀收起、眼睛一閃 → 朝你「預判的位置」斜線衝下來；
//             落地後會停在地上喘一下（最大的輸出機會）
//   羽毛彈幕：翅膀整個張開、羽毛發光 → 扇形射出一排羽毛（羽毛可以用劍打掉）
//   落雷：仰頭、頭上聚出雷雲 → 地上冒出電火花的位置，過一下會劈下落雷
//         落雷打到平台就停住 → 躲到平台底下可以擋
//   狂風：翅膀往後拉 → 用力一搧，把你往外推，同時送出貼著地面、平台高度的風刃
// 半血後「雷暴」：天色變暗、下雨；平台會輪流帶電（先冒電光 1 秒，再通電）；
//   天上會自己落雷、俯衝會在路徑上留下電流、前搖／後搖變快
//
// 所有狀態都存在 boss 物件和 hazards 裡（錄影工具才能存檔／讀檔）
// =====================================================================
(() => {
const GOLD = '255,214,90', CYAN = '120,220,255', WHITE = '255,255,255', DEEP = '60,80,200';
const WINDUP = { dive: .72, feather: .62, thunder: .7, gust: .66 };
const RECOVER = { dive: 1.05, feather: .6, thunder: .7, gust: .55 };
const HOVER_Y = [300, 380];                               // 盤旋高度（身體中心）：站在上層平台跳起來砍得到；手機畫面上方大約只看得到 y≈190 以下（還有血條），所以不能飛太高
const sp = () => boss.phase === 2 ? .82 : 1;              // 雷暴：前搖、後搖變快

function create() {
  return { x: 1520, y: 160, w: 120, h: 64, vx: 0, vy: 0, face: -1, hp: 100, maxHp: 100, phase: 1,
    st: 'intro', t: 1.5, tMax: 1.5, flash: 0, last: '', ph: 0, tilt: 0, alpha: 1,
    hx: 1020, hy: 190,                                    // 想飛去的位置
    wp: { a1: Math.PI, a2: Math.PI, head: 0, legs: 0, glow: 0 },   // 翅膀、頭、爪子的姿勢（畫圖用）
    gust: null, storm: null };
}
const cx = () => boss.x + boss.w / 2, cy = () => boss.y + boss.h / 2;
const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2;
function faceP() { boss.face = pcx() > cx() ? 1 : -1; }
function lead(t) { return [clamp(pcx() + player.vx * t, 30, VW - 30), clamp(pcy() + (player.ground ? 0 : player.vy * t * .4), 60, GROUND - 10)]; }
function setCenter(x, y) { boss.x = x - boss.w / 2; boss.y = y - boss.h / 2; }
function pickSpot() {                                     // 下一個盤旋點：在主角的另一邊、高度隨機
  const left = pcx() > VW / 2;
  boss.hx = left ? rand(200, VW / 2 - 60) : rand(VW / 2 + 60, VW - 200);
  if (Math.random() < .35) boss.hx = clamp(pcx() + rand(-260, 260), 180, VW - 180);   // 有時候飛到你頭上
  boss.hy = rand(HOVER_Y[0], HOVER_Y[1]);
}
function pickAttack() {
  const list = (boss.phase === 2 ? ['dive', 'feather', 'thunder', 'gust', 'dive', 'thunder'] : ['dive', 'feather', 'thunder', 'gust', 'dive']).filter(a => a !== boss.last);
  const a = list[Math.floor(Math.random() * list.length)]; boss.last = a; return a;
}
function windup(a) { boss.next = a; setBoss('windup', WINDUP[a] * sp()); }
function recover(kind) { boss.rec = kind; setBoss(kind === 'dive' ? 'landed' : 'recover', RECOVER[kind] * sp()); }
const fx = o => hazards.push(Object.assign({ fx: true, life: o.max }, o));
function screech() { tone(1300, .35, 'sawtooth', .06, .45); tone(1900, .3, 'square', .03, .5); noiseBurst(.25, .1, 5000); }
function thunderSound(big) { tone(55, big ? .9 : .5, 'sawtooth', big ? .25 : .15, .4); noiseBurst(big ? .7 : .4, big ? .35 : .22, 700); }

// 往目標飛：越近越慢，加上上下浮動
function flyTo(x, y, dt, k = 2.6) {
  const b = boss, tx = x, ty = y + Math.sin(b.ph * 2.2) * 8;
  b.vx = (tx - cx()) * k; b.vy = (ty - cy()) * k;
  b.x += b.vx * dt; b.y += b.vy * dt;
}

// ---------------------------------------------------------------------
// 動作
// ---------------------------------------------------------------------
function update(dt) {
  const b = boss, p = player;
  b.flash -= dt; b.t -= dt; b.ph += dt;
  const P2 = b.phase === 2;
  // 翅膀的目標姿勢：a1 上臂、a2 前端的角度（往右看時：π＝往後平伸、π+1.2＝往上、π-1.2＝往下）
  const flap = s => ({ a1: PI - 1.15 * Math.sin(b.ph * s), a2: PI - .35 - 1.0 * Math.sin(b.ph * s - .7), head: 0, legs: 0, glow: 0 });
  let wp = flap(9), tilt = clamp(b.vx / 1800, -.25, .25) * b.face;

  switch (b.st) {
    case 'intro':                                          // 從右上飛進來，停下來叫一聲
      flyTo(1020, 330, dt, 2); faceP();
      if (b.t <= 0) { screech(); for (let i = 0; i < 3; i++) ring(cx(), cy(), CYAN, i * .1); setBoss('hover', .6); pickSpot(); }
      break;
    case 'hover':
      flyTo(b.hx, b.hy, dt); faceP();
      if (b.t <= 0) windup(pickAttack());
      break;

    // ---- 前搖：每一招的動作都不一樣 ----
    case 'windup': {
      const k = clamp(1 - b.t / b.tMax, 0, 1); faceP();
      if (b.next === 'dive') {                             // 往上拉高、翅膀收起、身體一直抖、最後眼睛一閃
        flyTo(b.hx, Math.min(b.hy, 340) - 50 * k, dt, 3);
        wp = { a1: PI + .25, a2: PI + .05, head: -.15, legs: .3 * k, glow: k };
        tilt = -.25 * k * b.face;
        if (k > .72 && !b.eye) { b.eye = true; flare(cx() + b.face * 62, cy() - 18, 70, WHITE, .2); tone(2400, .12, 'sine', .05); }
      } else if (b.next === 'feather') {                   // 翅膀整個張開往上，羽毛越來越亮
        flyTo(b.hx, b.hy, dt, 2);
        wp = { a1: PI + 1.2, a2: PI + .75, head: .1, legs: 0, glow: k };
        if (Math.random() < dt * 30) glint(cx() - b.face * rand(20, 120), cy() - rand(30, 110), GOLD, 0, -30, .3);
      } else if (b.next === 'thunder') {                   // 仰頭，頭頂上聚出雷雲（小閃電一直跳）
        flyTo(b.hx, b.hy, dt, 2);
        wp = { a1: PI + .5 + .15 * Math.sin(b.ph * 20), a2: PI + .2, head: -.7, legs: 0, glow: k };
        if (Math.random() < dt * 14 * (.4 + k)) { const x = cx() + rand(-50, 50); bolt(x, cy() - 110 - rand(0, 30), cx() + b.face * 60, cy() - 20, CYAN, 1.5, .1, 0); }
      } else if (b.next === 'gust') {                      // 翅膀往後拉到底、身體往後縮
        flyTo(b.hx - b.face * 40 * k, b.hy, dt, 3);
        wp = { a1: PI - .3, a2: PI - .6, head: .2, legs: .2, glow: 0 };
        tilt = .2 * k * b.face;
        if (Math.random() < dt * 20) parts.push({ x: cx() + b.face * rand(60, 220), y: cy() + rand(-80, 80), vx: -b.face * rand(200, 400), vy: 0, life: .3, max: .3, c: '200,220,255', r: rand(1.5, 3) });
      }
      if (b.t <= 0) { b.eye = false; startAttack(b.next); }
      break;
    }

    // ---- 俯衝爪擊 ----
    case 'dive_go': {
      const spd = (P2 ? 1850 : 1550) * dt;
      b.x += b.dvx * spd; b.y += b.dvy * spd; b.x = clamp(b.x, 0, VW - b.w);
      wp = { a1: PI + .2, a2: PI + .05, head: .3, legs: 1, glow: 1 };
      tilt = Math.atan2(b.dvy, Math.abs(b.dvx)) * .8 * b.face;
      if (Math.random() < .8) fx({ type: 'after', x: cx(), y: cy(), face: b.face, tilt, max: .2 });
      if (overlap(p, b)) hurtPlayer(1, cx());
      const fy = floorBelow(cx(), b.y + b.h - 30);
      if (b.y + b.h >= fy) {                                // 落地：震波、裂痕
        b.y = fy - b.h;
        shake = Math.max(shake, 12); SFX.slam(); spark(cx(), fy, 20, GOLD, 800, .9, -PI / 2); dust(cx(), fy, 14);
        for (let i = 0; i < 3; i++) ring(cx(), fy, i ? CYAN : GOLD, i * .08);
        if (fy >= GROUND - 1) makeCrack(cx(), fy);
        if (P2) hazards.push({ type: 'trail', x0: b.sx, y0: b.sy, x1: cx(), y1: cy(), act: .55, life: .7, max: .7 });   // 雷暴：路徑上留下電流
        recover('dive');
      }
      break;
    }
    case 'landed':                                         // 停在地上（可以砍）：翅膀垂下、喘氣
      wp = { a1: PI - .9 + .05 * Math.sin(b.ph * 4), a2: PI - 1.3, head: .35, legs: .6, glow: 0 }; tilt = .1 * b.face;
      if (b.t <= 0) { setBoss('takeoff', .35 * sp()); pickSpot(); }
      break;
    case 'takeoff':                                        // 用力拍兩下翅膀飛起來
      wp = flap(16); flyTo(cx(), cy() - 140, dt, 3);
      if (b.t <= 0) { dust(cx(), b.y + b.h + 10, 6); setBoss('hover', rand(.25, .5)); }
      break;

    // ---- 羽毛彈幕 ----
    case 'feather_fire':
      wp = { a1: PI - .6, a2: PI - .9, head: .1, legs: 0, glow: .5 }; flyTo(b.hx, b.hy, dt, 2);
      if (b.t <= 0) {
        fireFeathers(b.sub);
        b.sub++; b.left--;
        if (b.left > 0) { b.t = .38; b.tMax = .38; } else recover('feather');
      }
      break;

    // ---- 落雷、狂風、一般後搖 ----
    case 'recover': {                                      // 後搖：每一招都不一樣
      flyTo(b.hx, b.hy, dt, 1.2);
      if (b.rec === 'thunder') wp = { a1: PI + .3, a2: PI + .1, head: -.3 + .3 * (1 - b.t / b.tMax), legs: 0, glow: 0 };
      else if (b.rec === 'gust') wp = { a1: PI - 1.1, a2: PI - 1.4, head: .2, legs: 0, glow: 0 };
      else wp = flap(5);
      if (b.t <= 0) { pickSpot(); setBoss('hover', rand(.35, .7) * sp()); }
      break;
    }

    // ---- 半血：雷暴 ----
    case 'roar':
      flyTo(VW / 2, 300, dt, 2); faceP();
      wp = { a1: PI + 1.2, a2: PI + .9, head: -.8, legs: .3, glow: 1 };
      if (Math.random() < dt * 25) bolt(cx() + rand(-200, 200), -20, cx() + rand(-40, 40), cy(), CYAN, 2, .12, 1);
      if (b.t <= 0) { b.storm = { zapT: 1.5, boltT: 2.2, lastZap: -1, flash: 0 }; pickSpot(); setBoss('hover', .4); }
      break;

    case 'dead': {                                         // 打倒：一邊轉一邊掉下來
      b.vy += 1400 * dt; b.y = Math.min(GROUND - b.h, b.y + b.vy * dt);
      wp = { a1: PI - 1.3, a2: PI - 1.6, head: .9, legs: .5, glow: 0 }; tilt = (b.y + b.h >= GROUND ? .5 : .5 + b.ph * 3) * b.face;
      if (Math.random() < dt * 20) glint(cx() + rand(-60, 60), cy() + rand(-30, 30), CYAN, 0, -40, .4);
      break;
    }
  }
  b.x = clamp(b.x, -40, VW + 40 - b.w);
  // 姿勢平滑過渡
  const s = 1 - Math.exp(-dt * (b.st === 'windup' ? 12 : 9));
  for (const k in wp) b.wp[k] += (wp[k] - b.wp[k]) * s;
  b.tilt += (tilt - b.tilt) * s;
  if (b.gust) updateGust(dt);
  if (b.storm && b.st !== 'dead') updateStorm(dt);
}

function startAttack(a) {
  const b = boss;
  if (a === 'dive') {                                       // 瞄準主角「0.3 秒後」的位置，直線衝下去（一定是往下）
    const [tx, ty] = lead(.3), dx = tx - cx(), dy = Math.max(ty - cy(), 120), L = Math.hypot(dx, dy);
    b.dvx = dx / L; b.dvy = dy / L; b.sx = cx(); b.sy = cy(); b.face = dx >= 0 ? 1 : -1;
    screech(); SFX.dash(); flare(cx(), cy(), 120, GOLD, .2);
    setBoss('dive_go', 3);
  } else if (a === 'feather') {
    b.left = b.phase === 2 ? 2 : 1; b.sub = 0; setBoss('feather_fire', .05);
  } else if (a === 'thunder') {
    castThunder(); recover('thunder');
  } else if (a === 'gust') {
    const dir = pcx() > cx() ? 1 : -1;
    b.gust = { t: b.phase === 2 ? 1.7 : 1.35, dir };
    for (const y of [GROUND - 34, midPlatY() - 34]) hazards.push({ type: 'gale', x: cx(), y, vx: dir * 640, life: 2.2 });   // 風刃：貼地面、貼中間平台
    SFX.dash(); noiseBurst(.8, .2, 400); shake = Math.max(shake, 6);
    recover('gust');
  }
}
// 羽毛：扇形一排，瞄準主角；第二排錯開半格
function fireFeathers(row) {
  const b = boss, n = b.phase === 2 ? 9 : 7, [tx, ty] = lead(.2), base = Math.atan2(ty - cy(), tx - cx());
  for (let i = 0; i < n; i++) {
    const a = base + (i - (n - 1) / 2) * .16 + (row % 2) * .08, s = 520;
    hazards.push({ type: 'feather', x: cx() + Math.cos(a) * 40, y: cy() + Math.sin(a) * 40, vx: Math.cos(a) * s, vy: Math.sin(a) * s, ang: a, life: 2.6 });
  }
  flare(cx(), cy(), 140, GOLD, .2); tone(700, .15, 'triangle', .07, 1.5); noiseBurst(.15, .1, 3000);
}
// 落雷：主角腳下（預判）＋幾個分散的位置；每一道先在地上冒電火花，過一下才劈下來
function castThunder() {
  const b = boss, n = b.phase === 2 ? 5 : 3, xs = [lead(.6)[0]];
  for (let k = 0; xs.length < n && k < 50; k++) { const x = rand(60, VW - 60); if (xs.every(o => Math.abs(o - x) > 150)) xs.push(x); }
  xs.forEach((x, i) => hazards.push({ type: 'bolt', x, warn: .75 + i * .14, wt: .75 + i * .14, act: .22 }));
  thunderSound(false);
}
function midPlatY() { const ys = [...new Set(PLATS.map(pl => pl.y))].sort((a, c) => a - c); return ys.length ? ys[Math.floor(ys.length / 2)] : GROUND - 200; }   // 中間那層平台的高度（風刃吹這一層）
function updateGust(dt) {                                  // 狂風：把主角往外推（衝刺中不會被推）
  const b = boss, p = player;
  b.gust.t -= dt;
  if (p.dashT <= 0) p.x = clamp(p.x + b.gust.dir * 300 * dt, 0, VW - p.w);
  if (Math.random() < dt * 60) parts.push({ x: b.gust.dir > 0 ? rand(0, VW * .3) : rand(VW * .7, VW), y: rand(80, GROUND), vx: b.gust.dir * rand(700, 1100), vy: rand(-20, 20), life: .5, max: .5, c: '210,225,255', r: rand(1, 2.2) });
  if (b.gust.t <= 0) b.gust = null;
}
function updateStorm(dt) {                                 // 雷暴：平台輪流帶電＋天上自己落雷
  const s = boss.storm;
  s.flash = Math.max(0, s.flash - dt * 3);
  s.zapT -= dt;
  if (s.zapT <= 0 && PLATS.length) {
    let i; do i = Math.floor(rand(0, PLATS.length)); while (PLATS.length > 1 && i === s.lastZap);
    const j = (i + 1 + Math.floor(rand(0, PLATS.length - 1))) % PLATS.length;   // 一次兩塊（不一樣的）
    for (const k of new Set([i, j])) hazards.push({ type: 'zap', i: k, warn: 1, act: 1.7 });
    s.lastZap = i; s.zapT = 3.6;
  }
  s.boltT -= dt;
  if (s.boltT <= 0) {
    const x = Math.random() < .5 ? clamp(pcx() + rand(-120, 120), 40, VW - 40) : rand(40, VW - 40);
    hazards.push({ type: 'bolt', x, warn: .9, wt: .9, act: .22 });
    s.boltT = rand(1.8, 2.8);
  }
}

// ---------------------------------------------------------------------
// 攻擊物
// ---------------------------------------------------------------------
function boltFloor(x) { return floorBelow(x, 0); }        // 落雷從天上劈下來，碰到第一個平台（或地面）就停
function hzBox(h) {
  if (h.type === 'feather') return { x: h.x - 9, y: h.y - 9, w: 18, h: 18 };
  if (h.type === 'bolt') return h.warn <= 0 && h.act > 0 ? { x: h.x - 24, y: -50, w: 48, h: boltFloor(h.x) + 50 } : null;
  if (h.type === 'gale') return { x: h.x - 22, y: h.y - 36, w: 44, h: 72 };
  if (h.type === 'zap') { const pl = PLATS[h.i]; return h.warn <= 0 && h.act > 0 ? { x: pl.x, y: pl.y - 6, w: pl.w, h: 10 } : null; }
  return null;
}
function segDist(px, py, x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1, t = clamp(((px - x0) * dx + (py - y0) * dy) / L2, 0, 1);
  return Math.hypot(px - (x0 + dx * t), py - (y0 + dy * t));
}
function updateHazards(dt) {
  const p = player;
  for (const h of hazards) {
    if (h.fx) { h.life -= dt; if (h.life <= 0) h.dead = true; continue; }
    if (h.type === 'feather') {
      h.x += h.vx * dt; h.y += h.vy * dt; h.life -= dt;
      if (Math.random() < dt * 25) parts.push({ x: h.x, y: h.y, vx: -h.vx * .1, vy: -h.vy * .1, life: .2, max: .2, c: GOLD, r: 1.5 });
      if (h.life <= 0 || h.x < -40 || h.x > VW + 40 || h.y > GROUND || h.y < -80) h.dead = true;
      if (PLATS.some(pl => h.x > pl.x && h.x < pl.x + pl.w && h.y > pl.y && h.y < pl.y + 16)) { h.dead = true; spark(h.x, h.y, 5, GOLD, 300, PI); }
    } else if (h.type === 'bolt') {
      if (h.warn > 0) {                                      // 預告：地上冒電火花
        h.warn -= dt;
        const fy = boltFloor(h.x);
        if (Math.random() < dt * 30) spark(h.x + rand(-14, 14), fy, 1, CYAN, 260, .5, -PI / 2);
        if (h.warn <= 0) {                                   // 劈下來
          const fy2 = boltFloor(h.x);
          bolt(h.x, -20, h.x, fy2, WHITE, 7, .32, 3); bolt(h.x + rand(-6, 6), -20, h.x, fy2, CYAN, 4, .28, 2);
          flare(h.x, fy2, 160, CYAN, .25); spark(h.x, fy2, 16, CYAN, 700, .9, -PI / 2); dust(h.x, fy2, 6);
          shake = Math.max(shake, 7); thunderSound(true);
          if (boss.storm) boss.storm.flash = 1;
        }
        continue;
      }
      h.act -= dt; if (h.act <= -.1) h.dead = true;
    } else if (h.type === 'gale') {
      h.x += h.vx * dt; h.life -= dt;
      if (Math.random() < dt * 30) parts.push({ x: h.x + rand(-20, 20), y: h.y + rand(-30, 30), vx: h.vx * .3, vy: 0, life: .25, max: .25, c: '220,235,255', r: 1.5 });
      if (h.life <= 0 || h.x < -80 || h.x > VW + 80) h.dead = true;
    } else if (h.type === 'zap') {
      const pl = PLATS[h.i];
      if (h.warn > 0) { h.warn -= dt; if (Math.random() < dt * 20) spark(rand(pl.x, pl.x + pl.w), pl.y, 1, CYAN, 200, .6, -PI / 2); continue; }
      h.act -= dt; if (h.act <= 0) h.dead = true;
      if (Math.random() < dt * 25) { const x0 = rand(pl.x, pl.x + pl.w); bolt(x0, pl.y - rand(10, 30), x0 + rand(-40, 40), pl.y, CYAN, 1.6, .08, 0); }
      if (p.ground && p.onPlat === pl) hurtPlayer(1, pl.x + pl.w / 2);
      continue;
    } else if (h.type === 'trail') {
      h.life -= dt; h.act -= dt; if (h.life <= 0) h.dead = true;
      if (h.act > 0 && segDist(pcx(), pcy(), h.x0, h.y0, h.x1, h.y1) < 26) hurtPlayer(1, h.x1);
      continue;
    }
    const box = hzBox(h);
    if (box && overlap(player, box)) { hurtPlayer(1, h.x ?? cx()); if (h.type === 'feather') h.dead = true; }
  }
  hazards = hazards.filter(h => !h.dead);
}
function slashHazards(hb) {                               // 揮劍可以把羽毛打掉
  for (const h of hazards) if (h.type === 'feather' && !h.dead && overlap(hzBox(h), hb)) { h.dead = true; spark(h.x, h.y, 8, GOLD, 450, PI); tone(1700, .06, 'square', .04, .6); }
}
function onDamage(b) {                                    // 半血 → 雷暴
  if (b.hp <= b.maxHp / 2 && b.phase === 1) {
    b.phase = 2; b.gust = null;
    hazards = hazards.filter(h => h.fx);
    setBoss('roar', 1.4); screech(); thunderSound(true); SFX.roar();
  }
}

// ---------------------------------------------------------------------
// 畫：鳥
// ---------------------------------------------------------------------
// 一隻翅膀：肩膀 → 手肘（a1）→ 翅尖（a2），沿著骨頭長出一排羽毛，羽毛都往「後面」（尾巴那邊）長
function drawWing(sx, sy, a1, a2, glow, dark) {
  const L1 = 66, L2 = 92, ex = sx + Math.cos(a1) * L1, ey = sy + Math.sin(a1) * L1, tx = ex + Math.cos(a2) * L2, ty = ey + Math.sin(a2) * L2;
  const back = a => { const d = wrapA(PI - a); return a + .95 * Math.sign(d || 1); };   // 骨頭方向往尾巴那邊轉
  const pts = []; for (let i = 0; i <= 9; i++) { const t = i / 9; pts.push(t < .42 ? [sx + (ex - sx) * t / .42, sy + (ey - sy) * t / .42, a1] : [ex + (tx - ex) * (t - .42) / .58, ey + (ty - ey) * (t - .42) / .58, a2]); }
  // 羽毛（外面那層顏色深、尖端金色）
  for (let i = pts.length - 1; i >= 1; i--) {
    const [x, y, a] = pts[i], fa = back(a), len = 26 + i * 6.5;
    const fx2 = x + Math.cos(fa) * len, fy2 = y + Math.sin(fa) * len, nx = -Math.sin(fa) * 7, ny = Math.cos(fa) * 7;
    g.fillStyle = dark ? '#121734' : i % 2 ? '#1d2558' : '#232d6b';
    g.beginPath(); g.moveTo(x + nx, y + ny); g.quadraticCurveTo(fx2 + nx * .6, fy2 + ny * .6, fx2, fy2); g.quadraticCurveTo(fx2 - nx * .6, fy2 - ny * .6, x - nx, y - ny); g.closePath(); g.fill();
    if (!dark) { g.strokeStyle = `rgba(${glow > .1 ? CYAN : GOLD},${.35 + .5 * glow})`; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x + (fx2 - x) * .55, y + (fy2 - y) * .55); g.lineTo(fx2, fy2); g.stroke(); }
  }
  // 翅膀的骨架（覆羽）
  g.strokeStyle = dark ? '#161c40' : '#2c3880'; g.lineWidth = 16; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(sx, sy); g.lineTo(ex, ey); g.lineTo(tx, ty); g.stroke();
  if (!dark) { g.strokeStyle = `rgba(${GOLD},.85)`; g.lineWidth = 2.2; g.beginPath(); g.moveTo(sx, sy - 6); g.lineTo(ex, ey - 6); g.lineTo(tx, ty); g.stroke(); }
}
function drawBird(x, y, face, tilt, W, white, alpha) {
  g.save(); g.translate(x, y); g.scale(face, 1); g.rotate(tilt * face); g.globalAlpha = alpha;
  const glow = W.glow, P2 = boss.phase === 2;
  if (glow > .05 || P2) { const ag = g.createRadialGradient(0, -10, 10, 0, -10, 170); ag.addColorStop(0, `rgba(${CYAN},${.18 + .25 * glow})`); ag.addColorStop(1, `rgba(${CYAN},0)`); g.fillStyle = ag; g.fillRect(-170, -180, 340, 340); }
  // 後面那隻翅膀（暗一點、稍微錯開）
  drawWing(-4, -20, W.a1 + .12, W.a2 + .1, glow, true);
  // 尾羽
  for (let i = -1; i <= 1; i++) {
    g.fillStyle = white ? '#fff' : i ? '#1a2150' : '#222b66';
    g.beginPath(); g.moveTo(-44, -2 + i * 4); g.quadraticCurveTo(-90, i * 12, -122, i * 20 + 6); g.quadraticCurveTo(-92, i * 12 + 10, -40, 10 + i * 3); g.closePath(); g.fill();
    if (!white) { g.fillStyle = `rgb(${GOLD})`; g.beginPath(); g.moveTo(-122, i * 20 + 6); g.lineTo(-108, i * 18 + 2); g.lineTo(-110, i * 18 + 11); g.closePath(); g.fill(); }
  }
  // 爪子
  if (W.legs > .05) {
    g.strokeStyle = white ? '#fff' : '#c9a23a'; g.lineWidth = 4; g.lineCap = 'round';
    for (const o of [-6, 10]) {
      const lx = o, ly = 18, fx2 = o + 10 * W.legs, fy2 = 18 + 26 * W.legs;
      g.beginPath(); g.moveTo(lx, ly); g.lineTo(fx2, fy2); g.stroke();
      g.lineWidth = 2.4; for (const c of [-.6, 0, .6]) { g.beginPath(); g.moveTo(fx2, fy2); g.lineTo(fx2 + Math.cos(.9 + c) * 9, fy2 + Math.sin(.9 + c) * 9); g.stroke(); } g.lineWidth = 4;
    }
  }
  // 身體：深藍色，肚子比較淡，側面有金色的閃電紋
  const gr = g.createLinearGradient(0, -28, 0, 28); gr.addColorStop(0, white ? '#fff' : '#2a3578'); gr.addColorStop(.55, white ? '#fff' : '#1b2252'); gr.addColorStop(1, white ? '#fff' : '#6d7fc2');
  g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, 58, 27, 0, 0, TAU); g.fill();
  if (!white) {
    g.strokeStyle = `rgba(${P2 ? CYAN : GOLD},${.75 + .25 * Math.sin(boss.ph * 10)})`; g.lineWidth = 2.6; g.lineJoin = 'miter';
    g.beginPath(); g.moveTo(-34, -6); g.lineTo(-12, -14); g.lineTo(-4, -2); g.lineTo(18, -12); g.lineTo(26, 0); g.lineTo(42, -8); g.stroke();
  }
  // 頭：脖子往前、頭可以抬起來（head < 0 是仰頭）
  g.save(); g.translate(48, -14); g.rotate(W.head);
  if (!white) for (let i = 0; i < 3; i++) {               // 頭上往後的冠羽（閃電形）
    g.fillStyle = i === 1 ? `rgb(${CYAN})` : `rgb(${GOLD})`;
    g.beginPath(); g.moveTo(6, -14 + i * 3); g.lineTo(-22 - i * 6, -30 + i * 7); g.lineTo(-12 - i * 4, -20 + i * 6); g.lineTo(-30 - i * 8, -22 + i * 9); g.lineTo(2, -8 + i * 3); g.closePath(); g.fill();
  }
  g.fillStyle = white ? '#fff' : '#26306f'; g.beginPath(); g.ellipse(14, -4, 22, 17, -.15, 0, TAU); g.fill();
  g.fillStyle = white ? '#fff' : '#f2c94c'; g.beginPath(); g.moveTo(30, -10); g.quadraticCurveTo(52, -10, 56, 2); g.quadraticCurveTo(50, -2, 44, 0); g.lineTo(32, 4); g.closePath(); g.fill();   // 鉤狀的嘴
  if (!white) {
    g.fillStyle = `rgb(${CYAN})`; g.beginPath(); g.ellipse(22, -8, 4.5, 3.4, 0, 0, TAU); g.fill();   // 眼睛
    g.fillStyle = '#fff'; g.beginPath(); g.arc(23.5, -9, 1.5, 0, TAU); g.fill();
    g.strokeStyle = '#0d1030'; g.lineWidth = 2; g.beginPath(); g.moveTo(14, -14); g.lineTo(30, -11); g.stroke();   // 眉骨（看起來兇）
  }
  g.restore();
  // 前面那隻翅膀
  drawWing(4, -16, W.a1, W.a2, glow, false);
  g.restore();
}
function draw() {
  const b = boss, fade = b.st === 'dead' ? Math.max(0, b.t / 3) : 1;
  // 地上的影子（高度越高越小、越淡）
  const fy = floorBelow(cx(), b.y + b.h), hgt = Math.max(0, fy - (b.y + b.h)), k = clamp(1 - hgt / 600, .2, 1);
  g.fillStyle = `rgba(0,0,0,${.3 * k})`; g.beginPath(); g.ellipse(cx(), fy + 2, 70 * k, 9 * k, 0, 0, TAU); g.fill();
  drawBird(cx(), cy(), b.face, b.tilt, b.wp, b.flash > 0, b.alpha * fade);
}

// ---------------------------------------------------------------------
// 畫：攻擊物
// ---------------------------------------------------------------------
function drawHazards() {
  for (const h of hazards) {
    const k = h.max ? clamp(h.life / h.max, 0, 1) : 1;
    if (h.type === 'feather') {                            // 金色的羽毛刃
      g.save(); g.translate(h.x, h.y); g.rotate(h.ang);
      g.fillStyle = `rgba(${GOLD},.3)`; g.beginPath(); g.moveTo(-40, 0); g.lineTo(-6, -5); g.lineTo(-6, 5); g.closePath(); g.fill();
      g.fillStyle = '#ffe28a'; g.beginPath(); g.moveTo(12, 0); g.quadraticCurveTo(0, -7, -14, -3); g.lineTo(-14, 3); g.quadraticCurveTo(0, 7, 12, 0); g.fill();
      g.strokeStyle = '#9a6a10'; g.lineWidth = 1; g.beginPath(); g.moveTo(-14, 0); g.lineTo(10, 0); g.stroke();
      g.restore();
    } else if (h.type === 'bolt') {
      const fy = boltFloor(h.x);
      if (h.warn > 0) {                                    // 預告：地面上一圈越來越亮的電光
        const a = clamp(1 - h.warn / h.wt, 0, 1);
        const gr = g.createRadialGradient(h.x, fy, 0, h.x, fy, 44 + 20 * a); gr.addColorStop(0, `rgba(${CYAN},${.15 + .5 * a})`); gr.addColorStop(1, `rgba(${CYAN},0)`);
        g.fillStyle = gr; g.fillRect(h.x - 70, fy - 70, 140, 80);
        g.fillStyle = `rgba(${WHITE},${.4 * a})`; g.beginPath(); g.ellipse(h.x, fy, 26 * a + 4, 4, 0, 0, TAU); g.fill();
      } else if (h.act > -.1) {                            // 劈下來的那一下：一道粗光柱
        const a = clamp((h.act + .1) / .32, 0, 1);
        g.fillStyle = `rgba(${CYAN},${.35 * a})`; g.fillRect(h.x - 26, -40, 52, fy + 40);
        g.fillStyle = `rgba(${WHITE},${.8 * a})`; g.fillRect(h.x - 7, -40, 14, fy + 40);
      }
    } else if (h.type === 'gale') {                        // 風刃：一團旋轉的白色弧線
      g.save(); g.translate(h.x, h.y); g.scale(Math.sign(h.vx), 1);
      for (let i = 0; i < 4; i++) {
        g.strokeStyle = `rgba(225,238,255,${.75 - i * .15})`; g.lineWidth = 4 - i * .7;
        g.beginPath(); g.arc(-i * 14, 0, 30 - i * 3, -1.3 + Math.sin(timer * 20 + i) * .1, 1.3); g.stroke();
      }
      g.restore();
    } else if (h.type === 'zap') {                         // 平台帶電：預告時一閃一閃，通電時整塊亮藍
      const pl = PLATS[h.i];
      const a = h.warn > 0 ? (Math.floor(timer * 10) % 2 ? .45 : .15) : .75 + .25 * Math.sin(timer * 40);
      g.fillStyle = `rgba(${CYAN},${a})`; g.fillRect(pl.x, pl.y - 4, pl.w, 20);
      if (h.warn <= 0) { g.fillStyle = `rgba(${WHITE},${a * .7})`; g.fillRect(pl.x, pl.y - 2, pl.w, 4); }
    } else if (h.type === 'trail') {                       // 俯衝留下的電流
      const a = clamp(h.act / .55, 0, 1) * .9 + .1 * k;
      g.strokeStyle = `rgba(${CYAN},${a * .5})`; g.lineWidth = 22; g.lineCap = 'round'; g.beginPath(); g.moveTo(h.x0, h.y0); g.lineTo(h.x1, h.y1); g.stroke();
      g.strokeStyle = `rgba(${WHITE},${a})`; g.lineWidth = 4; g.beginPath(); g.moveTo(h.x0, h.y0); g.lineTo(h.x1, h.y1); g.stroke();
      if (Math.random() < .5 && h.act > 0) { const t = Math.random(); bolt(h.x0 + (h.x1 - h.x0) * t, h.y0 + (h.y1 - h.y0) * t, h.x0 + (h.x1 - h.x0) * t + rand(-30, 30), h.y0 + (h.y1 - h.y0) * t + rand(-30, 30), CYAN, 1.4, .07, 0); }
    } else if (h.type === 'after') {                       // 俯衝的殘影
      g.save(); g.globalAlpha = k * .35; g.translate(h.x, h.y); g.scale(h.face, 1); g.rotate(h.tilt * h.face);
      g.fillStyle = `rgb(${CYAN})`; g.beginPath(); g.ellipse(0, 0, 58, 27, 0, 0, TAU); g.fill();
      g.restore();
    }
  }
}

// ---------------------------------------------------------------------
// 場景：暴風雨的山頂（背景、雨、平台）
// ---------------------------------------------------------------------
function paintBG(b) {
  let gr = b.createLinearGradient(0, 0, 0, VH);
  gr.addColorStop(0, '#0b0f24'); gr.addColorStop(.5, '#1b2347'); gr.addColorStop(1, '#2b3157');
  b.fillStyle = gr; b.fillRect(0, 0, VW, VH);
  // 一層層的雲
  for (let layer = 0; layer < 3; layer++) {
    b.fillStyle = ['rgba(40,48,92,.75)', 'rgba(30,36,74,.8)', 'rgba(22,27,58,.85)'][layer];
    for (let i = 0; i < 14; i++) { const x = rand(-100, VW + 100), y = 40 + layer * 70 + rand(-30, 30); b.beginPath(); b.ellipse(x, y, rand(120, 260), rand(30, 60), 0, 0, TAU); b.fill(); }
  }
  // 雲裡透出來的光
  gr = b.createRadialGradient(380, 120, 0, 380, 120, 300); gr.addColorStop(0, 'rgba(140,180,255,.18)'); gr.addColorStop(1, 'rgba(140,180,255,0)');
  b.fillStyle = gr; b.fillRect(0, 0, 800, 450);
  // 遠方尖尖的山（兩層）
  [['#1c2245', 520, 210], ['#151a38', 610, 150]].forEach(([c, base, amp], k) => {
    b.fillStyle = c; b.beginPath(); b.moveTo(0, VH);
    let x = 0; while (x <= VW) { b.lineTo(x, base - rand(.2, 1) * amp * (k ? .7 : 1)); x += rand(50, 120); b.lineTo(x, base - rand(0, .25) * amp); x += rand(30, 70); }
    b.lineTo(VW, VH); b.fill();
  });
  // 兩邊的石柱（山頂的遺跡）
  for (const side of [0, 1]) for (let i = 0; i < 3; i++) {
    const x = side ? VW - 30 - i * 26 : 30 + i * 26, top = 120 + i * 70 + rand(0, 40), w = 22 - i * 3;
    gr = b.createLinearGradient(x - w / 2, 0, x + w / 2, 0); gr.addColorStop(0, '#2a2f4e'); gr.addColorStop(.5, '#3b4268'); gr.addColorStop(1, '#22263f');
    b.fillStyle = gr; b.fillRect(x - w / 2, top, w, GROUND - top);
    b.fillStyle = 'rgba(255,214,90,.25)'; b.fillRect(x - w / 2, top + 30, w, 3);
  }
  // 地面：黑色的岩石
  gr = b.createLinearGradient(0, GROUND, 0, VH); gr.addColorStop(0, '#3a3f5c'); gr.addColorStop(1, '#1d2036');
  b.fillStyle = gr; b.fillRect(0, GROUND, VW, VH - GROUND);
  b.fillStyle = 'rgba(160,180,230,.5)'; b.fillRect(0, GROUND, VW, 2);
  for (let i = 0; i < 30; i++) { b.fillStyle = 'rgba(10,12,25,.35)'; b.beginPath(); b.ellipse(rand(0, VW), rand(GROUND + 10, VH), rand(20, 70), rand(2, 5), 0, 0, TAU); b.fill(); }
}
// 雨（純畫面效果，不影響遊戲）
const rain = Array.from({ length: 160 }, () => ({ x: rand(0, VW), y: rand(0, VH), s: rand(.5, 1) }));
let rainT = performance.now();
function drawBack() {
  const b = boss, P2 = b && b.phase === 2, now = performance.now(), dt = Math.min(.05, (now - rainT) / 1000); rainT = now;
  if (P2) {                                                // 雷暴：天色更暗＋閃電照亮整個天空
    g.fillStyle = 'rgba(5,6,20,.35)'; g.fillRect(-60, -60, VW + 120, VH + 120);
    const f = b.storm ? b.storm.flash : 0;
    if (f > 0) { g.fillStyle = `rgba(200,225,255,${f * .25})`; g.fillRect(-60, -60, VW + 120, VH + 120); }
  }
  const n = P2 ? rain.length : rain.length / 2;
  g.strokeStyle = 'rgba(170,195,255,.35)'; g.lineWidth = 1.2; g.beginPath();
  for (let i = 0; i < n; i++) {
    const r = rain[i];
    r.y += (700 + 500 * r.s) * dt; r.x -= 160 * dt;
    if (r.y > GROUND) { r.y = rand(-40, 0); r.x = rand(0, VW + 200); }
    g.moveTo(r.x, r.y); g.lineTo(r.x + 6 * r.s, r.y - 22 * r.s);
  }
  g.stroke();
}
function drawPlat(pl) {                                    // 石板平台：上面有發光的符文
  const gr = g.createLinearGradient(0, pl.y, 0, pl.y + 18); gr.addColorStop(0, '#6b7398'); gr.addColorStop(1, '#2c3150');
  g.fillStyle = gr; g.beginPath(); g.roundRect ? g.roundRect(pl.x, pl.y, pl.w, 18, 4) : g.rect(pl.x, pl.y, pl.w, 18); g.fill();
  g.fillStyle = 'rgba(200,215,255,.7)'; g.fillRect(pl.x + 4, pl.y, pl.w - 8, 2);
  g.fillStyle = 'rgba(255,214,90,.55)';
  for (let x = pl.x + 20; x < pl.x + pl.w - 14; x += 40) { g.beginPath(); g.moveTo(x, pl.y + 9); g.lineTo(x + 5, pl.y + 5); g.lineTo(x + 3, pl.y + 9); g.lineTo(x + 8, pl.y + 13); g.lineTo(x + 2, pl.y + 11); g.closePath(); g.fill(); }
  g.fillStyle = 'rgba(30,34,60,.9)';                       // 底下掉落的碎石
  for (let x = pl.x + 16; x < pl.x + pl.w - 10; x += 34) { const h = 6 + (x * 7 % 9); g.beginPath(); g.moveTo(x - 6, pl.y + 17); g.lineTo(x + 6, pl.y + 17); g.lineTo(x + 1, pl.y + 17 + h); g.fill(); }
}

BOSSES['thunder-hawk'] = {
  name: '雷鷹・霹靂', name2: '雷鷹・霹靂・雷暴',
  create, update, updateHazards, draw, drawHazards, hzBox, onDamage, slashHazards,
  status: b => b.st === 'landed' ? '落地！' : '',
  paintBG, drawBack, drawPlat, noSnow: true, band: ['#2a2d47', '#14162a'],
  hint: b => b.phase === 2 ? '提示：平台先閃藍光才會通電，看到就換位置；落雷打到平台會停，可以躲在平台底下' : '提示：它在空中時跳上平台打；俯衝落地後會停一下，那是最好的輸出時機；翅膀收起、眼睛一閃就是要俯衝了'
};
})();
