// =====================================================================
// 特效：打擊特效、墨水、火花、光芒、閃電、粒子、發光層（Bloom）
// =====================================================================
// ---- 打擊特效：墨水噴濺、斬擊線、衝擊幀 ----
let impactT = 0, impactX = 0, impactY = 0;
function hitFX(hb, heavy) {
  const b = boss, p = player;
  const x = clamp(hb.x + hb.w / 2, b.x + 10, b.x + b.w - 10), y = clamp(hb.y + hb.h / 2, b.y + 20, b.y + b.h - 10);
  inkSplash(x, y, p.face, heavy ? 34 : 14, heavy);
  // 火花往打擊方向噴、十字光芒、衝擊波圈、亮晶晶
  spark(x, y, heavy ? 36 : 14, TH().main, heavy ? 1100 : 750, heavy ? 1.1 : .8, p.face < 0 ? PI : 0);
  spark(x, y, heavy ? 10 : 4, '255,255,255', 500, PI);
  flare(x, y, heavy ? 150 : 70, TH().main, heavy ? .3 : .18);
  if (heavy) { parts.push({ ring: true, big: true, x, y, life: .35, max: .35, c: TH().main }); parts.push({ ring: true, big: true, x, y, life: .5, max: .35, c: '255,255,255' }); }
  for (let i = 0; i < (heavy ? 10 : 4); i++) glint(x + rand(-30, 30), y + rand(-30, 30), TH().main, rand(-80, 80), rand(-120, -20), rand(.3, .6));
  parts.push({ cut: true, x, y, ang: (heavy ? 0 : rand(-.7, .7)) + (p.face < 0 ? PI : 0), len: heavy ? 320 : 170, life: heavy ? .22 : .14, max: heavy ? .22 : .14 });
  hitstop = Math.max(hitstop, heavy ? .14 : .06); shake = Math.max(shake, heavy ? 15 : 5);
  if (heavy) { impactT = .1; impactX = x; impactY = y; SFX.heavy(); }
}
function inkSplash(x, y, dir, n, big) {
  const cols = [TH().main, TH().main, '255,255,255', TH().deep];
  for (let i = 0; i < n; i++) {
    const a = rand(-.9, .9) + (dir < 0 ? PI : 0), s = rand(150, big ? 900 : 520);
    parts.push({ ink: true, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - rand(0, 160), life: rand(.25, big ? .7 : .45), max: .7, c: cols[i % 4], r: rand(2, big ? 9 : 6), grav: 1, seed: Math.random() * 9 });
  }
}

// =====================================================================
// 華麗特效：發光層（Bloom）＋火花、光芒、閃電、亮晶晶、冰碎片
//
// 發光（Bloom）的原理：把「會發光的東西」另外畫在一張 1/3 大小的小畫布上，
// 再把它放大、模糊，用「相加」的方式疊回畫面 → 亮的地方會往外暈開，像真的在發光
// =====================================================================
function spark(x, y, n, c, spd = 700, spread = PI, dir = 0) {   // 火花：細長的亮線，越飛越慢
  for (let i = 0; i < n; i++) {
    const a = dir + rand(-spread, spread), s = rand(spd * .35, spd);
    parts.push({ spark: true, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, drag: 6, gv: 500, life: rand(.18, .45), max: .45, c, w: rand(1.2, 2.6) });
  }
}
function flare(x, y, size, c, life = .22) {                     // 光芒：十字星形的閃光
  parts.push({ star: true, x, y, size, c, life, max: life, rot: rand(-.3, .3) });
}
function glint(x, y, c, vx = 0, vy = 0, life = .45) {           // 亮晶晶：會一閃一閃的小星星
  parts.push({ glint: true, x, y, vx, vy, drag: 3, life, max: life, c, s: rand(3, 6), ph: rand(0, 6) });
}
// 閃電：把直線一直對半切、中點隨機偏移（中點位移法），再長出幾條分岔
function makeBolt(x0, y0, x1, y1, disp, depth = 5) {
  let pts = [[x0, y0], [x1, y1]];
  for (let d = 0; d < depth; d++) {
    const np = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i], L = Math.hypot(bx - ax, by - ay) || 1;
      const off = rand(-disp, disp);
      np.push([(ax + bx) / 2 + (-(by - ay) / L) * off, (ay + by) / 2 + ((bx - ax) / L) * off], [bx, by]);
    }
    pts = np; disp *= .55;
  }
  return pts;
}
function bolt(x0, y0, x1, y1, c, w = 3, life = .25, branches = 2) {
  const L = Math.hypot(x1 - x0, y1 - y0), main = makeBolt(x0, y0, x1, y1, L * .18);
  parts.push({ bolt: true, pts: main, c, w, life, max: life });
  for (let b = 0; b < branches; b++) {
    const [bx, by] = main[Math.floor(rand(.2, .8) * main.length)], a = Math.atan2(y1 - y0, x1 - x0) + rand(-1, 1), l = L * rand(.15, .35);
    parts.push({ bolt: true, pts: makeBolt(bx, by, bx + Math.cos(a) * l, by + Math.sin(a) * l, l * .25, 4), c, w: w * .55, life: life * .8, max: life });
  }
}
// 冰碎片改成會旋轉的菱形
function shatter(x, y, n, c = '200,235,255') {
  for (let i = 0; i < n; i++) { const a = rand(0, 6.28), s = rand(80, 340); parts.push({ shard: true, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 140, life: rand(.4, .8), max: .8, c, r: rand(2.5, 6), grav: 1, rot: rand(0, 6), vr: rand(-14, 14) }); }
}

