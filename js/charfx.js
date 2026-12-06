// =====================================================================
// 角色特效風格：每個角色的特效長得不一樣（不只是換顏色）
//   角色檔案寫 fx: 'storm' | 'wind' | 'stone' | 'flame' | 'holy'
//   storm 雷（紫鳶）：分岔閃電、電火花、X 字斬痕、鋸齒電環；重擊＝天上劈下一道雷
//   wind  風（青嵐）：螺旋風圈、飛舞的葉子、細長風痕；重擊＝小龍捲
//   stone 岩（岩鐵）：飛濺的石塊、塵土、地面震波；重擊＝地面裂開
//   flame 炎（緋羽）：火焰炸開、往上飄的火星、紅色羽毛；重擊＝火柱
//   holy  光（白芷）：金色十字光、往上飄的光點、光環；重擊＝天上照下一道光柱
//   shadow 影（玄燕）：細細的銀色刀痕、黑紫色的煙、斷開的影環；重擊＝一彎巨大的黑月斬
// 用法：
//   ・角色檔案裡用 pSpark／pFlare／pRing／pGlint（角色專用版）代替 spark／flare／ring／glint
//     → 照角色的風格畫；Boss 用的還是原本的（不受影響）
//   ・普攻打中（hitFX）和揮劍的月牙（swingFX）也照風格畫（js/effects.js 會呼叫 styleHit／styleSwing）
// 這些特效只是外觀，跟判定無關
// =====================================================================
const fxStyle = () => (typeof TH === 'function' && TH() && TH().fx) || null;   // TH 是 const（不在 window 上），所以用 typeof 檢查