// ---- 每一種粒子怎麼畫（glow＝畫在發光層上的版本） ----
function drawPart(q, glow) {
  const k = q.life / q.max;
  if (q.spark) {
    const L = Math.hypot(q.vx, q.vy) * .035 + 2;
    const a = Math.atan2(q.vy, q.vx);
    g.strokeStyle = glow ? `rgba(${q.c},${k})` : `rgba(255,255,255,${Math.min(1, k * 1.6)})`;
    g.lineWidth = q.w * (glow ? 2.6 : 1); g.lineCap = 'round';
    g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(q.x - Math.cos(a) * L, q.y - Math.sin(a) * L); g.stroke();
    return true;
  }
  if (q.star) {
    const t = 1 - k, s = q.size * (.5 + .8 * EASE.out(Math.min(1, t * 3))), al = k * k;
    g.save(); g.translate(q.x, q.y); g.rotate(q.rot);
    for (const [len, wid, col] of [[s, s * .07, glow ? `rgba(${q.c},${al})` : `rgba(255,255,255,${al})`], [s * .55, s * .045, `rgba(255,255,255,${al})`]]) {
      g.fillStyle = col;
      for (let r = 0; r < 2; r++) { g.rotate(PI / 2); g.beginPath(); g.moveTo(-len, 0); g.lineTo(0, -wid); g.lineTo(len, 0); g.lineTo(0, wid); g.fill(); }
      g.rotate(PI / 4);
      for (let r = 0; r < 2; r++) { g.rotate(PI / 2); g.beginPath(); g.moveTo(-len * .45, 0); g.lineTo(0, -wid * .6); g.lineTo(len * .45, 0); g.lineTo(0, wid * .6); g.fill(); }
      if (glow) break;
    }
    const cg = g.createRadialGradient(0, 0, 0, 0, 0, s * .35); cg.addColorStop(0, `rgba(255,255,255,${al})`); cg.addColorStop(.4, `rgba(${q.c},${al * .7})`); cg.addColorStop(1, `rgba(${q.c},0)`);
    g.fillStyle = cg; g.beginPath(); g.arc(0, 0, s * .35, 0, 7); g.fill();
    g.restore(); return true;
  }
  if (q.bolt) {
    const fl = .55 + .45 * Math.random();                          // 閃電會閃爍
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [w, col] of glow ? [[q.w * 4, `rgba(${q.c},${k * fl})`]] : [[q.w * 1.8, `rgba(${q.c},${k * fl})`], [q.w * .7, `rgba(255,255,255,${k * fl})`]]) {
      g.strokeStyle = col; g.lineWidth = w; g.beginPath(); q.pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
    }
    return true;
  }
  if (q.glint) {
    const tw = .5 + .5 * Math.sin(q.ph + (q.max - q.life) * 30), s = q.s * (glow ? 2 : 1) * (.6 + .4 * tw), al = Math.min(1, k * 2) * tw;
    g.fillStyle = glow ? `rgba(${q.c},${al})` : `rgba(255,255,255,${al})`;
    g.beginPath(); g.moveTo(q.x - s, q.y); g.lineTo(q.x, q.y - s * .22); g.lineTo(q.x + s, q.y); g.lineTo(q.x, q.y + s * .22); g.fill();
    g.beginPath(); g.moveTo(q.x, q.y - s); g.lineTo(q.x + s * .22, q.y); g.lineTo(q.x, q.y + s); g.lineTo(q.x - s * .22, q.y); g.fill();
    return true;
  }
  if (q.shard) {
    g.save(); g.translate(q.x, q.y); g.rotate(q.rot);
    g.fillStyle = `rgba(${q.c},${Math.min(1, k * 1.5)})`;
    g.beginPath(); g.moveTo(0, -q.r * 1.6); g.lineTo(q.r * .7, 0); g.lineTo(0, q.r * 1.6); g.lineTo(-q.r * .7, 0); g.fill();
    if (!glow) { g.fillStyle = `rgba(255,255,255,${k})`; g.fillRect(-q.r * .2, -q.r, q.r * .35, q.r); }
    g.restore(); return true;
  }
  return false;
}

// ---- 發光層 ----
const GLOW_DIV = 3;
const glowCv = document.createElement('canvas'), gg = glowCv.getContext('2d');
const canFilter = typeof gg.filter === 'string';
function drawEmissive() {
  const p = player;
  g.globalAlpha = .45; BD.drawHazards(); g.globalAlpha = 1;       // Boss 丟出來的東西微微發光
  if (TH().drawWorld) TH().drawWorld();
  if (p && p.J) {
    drawTrails(true);
    for (const gh of p.ghosts) stick(gh.J, `rgba(${TH().main},${gh.life / .2 * .9})`, `rgba(${TH().main},${gh.life / .2 * .6})`, 6);
    // 出招、瞬移、強化中：劍身發光
    const lit = p.atk || p.sdash || p.buffT > 0 || p.dashT > 0;
    if (lit) { const [hx, hy] = p.J.aH, [tx, ty] = p.J.tip; g.strokeStyle = `rgba(${TH().main},.9)`; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(hx, hy); g.lineTo(tx, ty); g.stroke(); }
    if (p.atk && ATKS[p.atk.id].charge) {
      const [c0, c1] = ATKS[p.atk.id].charge, k = clamp((p.atk.t - c0) / (c1 - c0), 0, 1) * (p.atk.t < c1 + .05 ? 1 : 0);
      if (k > 0) { const [tx, ty] = p.J.tip; g.fillStyle = `rgba(${TH().main},${k})`; g.beginPath(); g.arc(tx, ty, 8 + 22 * k, 0, 7); g.fill(); }
    }
    if (p.buffT > 0) { const [hx, hy] = p.J.hip; g.fillStyle = `rgba(190,130,255,${.25 + .1 * Math.sin(timer * 9)})`; g.beginPath(); g.ellipse(hx, hy - 12, 26, 40, 0, 0, 7); g.fill(); }
  }
  drawParts(true);
}
function drawGlowLayer(sx, sy) {
  if (state === 'title') return;
  const w = Math.ceil(cv.width / GLOW_DIV), h = Math.ceil(cv.height / GLOW_DIV);
  if (glowCv.width !== w || glowCv.height !== h) { glowCv.width = w; glowCv.height = h; }
  gg.setTransform(1, 0, 0, 1, 0, 0); gg.clearRect(0, 0, w, h);
  const s = scale * dpr / GLOW_DIV;
  gg.setTransform(s, 0, 0, s, offX * s, offY * s);
  gg.save(); gg.translate(sx, sy);
  if (impactT > 0) { const z = 1 + .07 * impactT / .1; gg.translate(impactX, impactY); gg.scale(z, z); gg.translate(-impactX, -impactY); }
  const main = g; g = gg;
  try { drawEmissive(); } finally { g = main; }
  gg.restore();
  // 疊回主畫面：模糊的大光暈＋比較銳利的小光暈，都用「相加」
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'lighter';
  if (canFilter) { g.filter = `blur(${Math.round(4 * dpr)}px)`; g.globalAlpha = .95; g.drawImage(glowCv, 0, 0, cv.width, cv.height); g.filter = 'none'; }
  g.globalAlpha = canFilter ? .55 : .8; g.drawImage(glowCv, 0, 0, cv.width, cv.height);
  g.restore();
}