// ---------- 角色專用的基本特效 ----------
function pSpark(x, y, n, c, spd = 700, spread = PI, dir = 0) {
  const st = fxStyle();
  if (st === 'storm') {                                         // 電火花：短短的鋸齒閃電＋一般火花
    for (let i = 0; i < Math.max(1, Math.round(n / 5)); i++) { const a = dir + rand(-spread, spread), L = rand(.05, .09) * spd; bolt(x, y, x + Math.cos(a) * L, y + Math.sin(a) * L, c, 1.6, .16, 0); }
    return spark(x, y, Math.ceil(n * .5), c, spd, spread, dir);
  }
  if (st === 'flame') {                                         // 火星：往外噴之後慢慢往上飄
    for (let i = 0; i < n; i++) { const a = dir + rand(-spread, spread), s = rand(spd * .2, spd * .6);
      parts.push({ cfx: 'ember', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, drag: 4, gv: -160, life: rand(.4, .8), max: .8, c, r: rand(1.5, 3.2), ph: rand(0, 6) }); }
    return;
  }
  if (st === 'stone') {                                         // 碎石：小石塊彈出去掉下來
    for (let i = 0; i < Math.ceil(n * .6); i++) rockChip(x, y, dir, spread, spd * .7, c);
    return;
  }
  if (st === 'wind') {                                          // 風痕：細長、很快、往外拉長
    for (let i = 0; i < n; i++) { const a = dir + rand(-spread, spread), s = rand(spd * .6, spd * 1.2);
      parts.push({ cfx: 'streak', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, drag: 5, life: rand(.18, .35), max: .35, c, w: rand(1, 2) }); }
    for (let i = 0; i < Math.ceil(n / 4); i++) leaf(x, y, c);
    return;
  }
  if (st === 'shadow') {                                        // 影：銀色細刀痕往外射＋幾團黑紫色的煙
    for (let i = 0; i < n; i++) { const a = dir + rand(-spread, spread), s = rand(spd * .7, spd * 1.3);
      parts.push({ cfx: 'streak', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, drag: 7, life: rand(.14, .26), max: .26, c: i % 3 ? '226,232,240' : c, w: rand(.8, 1.6) }); }
    for (let i = 0; i < Math.ceil(n / 5); i++) smoke(x, y, c);
    return;
  }
  if (st === 'holy') {                                          // 光點：軟軟的亮點慢慢往上飄
    for (let i = 0; i < n; i++) { const a = dir + rand(-spread, spread), s = rand(spd * .1, spd * .35);
      parts.push({ cfx: 'mote', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, drag: 3, gv: -60, life: rand(.5, .9), max: .9, c, r: rand(2, 4), ph: rand(0, 6) }); }
    return;
  }
  spark(x, y, n, c, spd, spread, dir);
}
function pFlare(x, y, size, c, life = .22) {
  const st = fxStyle();
  if (st === 'storm') { flare(x, y, size * .7, c, life); for (let i = 0; i < 3; i++) { const a = rand(0, TAU), L = size * rand(.45, .8); bolt(x, y, x + Math.cos(a) * L, y + Math.sin(a) * L, c, 2, life, 1); } return; }
  if (st === 'flame') { parts.push({ flame: true, x, y, tongues: Array.from({ length: 7 }, (_, i) => ({ a: -PI / 2 + (i - 3) * .45 + rand(-.15, .15), len: size * rand(.35, .6), w: size * rand(.08, .13), bend: rand(-1, 1), ph: rand(0, 6) })), life: life * 2, max: life * 2, c, d: '255,235,170' }); return; }
  if (st === 'stone') { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + rand(-.3, .3); parts.push({ puff: true, x: x + Math.cos(a) * size * .15, y: y + Math.sin(a) * size * .1, vx: Math.cos(a) * size * .8, vy: Math.sin(a) * size * .5 - 30, life: life * 2.5, max: life * 2.5, c: '170,140,110', r: size * .12 }); } return; }
  if (st === 'wind') { parts.push({ cfx: 'swirl', x, y, life: life * 1.8, max: life * 1.8, c, r: size * .45, rot: rand(0, TAU), dir: Math.random() < .5 ? 1 : -1 }); return; }
  if (st === 'holy') { parts.push({ cfx: 'cross', x, y, life: life * 1.8, max: life * 1.8, c, s: size * .6 }); return; }
  if (st === 'shadow') { parts.push({ cfx: 'umbra', x, y, life: life * 1.6, max: life * 1.6, c, r: size * .5 }); for (let i = 0; i < 3; i++) smoke(x, y, c); return; }
  flare(x, y, size, c, life);
}
function pRing(x, y, c, delay = 0) {
  const st = fxStyle(), base = { x, y, life: .45 + delay, max: .45, delay, c };
  if (st === 'storm') return parts.push(Object.assign(base, { cfx: 'zring', seed: rand(0, 99) }));
  if (st === 'flame') return parts.push(Object.assign(base, { cfx: 'fring', seed: rand(0, 99) }));
  if (st === 'stone') return parts.push(Object.assign(base, { cfx: 'shock' }));
  if (st === 'wind') return parts.push(Object.assign(base, { cfx: 'swirl', r: 70, rot: rand(0, TAU), dir: 1, grow: true }));
  if (st === 'holy') return parts.push(Object.assign(base, { cfx: 'halo', rot: rand(0, TAU) }));
  if (st === 'shadow') return parts.push(Object.assign(base, { cfx: 'cring', rot: rand(0, TAU) }));
  ring(x, y, c, delay);
}
function pGlint(x, y, c, vx = 0, vy = 0, life = .45) {
  const st = fxStyle();
  if (st === 'flame') return parts.push({ cfx: 'ember', x, y, vx, vy, drag: 3, gv: -120, life, max: life, c, r: rand(1.5, 3), ph: rand(0, 6) });
  if (st === 'wind') return leaf(x, y, c, vx, vy);
  if (st === 'holy') return parts.push({ cfx: 'mote', x, y, vx, vy, drag: 3, gv: -50, life, max: life, c, r: rand(2, 3.5), ph: rand(0, 6) });
  glint(x, y, c, vx, vy, life);
}
function smoke(x, y, c) {                                       // 黑紫色的煙：慢慢變大、變淡（不發光）
  parts.push({ cfx: 'smoke', x: x + rand(-8, 8), y: y + rand(-8, 8), vx: rand(-70, 70), vy: rand(-80, -10), drag: 3, life: rand(.4, .7), max: .7, c, r: rand(7, 13) });
}
function leaf(x, y, c, vx = rand(-160, 160), vy = rand(-220, -60)) {
  parts.push({ cfx: 'leaf', x, y, vx, vy, drag: 2.2, gv: 80, life: rand(.6, 1.1), max: 1.1, c, s: rand(4, 7), rot: rand(0, TAU), vr: rand(-9, 9), ph: rand(0, 6) });
}
function feather(x, y, c) {
  parts.push({ cfx: 'feather', x, y, vx: rand(-140, 140), vy: rand(-200, -60), drag: 2.6, gv: 70, life: rand(.8, 1.3), max: 1.3, c, s: rand(7, 11), rot: rand(0, TAU), vr: rand(-5, 5), ph: rand(0, 6) });
}
function rockChip(x, y, dir, spread, spd, c) {
  const n = 4 + Math.floor(rand(0, 3)), s = rand(3, 7), pts = [];
  for (let k = 0; k < n; k++) { const a = k / n * TAU + rand(-.3, .3); pts.push([Math.cos(a) * s * rand(.6, 1.2), Math.sin(a) * s * rand(.6, 1.2)]); }
  const a = dir + rand(-spread, spread), sp = rand(spd * .4, spd);
  parts.push({ debris: true, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - rand(100, 260), grav: 1, rot: rand(0, 6), vr: rand(-12, 12), pts, life: rand(.5, .9), max: .9, c: Math.random() < .5 ? '120,96,74' : '86,68,54' });
}