// ---------------------------------------------------------------------
// 粒子特效
// ---------------------------------------------------------------------
function dust(x, y, n) { for (let i = 0; i < n; i++) parts.push({ x: x + rand(-14, 14), y, vx: rand(-90, 90), vy: rand(-90, -20), life: rand(.3, .6), max: .6, c: '230,238,255', r: rand(2, 5) }); }
function ring(x, y, c, delay = 0) { parts.push({ ring: true, x, y, life: .45 + delay, max: .45, delay, c, r: 6 }); }
function updateParts(dt) {
  for (const q of parts) {
    q.life -= dt;
    if (q.ring || q.cut || q.star || q.bolt) continue;
    if (q.drag) { const f = Math.exp(-q.drag * dt); q.vx *= f; q.vy *= f; }
    q.x += q.vx * dt; q.y += q.vy * dt;
    if (q.grav) q.vy += 900 * dt; else if (q.gv) q.vy += q.gv * dt; else q.vy *= .96;
    if (q.vr) q.rot += q.vr * dt;
  }
  parts = parts.filter(q => q.life > 0);
  for (const t of texts) { t.t -= dt; t.y -= 40 * dt; }
  texts = texts.filter(t => t.t > 0);
}

function drawParts(glow) {
  for (const q of parts) {
    if (drawPart(q, glow)) continue;
    if (glow && !(q.ring || q.cut || q.ink)) continue;   // 發光層只畫會發光的
    if (q.ring) {
      if (q.life > q.max) continue;                   // 還在延遲中
      const k = 1 - q.life / q.max;
      g.strokeStyle = `rgba(${q.c},${1 - k})`; g.lineWidth = (q.big ? 8 : 3) * (1 - k) + 1 + (glow ? 4 : 0);
      g.beginPath(); g.arc(q.x, q.y, 6 + k * (q.big ? 150 : 70), 0, 7); g.stroke(); continue;
    }
    if (q.ink) {                                         // 墨水：沿著飛行方向拉長的橢圓
      const sp = Math.hypot(q.vx, q.vy), a = Math.atan2(q.vy, q.vx), k = q.life / q.max;
      g.save(); g.translate(q.x, q.y); g.rotate(a); g.fillStyle = `rgba(${q.c},${Math.min(1, k * 1.8)})`;
      g.beginPath(); g.ellipse(0, 0, q.r * (1 + sp / 260), q.r * (.55 + .25 * Math.sin(q.seed)), 0, 0, 7); g.fill(); g.restore(); continue;
    }
    if (q.cut) {                                         // 斬擊線：一條很細很長、中間粗兩頭尖的線
      const k = 1 - q.life / q.max, L = q.len * (.35 + .65 * Math.min(1, k * 4)), w = 6 * (1 - k) + 1;
      g.save(); g.translate(q.x, q.y); g.rotate(q.ang); g.globalAlpha = 1 - k * k;
      g.fillStyle = `rgb(${TH().main})`; g.beginPath(); g.moveTo(-L / 2, 0); g.lineTo(0, -w); g.lineTo(L / 2, 0); g.lineTo(0, w); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-L / 2, 0); g.lineTo(0, -w * .4); g.lineTo(L / 2, 0); g.lineTo(0, w * .4); g.fill();
      g.restore(); continue;
    }
    if (q.puff) { const k = q.life / q.max; g.fillStyle = `rgba(${q.c},${k * .35})`; g.beginPath(); g.arc(q.x, q.y, q.r * (2 - k), 0, 7); g.fill(); continue; }
    g.fillStyle = `rgba(${q.c},${Math.min(1, q.life / q.max * 1.5)})`;
    g.fillRect(q.x - q.r / 2, q.y - q.r / 2, q.r, q.r);
  }
  if (glow) return;
  // 傷害數字：一出現先放大再縮回（彈出感），外面描深色邊
  g.textAlign = 'center'; g.lineJoin = 'round';
  for (const t of texts) {
    const age = (t.m || .7) - t.t, pop = 1 + .8 * Math.max(0, 1 - age / .13), al = Math.min(1, t.t / .35);
    g.save(); g.translate(t.x, t.y); g.scale(pop, pop);
    g.font = t.big ? '900 72px system-ui' : `900 ${t.heavy ? 42 : 30}px system-ui`;
    g.lineWidth = t.big ? 9 : 6; g.strokeStyle = `rgba(15,8,30,${al * .85})`; g.strokeText(t.s, 0, 0);
    g.fillStyle = `rgba(${t.col || '255,245,220'},${al})`; g.fillText(t.s, 0, 0);
    g.restore();
  }
}