// ---------- 普攻打中（hitFX 呼叫；回傳 true＝已經畫好，不用畫預設的墨水特效）----------
function styleHit(x, y, heavy) {
  const st = fxStyle(); if (!st) return false;
  const c = TH().main, p = player, dir = p.face < 0 ? PI : 0;
  if (st === 'storm') {
    parts.push({ cfx: 'xcut', x, y, life: heavy ? .24 : .16, max: heavy ? .24 : .16, c, s: heavy ? 70 : 44, rot: rand(-.3, .3) });
    for (let i = 0; i < (heavy ? 5 : 3); i++) { const a = dir + rand(-1.3, 1.3), L = rand(50, heavy ? 130 : 90); bolt(x, y, x + Math.cos(a) * L, y + Math.sin(a) * L, c, heavy ? 2.6 : 2, .2, 1); }
    spark(x, y, heavy ? 10 : 5, '255,255,255', 500, PI);
    if (heavy) { bolt(x + rand(-20, 20), y - 420, x, y, c, 5, .3, 3); parts.push({ cfx: 'zring', x, y, life: .4, max: .4, delay: 0, c, seed: rand(0, 99), big: true }); }
    return true;
  }
  if (st === 'wind') {
    parts.push({ cfx: 'swirl', x, y, life: .4, max: .4, c, r: heavy ? 60 : 36, rot: rand(0, TAU), dir: p.face });
    for (let i = 0; i < (heavy ? 8 : 4); i++) leaf(x, y, i % 2 ? c : '190,235,200');
    for (let i = 0; i < (heavy ? 8 : 4); i++) { const a = dir + rand(-.5, .5), s = rand(600, 1100); parts.push({ cfx: 'streak', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, drag: 6, life: .25, max: .25, c, w: 1.4 }); }
    if (heavy) parts.push({ cfx: 'twister', x, y: floorBelow(x, y), life: .7, max: .7, c });
    return true;
  }
  if (st === 'stone') {
    for (let i = 0; i < (heavy ? 12 : 6); i++) rockChip(x, y, dir, 1.1, 650, c);
    for (let i = 0; i < (heavy ? 4 : 2); i++) parts.push({ puff: true, x: x + rand(-18, 18), y: y + rand(-12, 12), vx: rand(-60, 60), vy: rand(-50, -10), life: .6, max: .6, c: '175,145,115', r: heavy ? 18 : 11 });
    parts.push({ star: true, x, y, size: heavy ? 60 : 36, c, life: .12, max: .12, rot: 0 });
    if (heavy) { const gy = floorBelow(x, y); parts.push({ crack: true, lines: makeCrack(x, gy), life: .8, max: .8 }); parts.push({ cfx: 'shock', x, y: gy, life: .45, max: .45, delay: 0, c, big: true }); dust(x, gy, 8); }
    return true;
  }
  if (st === 'flame') {
    parts.push({ flame: true, x, y, tongues: Array.from({ length: heavy ? 7 : 4 }, () => ({ a: -PI / 2 + rand(-1, 1), len: rand(30, heavy ? 80 : 55), w: rand(6, heavy ? 13 : 9), bend: rand(-1, 1), ph: rand(0, 6) })), life: .45, max: .45, c, d: '255,226,150' });
    for (let i = 0; i < (heavy ? 12 : 6); i++) { const a = dir + rand(-1.2, 1.2), s = rand(120, 420); parts.push({ cfx: 'ember', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, drag: 4, gv: -160, life: rand(.4, .8), max: .8, c: Math.random() < .5 ? c : '255,200,110', r: rand(1.5, 3), ph: rand(0, 6) }); }
    for (let i = 0; i < (heavy ? 3 : 1); i++) feather(x, y, c);
    if (heavy) parts.push({ cfx: 'firecol', x, y: floorBelow(x, y), life: .5, max: .5, c });
    return true;
  }
  if (st === 'holy') {
    parts.push({ cfx: 'cross', x, y, life: heavy ? .45 : .32, max: heavy ? .45 : .32, c, s: heavy ? 60 : 38 });
    for (let i = 0; i < (heavy ? 10 : 5); i++) parts.push({ cfx: 'mote', x: x + rand(-22, 22), y: y + rand(-22, 22), vx: rand(-60, 60), vy: rand(-120, -30), drag: 2, gv: -40, life: rand(.5, .9), max: .9, c: Math.random() < .5 ? c : '255,255,235', r: rand(2, 4), ph: rand(0, 6) });
    parts.push({ cfx: 'halo', x, y, life: .4, max: .4, delay: 0, c, rot: rand(0, TAU) });
    if (heavy) parts.push({ cfx: 'beam', x, y: floorBelow(x, y), life: .5, max: .5, c });
    return true;
  }
  if (st === 'shadow') {
    parts.push({ cfx: 'slits', x, y, life: heavy ? .22 : .15, max: heavy ? .22 : .15, c, n: heavy ? 4 : 2, L: heavy ? 90 : 60, rot: rand(0, PI), seed: rand(0, 99) });
    for (let i = 0; i < (heavy ? 4 : 2); i++) smoke(x, y, c);
    for (let i = 0; i < (heavy ? 8 : 4); i++) { const a = dir + rand(-1, 1), s = rand(500, 1000); parts.push({ cfx: 'streak', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, drag: 7, life: .2, max: .2, c: '226,232,240', w: 1.1 }); }
    if (heavy) { parts.push({ cfx: 'moon', x, y, life: .32, max: .32, c, dir: p.face, r: 70 }); feather(x, y, '40,30,60'); feather(x, y, c); }
    return true;
  }
  return false;
}

// ---------- 突刺：刀芒旁邊加上風格的東西 ----------
function styleThrust(hx, hy, th, heavy) {
  const st = fxStyle(), c = TH().main, L = (heavy ? 380 : 240) * FXS, ex = hx + Math.cos(th) * L, ey = hy + Math.sin(th) * L;
  if (st === 'storm') bolt(hx, hy, ex, ey, c, heavy ? 3 : 2, .2, 2);
  else if (st === 'flame') for (let i = 0; i < (heavy ? 10 : 6); i++) { const u = rand(.2, 1); parts.push({ cfx: 'ember', x: hx + (ex - hx) * u, y: hy + (ey - hy) * u, vx: rand(-60, 60), vy: rand(-160, -40), drag: 3, gv: -120, life: rand(.4, .7), max: .7, c: Math.random() < .5 ? c : '255,210,120', r: rand(1.5, 3), ph: rand(0, 6) }); }
  else if (st === 'holy') for (let i = 0; i < 4; i++) { const u = (i + 1) / 5; parts.push({ cfx: 'cross', x: hx + (ex - hx) * u, y: hy + (ey - hy) * u, life: .25, max: .25, c, s: 14 }); }
  else if (st === 'wind') for (let i = 0; i < 6; i++) parts.push({ cfx: 'streak', x: hx, y: hy + rand(-10, 10), vx: Math.cos(th) * rand(900, 1400), vy: Math.sin(th) * rand(900, 1400), drag: 5, life: .25, max: .25, c, w: 1.4 });
  else if (st === 'stone') for (let i = 0; i < 5; i++) rockChip(ex, ey, th, .6, 500, c);
  else if (st === 'shadow') { for (let i = 0; i < 5; i++) { const u = rand(.1, .9); smoke(hx + (ex - hx) * u, hy + (ey - hy) * u, c); }
    for (let i = 0; i < 4; i++) parts.push({ cfx: 'streak', x: hx, y: hy + rand(-8, 8), vx: Math.cos(th) * rand(1100, 1600), vy: Math.sin(th) * rand(1100, 1600), drag: 5, life: .22, max: .22, c: '226,232,240', w: 1.2 }); }
}

// ---------- 揮劍的月牙：照風格加上不同的邊（drawAnimPart 畫完月牙之後呼叫）----------
function styleSwing(q, glow) {
  const st = q.style; if (!st || glow) return;
  const k = q.life / q.max, age = q.max - q.life, head = Math.min(1, age / (q.max * .3)), dth = q.a1 - q.a0;
  const at = (u, r) => [Math.cos(q.a0 + dth * u * head) * r, Math.sin(q.a0 + dth * u * head) * r];
  g.save(); g.translate(q.x, q.y); g.lineCap = 'round'; g.lineJoin = 'round';
  if (st === 'storm') {                                         // 外緣兩條會閃的鋸齒閃電
    for (const [w, col] of [[3, `rgba(${q.c},${k})`], [1.2, `rgba(255,255,255,${k})`]]) {
      g.strokeStyle = col; g.lineWidth = w; g.beginPath();
      for (let i = 0; i <= 14; i++) { const [x, y] = at(.15 + .85 * i / 14, q.r * (1.02 + (i % 2 ? .07 : -.03) * Math.random())); i ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
    }
  } else if (st === 'flame') {                                  // 外緣一排往外竄的火舌
    for (let i = 0; i < 9; i++) {
      const u = .2 + .8 * i / 8, [x, y] = at(u, q.r), a = q.a0 + dth * u * head, L = q.r * (.12 + .1 * Math.sin(age * 40 + i * 2)) * k;
      g.fillStyle = i % 2 ? `rgba(255,214,120,${k})` : `rgba(${q.c},${k})`;
      g.beginPath(); g.moveTo(x + Math.cos(a + PI / 2) * 5, y + Math.sin(a + PI / 2) * 5); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.lineTo(x - Math.cos(a + PI / 2) * 5, y - Math.sin(a + PI / 2) * 5); g.fill();
    }
  } else if (st === 'stone') {                                  // 厚重：外緣一圈土色的粗邊
    g.strokeStyle = `rgba(150,118,90,${k * .9})`; g.lineWidth = 7 * k + 2;
    g.beginPath(); g.arc(0, 0, q.r * 1.03, q.a0 + dth * head * .2, q.a0 + dth * head, dth < 0); g.stroke();
  } else if (st === 'wind') {                                   // 三條細細的風痕
    for (let j = 0; j < 3; j++) { g.strokeStyle = `rgba(${j === 1 ? '255,255,255' : q.c},${k * .8})`; g.lineWidth = 1.4;
      g.beginPath(); g.arc(0, 0, q.r * (1.06 + j * .07), q.a0 + dth * head * (.3 + j * .1), q.a0 + dth * head, dth < 0); g.stroke(); }
  } else if (st === 'shadow') {                                 // 一條銀色細邊＋內側一層黑影
    g.strokeStyle = `rgba(20,14,34,${k * .55})`; g.lineWidth = 6 * k + 1;
    g.beginPath(); g.arc(0, 0, q.r * .9, q.a0 + dth * head * .25, q.a0 + dth * head, dth < 0); g.stroke();
    g.strokeStyle = `rgba(240,244,255,${k})`; g.lineWidth = 1.3;
    g.beginPath(); g.arc(0, 0, q.r * 1.05, q.a0 + dth * head * .15, q.a0 + dth * head, dth < 0); g.stroke();
  } else if (st === 'holy') {                                   // 沿著月牙一排亮亮的小十字
    for (let i = 0; i < 6; i++) { const [x, y] = at(.2 + .8 * i / 5, q.r * .92), s = 6 * k * (.6 + .4 * Math.sin(age * 30 + i));
      g.fillStyle = `rgba(255,255,240,${k})`; g.beginPath(); g.moveTo(x - s, y); g.lineTo(x, y - s * .25); g.lineTo(x + s, y); g.lineTo(x, y + s * .25); g.fill();
      g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s * .25, y); g.lineTo(x, y + s); g.lineTo(x - s * .25, y); g.fill(); }
  }
  g.restore();
}

// ---------- 新特效的畫法（drawPart 會先問這裡）----------
function sprDot(col) { return SPRA.get('dot|' + col, 36, 36, c => { c.fillStyle = `rgb(${col})`; c.beginPath(); c.arc(18, 18, 16, 0, TAU); c.fill(); }); }   // 實心小圓（半徑 16）
function drawCharFX(q, glow) {
  const k = clamp(q.life / q.max, 0, 1), t = 1 - k;
  switch (q.cfx) {
    case 'ember': {                                             // 火星：會閃的小亮點
      const fl = .6 + .4 * Math.sin(q.ph + (q.max - q.life) * 25), r = q.r * (glow ? 2.4 : 1);
      const sp = sprDot(glow ? q.c : '255,240,200');                // 特效圖庫（js/fxatlas.js）
      if (sp) { SPRA.put(sp, q.x, q.y, r * 2 * 36 / 32, r * 2 * 36 / 32, (glow ? k : Math.min(1, k * 1.5)) * fl); return true; }
      g.fillStyle = glow ? `rgba(${q.c},${k * fl})` : `rgba(255,240,200,${Math.min(1, k * 1.5) * fl})`;
      g.beginPath(); g.arc(q.x, q.y, r, 0, TAU); g.fill(); return true;
    }
    case 'mote': {                                              // 光點：外面一圈柔光
      const fl = .7 + .3 * Math.sin(q.ph + (q.max - q.life) * 12), r = q.r * (glow ? 3 : 1.6);
      const sp = SPRA.radial([[0, '255,255,245', 1], [1, q.c, 0]]);
      if (sp) { SPRA.put(sp, q.x, q.y, r * 2, r * 2, k * fl); return true; }
      const gr = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, r); gr.addColorStop(0, `rgba(255,255,245,${k * fl})`); gr.addColorStop(1, `rgba(${q.c},0)`);
      g.fillStyle = gr; g.beginPath(); g.arc(q.x, q.y, r, 0, TAU); g.fill(); return true;
    }
    case 'streak': {                                            // 風痕：細長的線
      if (glow) return true;
      const a = Math.atan2(q.vy, q.vx), L = Math.hypot(q.vx, q.vy) * .06 + 6;
      g.strokeStyle = `rgba(${q.c},${k})`; g.lineWidth = q.w; g.lineCap = 'round';
      g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(q.x - Math.cos(a) * L, q.y - Math.sin(a) * L); g.stroke(); return true;
    }
    case 'leaf': case 'feather': {                              // 葉子／羽毛：一邊轉一邊飄
      if (glow) return true;
      const sw = Math.sin(q.ph + (q.max - q.life) * 6) * .8;
      g.save(); g.translate(q.x + sw * 4, q.y); g.rotate(q.rot); g.globalAlpha = Math.min(1, k * 2);
      if (q.cfx === 'leaf') { g.fillStyle = `rgb(${q.c})`; g.beginPath(); g.ellipse(0, 0, q.s, q.s * .45, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-q.s, 0); g.lineTo(q.s, 0); g.stroke(); }
      else { g.fillStyle = `rgb(${q.c})`; g.beginPath(); g.moveTo(-q.s, 0); g.quadraticCurveTo(0, -q.s * .45, q.s, 0); g.quadraticCurveTo(0, q.s * .3, -q.s, 0); g.fill();
        g.strokeStyle = 'rgba(255,230,210,.8)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-q.s * 1.2, 0); g.lineTo(q.s, 0); g.stroke(); }
      g.restore(); return true;
    }
    case 'xcut': {                                              // X 字斬痕
      const L = q.s * (.5 + .5 * Math.min(1, t * 5)), w = 4 * k + 1;
      g.save(); g.translate(q.x, q.y); g.rotate(q.rot);
      for (const a of [PI / 4, -PI / 4]) { g.save(); g.rotate(a);
        g.fillStyle = glow ? `rgba(${q.c},${k})` : `rgba(${q.c},${k})`; g.beginPath(); g.moveTo(-L, 0); g.lineTo(0, -w); g.lineTo(L, 0); g.lineTo(0, w); g.fill();
        if (!glow) { g.fillStyle = `rgba(255,255,255,${k})`; g.beginPath(); g.moveTo(-L, 0); g.lineTo(0, -w * .4); g.lineTo(L, 0); g.lineTo(0, w * .4); g.fill(); }
        g.restore(); }
      g.restore(); return true;
    }
    case 'zring': {                                             // 鋸齒電環
      if (q.life > q.max) return true;
      const R = 8 + t * (q.big ? 120 : 60), n = 22;
      g.strokeStyle = `rgba(${glow ? q.c : '255,255,255'},${k})`; g.lineWidth = (glow ? 4 : 2) * k + 1; g.beginPath();
      for (let i = 0; i <= n; i++) { const a = i / n * TAU, rr = R * (1 + (i % 2 ? .12 : -.08) * Math.sin(q.seed + i * 7 + t * 20)); i ? g.lineTo(q.x + Math.cos(a) * rr, q.y + Math.sin(a) * rr) : g.moveTo(q.x + Math.cos(a) * rr, q.y + Math.sin(a) * rr); }
      g.stroke(); return true;
    }
    case 'fring': {                                             // 火環：波浪狀、往外燒
      if (q.life > q.max) return true;
      const R = 8 + t * 70, n = 28;
      g.fillStyle = `rgba(${q.c},${k * .8})`; g.beginPath();
      for (let i = 0; i <= n; i++) { const a = i / n * TAU, rr = R + (i % 2 ? 10 * k : 0) + 3 * Math.sin(q.seed + i + t * 30); i ? g.lineTo(q.x + Math.cos(a) * rr, q.y + Math.sin(a) * rr) : g.moveTo(q.x + Math.cos(a) * rr, q.y + Math.sin(a) * rr); }
      for (let i = n; i >= 0; i--) { const a = i / n * TAU, rr = R * .82; g.lineTo(q.x + Math.cos(a) * rr, q.y + Math.sin(a) * rr); }
      g.fill(); return true;
    }
    case 'shock': {                                             // 地面震波：扁扁的橢圓往兩邊擴散
      if (q.life > q.max) return true;
      const R = 10 + t * (q.big ? 170 : 90);
      g.strokeStyle = `rgba(${glow ? q.c : '200,170,140'},${k})`; g.lineWidth = (q.big ? 7 : 4) * k + 1;
      g.beginPath(); g.ellipse(q.x, q.y, R, R * .22, 0, 0, TAU); g.stroke(); return true;
    }
    case 'swirl': {                                             // 螺旋風圈
      if (q.life > q.max) return true;
      const R = q.r * (q.grow ? .3 + t : .6 + .6 * t), rot = q.rot + q.dir * t * 7;
      g.strokeStyle = `rgba(${glow ? q.c : '235,255,240'},${k})`; g.lineWidth = (glow ? 3.5 : 1.8) * k + .6;
      for (let j = 0; j < 3; j++) { g.beginPath(); const a0 = rot + j * TAU / 3; for (let i = 0; i <= 12; i++) { const a = a0 + i / 12 * 2.2 * q.dir, rr = R * (.35 + .65 * i / 12); i ? g.lineTo(q.x + Math.cos(a) * rr, q.y + Math.sin(a) * rr * .8) : g.moveTo(q.x + Math.cos(a) * rr, q.y + Math.sin(a) * rr * .8); } g.stroke(); }
      return true;
    }
    case 'halo': {                                              // 光環：兩圈＋一圈短刻度，慢慢轉
      if (q.life > q.max) return true;
      const R = 10 + EASE.out(t) * 60, rot = q.rot + t * 2;
      g.strokeStyle = `rgba(${glow ? q.c : '255,250,225'},${k})`; g.lineWidth = (glow ? 4 : 2) * k + .5;
      g.beginPath(); g.arc(q.x, q.y, R, 0, TAU); g.stroke();
      g.beginPath(); g.arc(q.x, q.y, R * .78, 0, TAU); g.stroke();
      for (let i = 0; i < 12; i++) { const a = rot + i / 12 * TAU; g.beginPath(); g.moveTo(q.x + Math.cos(a) * R * .8, q.y + Math.sin(a) * R * .8); g.lineTo(q.x + Math.cos(a) * R * .97, q.y + Math.sin(a) * R * .97); g.stroke(); }
      return true;
    }
    case 'cross': {                                             // 金色十字光（細長、上下比較長）
      const s = q.s * (.4 + .6 * EASE.out(Math.min(1, t * 4))), al = k;
      g.save(); g.translate(q.x, q.y);
      g.fillStyle = glow ? `rgba(${q.c},${al})` : `rgba(255,252,235,${al})`;
      g.beginPath(); g.moveTo(0, -s * 1.3); g.lineTo(s * .07, 0); g.lineTo(0, s * 1.3); g.lineTo(-s * .07, 0); g.fill();
      g.beginPath(); g.moveTo(-s * .8, -s * .15); g.lineTo(0, -s * .2); g.lineTo(s * .8, -s * .15); g.lineTo(0, -s * .1); g.fill();
      g.restore(); return true;
    }
    case 'beam': case 'firecol': {                              // 光柱（光）／火柱（炎）：從地面直直往上
      const w = (q.cfx === 'beam' ? 34 : 30) * (.4 + .6 * k), H = 300 * EASE.out(Math.min(1, t * 5));   // 細一點、矮一點，才不會擋住 Boss
      const gr = g.createLinearGradient(0, q.y - H, 0, q.y);
      if (q.cfx === 'beam') { gr.addColorStop(0, `rgba(${q.c},0)`); gr.addColorStop(.5, `rgba(255,250,225,${k * .7})`); gr.addColorStop(1, `rgba(255,255,255,${k})`); }
      else { gr.addColorStop(0, `rgba(${q.c},0)`); gr.addColorStop(.6, `rgba(${q.c},${k * .8})`); gr.addColorStop(1, `rgba(255,220,140,${k})`); }
      g.fillStyle = gr;
      if (q.cfx === 'beam') g.fillRect(q.x - w / 2, q.y - H, w, H);
      else { g.beginPath(); g.moveTo(q.x - w / 2, q.y); for (let i = 0; i <= 8; i++) g.lineTo(q.x - w / 2 + Math.sin(i * 1.7 + t * 30) * 6 * k, q.y - H * i / 8); g.lineTo(q.x, q.y - H - 20); for (let i = 8; i >= 0; i--) g.lineTo(q.x + w / 2 + Math.sin(i * 1.3 + t * 30) * 6 * k, q.y - H * i / 8); g.fill(); }
      return true;
    }
    case 'smoke': {                                             // 黑紫色的煙（發光層不畫）
      if (glow) return true;
      const r = q.r * (1 + t * 1.4);
      const sp = SPRA.radial([[0, '24,16,40', .55], [.6, q.c, .22], [1, q.c, 0]]);
      if (sp) { SPRA.put(sp, q.x, q.y, r * 2, r * 2, k); return true; }
      const gr = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, r); gr.addColorStop(0, `rgba(24,16,40,${.55 * k})`); gr.addColorStop(.6, `rgba(${q.c},${.22 * k})`); gr.addColorStop(1, `rgba(${q.c},0)`);
      g.fillStyle = gr; g.beginPath(); g.arc(q.x, q.y, r, 0, TAU); g.fill(); return true;
    }
    case 'umbra': {                                             // 影爆：中間暗、外圈一道紫色的邊往外擴
      const R = q.r * (.4 + .9 * EASE.out(t));
      if (glow) { g.strokeStyle = `rgba(${q.c},${k})`; g.lineWidth = 6 * k; g.beginPath(); g.arc(q.x, q.y, R, 0, TAU); g.stroke(); return true; }
      const gr = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, R); gr.addColorStop(0, `rgba(16,10,28,${.6 * k})`); gr.addColorStop(.75, `rgba(16,10,28,${.25 * k})`); gr.addColorStop(1, `rgba(${q.c},${.8 * k})`);
      g.fillStyle = gr; g.beginPath(); g.arc(q.x, q.y, R, 0, TAU); g.fill(); return true;
    }
    case 'cring': {                                             // 斷開的影環：四段弧，一邊轉一邊擴散
      if (q.life > q.max) return true;
      const R = 10 + EASE.out(t) * 64, rot = q.rot + t * 4;
      g.strokeStyle = `rgba(${glow ? q.c : '236,232,255'},${k})`; g.lineWidth = (glow ? 4 : 2) * k + .6;
      for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(q.x, q.y, R, rot + i * PI / 2, rot + i * PI / 2 + 1.1); g.stroke(); }
      return true;
    }
    case 'slits': {                                             // 刀痕：幾條很細、很長的銀色斬線交叉
      const grow = Math.min(1, t * 6);
      for (let i = 0; i < q.n; i++) {
        const a = q.rot + i * PI / q.n + Math.sin(q.seed + i) * .3, L = q.L * (.8 + .3 * Math.sin(q.seed * 3 + i)) * grow, w = 2.6 * k + .4;
        const cx = Math.cos(a), sy = Math.sin(a);
        g.fillStyle = glow ? `rgba(${q.c},${k})` : `rgba(245,247,255,${k})`;
        g.beginPath(); g.moveTo(q.x - cx * L, q.y - sy * L); g.lineTo(q.x - sy * w, q.y + cx * w); g.lineTo(q.x + cx * L, q.y + sy * L); g.lineTo(q.x + sy * w, q.y - cx * w); g.fill();
      }
      return true;
    }
    case 'moon': {                                              // 黑月斬：一彎很大的新月，外緣銀色
      const R = q.r * (1 + .5 * EASE.out(t)), a0 = q.dir > 0 ? -1.2 : PI - 1.2;
      g.save(); g.translate(q.x, q.y); if (q.dir < 0) g.scale(-1, 1);
      g.fillStyle = glow ? `rgba(${q.c},${k})` : `rgba(18,12,32,${.8 * k})`;
      g.beginPath(); g.arc(0, 0, R, -1.25, 1.25); g.arc(-R * .35, 0, R * .9, 1.1, -1.1, true); g.closePath(); g.fill();
      if (!glow) { g.strokeStyle = `rgba(235,240,255,${k})`; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, R, -1.25, 1.25); g.stroke(); }
      g.restore(); return true;
    }
    case 'twister': {                                           // 小龍捲：一層層往上越來越寬的橢圓
      if (glow) return true;
      g.strokeStyle = `rgba(220,255,230,${k * .85})`; g.lineWidth = 2;
      for (let i = 0; i < 6; i++) { const h = i * 26 * Math.min(1, t * 4), r = 10 + i * 9, off = Math.sin(t * 20 + i) * 6;
        g.beginPath(); g.ellipse(q.x + off, q.y - h - 6, r, r * .25, 0, t * 12 + i, t * 12 + i + 4.5); g.stroke(); }
      return true;
    }
  }
  return false;
}
