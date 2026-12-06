// =====================================================================
// 特效：打擊特效、墨水、火花、光芒、閃電、粒子、發光層（Bloom）
// =====================================================================
// ---- 打擊特效：墨水噴濺、斬擊線、衝擊幀 ----
// 近戰特效的大小、數量、亮度：原本太大，會擋住 Boss 的前搖 → 縮小（改這三個數字就能整體調整）
const FXS = .6, FXN = .5, FXA = .7;
const fxn = n => Math.max(1, Math.round(n * FXN));
let impactT = 0, impactX = 0, impactY = 0;
function hitFX(hb, heavy, target) {
  const b = target || boss, p = player;
  const x = clamp(hb.x + hb.w / 2, b.x + 10, b.x + b.w - 10), y = clamp(hb.y + hb.h / 2, b.y + 20, b.y + b.h - 10);
  if (styleHit(x, y, heavy)) {                           // 角色有自己的特效風格（js/charfx.js）：雷、風、岩、炎、光
    shake = Math.max(shake, heavy ? 15 : 5);   // 不再打擊停頓（打中時畫面停一下＝卡頓感，玩家不喜歡）；震動照舊
    if (heavy) { impactT = .1; impactX = x; impactY = y; SFX.heavy(); }
    return;
  }
  inkSplash(x, y, p.face, fxn(heavy ? 34 : 14), heavy);
  // 火花往打擊方向噴、十字光芒、衝擊波圈、亮晶晶
  spark(x, y, fxn(heavy ? 36 : 14), TH().main, (heavy ? 1100 : 750) * .75, heavy ? 1.1 : .8, p.face < 0 ? PI : 0);
  spark(x, y, fxn(heavy ? 10 : 4), '255,255,255', 380, PI);
  flare(x, y, (heavy ? 150 : 70) * FXS, TH().main, heavy ? .3 : .18);
  if (heavy) { parts.push({ ring: true, big: true, x, y, life: .35, max: .35, c: TH().main }); parts.push({ ring: true, big: true, x, y, life: .5, max: .35, c: '255,255,255' }); }
  for (let i = 0; i < fxn(heavy ? 10 : 4); i++) glint(x + rand(-30, 30), y + rand(-30, 30), TH().main, rand(-80, 80), rand(-120, -20), rand(.3, .6));
  parts.push({ cut: true, x, y, ang: (heavy ? 0 : rand(-.7, .7)) + (p.face < 0 ? PI : 0), len: heavy ? 320 : 170, life: heavy ? .22 : .14, max: heavy ? .22 : .14 });
  shake = Math.max(shake, heavy ? 15 : 5);   // 不再打擊停頓（打中時畫面停一下＝卡頓感，玩家不喜歡）；震動照舊
  animHitFX(x, y, heavy);                                // 動畫風特效（墨焰、碎片、長刺、劍雨…）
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

// ---- 特效圖庫裡的圖（js/fxatlas.js）：照原本的畫法畫一次 ----
function sprCapsule(col) {                                      // 圓頭的線：64×16，中間一條粗 8 的線（兩端各留 4）
  return SPRA.get('cap|' + col, 64, 16, c => { c.strokeStyle = `rgb(${col})`; c.lineWidth = 8; c.lineCap = 'round'; c.beginPath(); c.moveTo(8, 8); c.lineTo(56, 8); c.stroke(); });
}
function sprStar(col, glow) {                                   // 十字光芒（size＝48，畫在 112×112 中間）
  return SPRA.get('star|' + col + (glow ? '|g' : ''), 112, 112, c => {
    const s = 48; c.translate(56, 56);
    for (const [len, wid, cl] of [[s, s * .07, glow ? `rgb(${col})` : '#fff'], [s * .55, s * .045, '#fff']]) {
      c.fillStyle = cl;
      for (let r = 0; r < 2; r++) { c.rotate(PI / 2); c.beginPath(); c.moveTo(-len, 0); c.lineTo(0, -wid); c.lineTo(len, 0); c.lineTo(0, wid); c.fill(); }
      c.rotate(PI / 4);
      for (let r = 0; r < 2; r++) { c.rotate(PI / 2); c.beginPath(); c.moveTo(-len * .45, 0); c.lineTo(0, -wid * .6); c.lineTo(len * .45, 0); c.lineTo(0, wid * .6); c.fill(); }
      if (glow) break;
    }
    const cg = c.createRadialGradient(0, 0, 0, 0, 0, s * .35); cg.addColorStop(0, 'rgba(255,255,255,1)'); cg.addColorStop(.4, `rgba(${col},.7)`); cg.addColorStop(1, `rgba(${col},0)`);
    c.fillStyle = cg; c.beginPath(); c.arc(0, 0, s * .35, 0, 7); c.fill();
  });
}
function sprGlint(col) {                                        // 亮晶晶的小十字（s＝16，畫在 36×36 中間）
  return SPRA.get('glint|' + col, 36, 36, c => {
    const s = 16, x = 18, y = 18; c.fillStyle = `rgb(${col})`;
    c.beginPath(); c.moveTo(x - s, y); c.lineTo(x, y - s * .22); c.lineTo(x + s, y); c.lineTo(x, y + s * .22); c.fill();
    c.beginPath(); c.moveTo(x, y - s); c.lineTo(x + s * .22, y); c.lineTo(x, y + s); c.lineTo(x - s * .22, y); c.fill();
  });
}
function sprShard(col, glow) {                                  // 冰碎片菱形（r＝12）
  const R = 12, w = Math.ceil(R * 1.4 + 4), h = Math.ceil(R * 3.2 + 4);
  return SPRA.get('shard|' + col + (glow ? '|g' : ''), w, h, c => {
    c.translate(w / 2, h / 2); c.fillStyle = `rgb(${col})`;
    c.beginPath(); c.moveTo(0, -R * 1.6); c.lineTo(R * .7, 0); c.lineTo(0, R * 1.6); c.lineTo(-R * .7, 0); c.fill();
    if (!glow) { c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(-R * .2, -R, R * .35, R); }
  });
}

// ---- 每一種粒子怎麼畫（glow＝畫在發光層上的版本） ----
function drawPart(q, glow) {
  if (q.cfx) return drawCharFX(q, glow);                // 角色風格的特效（js/charfx.js）
  if (drawAnimPart(q, glow)) return true;
  const k = q.life / q.max;
  if (q.spark) {
    const L = Math.hypot(q.vx, q.vy) * .035 + 2;
    const a = Math.atan2(q.vy, q.vx);
    const sp = sprCapsule(glow ? q.c : '255,255,255');            // 特效圖庫（js/fxatlas.js）：一條圓頭的線，拉長貼上去
    if (sp) { const W = q.w * (glow ? 2.6 : 1); SPRA.putR(sp, q.x - Math.cos(a) * L / 2, q.y - Math.sin(a) * L / 2, a, (L + W) * 64 / 56, W * 2, glow ? k : Math.min(1, k * 1.6)); return true; }
    g.strokeStyle = glow ? `rgba(${q.c},${k})` : `rgba(255,255,255,${Math.min(1, k * 1.6)})`;
    g.lineWidth = q.w * (glow ? 2.6 : 1); g.lineCap = 'round';
    g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(q.x - Math.cos(a) * L, q.y - Math.sin(a) * L); g.stroke();
    return true;
  }
  if (q.star) {
    const t = 1 - k, s = q.size * (.5 + .8 * EASE.out(Math.min(1, t * 3))), al = k * k;
    const sp = sprStar(q.c, glow);
    if (sp) { SPRA.putR(sp, q.x, q.y, q.rot, s * 2 * 56 / 48, s * 2 * 56 / 48, al); return true; }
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
    const sp = sprGlint(glow ? q.c : '255,255,255');
    if (sp) { SPRA.put(sp, q.x, q.y, s * 2 * 18 / 16, s * 2 * 18 / 16, al); return true; }
    g.fillStyle = glow ? `rgba(${q.c},${al})` : `rgba(255,255,255,${al})`;
    g.beginPath(); g.moveTo(q.x - s, q.y); g.lineTo(q.x, q.y - s * .22); g.lineTo(q.x + s, q.y); g.lineTo(q.x, q.y + s * .22); g.fill();
    g.beginPath(); g.moveTo(q.x, q.y - s); g.lineTo(q.x + s * .22, q.y); g.lineTo(q.x, q.y + s); g.lineTo(q.x - s * .22, q.y); g.fill();
    return true;
  }
  if (q.shard) {
    const sp = sprShard(q.c, glow);
    if (sp) { const f = q.r / 12; SPRA.putR(sp, q.x, q.y, q.rot, sp.w * f, sp.h * f, Math.min(1, k * 1.5)); return true; }
    g.save(); g.translate(q.x, q.y); g.rotate(q.rot);
    g.fillStyle = `rgba(${q.c},${Math.min(1, k * 1.5)})`;
    g.beginPath(); g.moveTo(0, -q.r * 1.6); g.lineTo(q.r * .7, 0); g.lineTo(0, q.r * 1.6); g.lineTo(-q.r * .7, 0); g.fill();
    if (!glow) { g.fillStyle = `rgba(255,255,255,${k})`; g.fillRect(-q.r * .2, -q.r, q.r * .35, q.r); }
    g.restore(); return true;
  }
  return false;
}

// ---- 發光層 ----
const GLOW_DIV = 4;                                          // 光暈在 1/4 寬高（1/16 像素）的小畫布上做：光本來就是糊的，看不出差別，但手機省很多
const glowCv = document.createElement('canvas'), gg = glowCv.getContext('2d');
const canFilter = typeof gg.filter === 'string';
const glowB = document.createElement('canvas'), gb = glowB.getContext('2d');
const glowM1 = document.createElement('canvas'), gm1 = glowM1.getContext('2d'), glowM2 = document.createElement('canvas'), gm2 = glowM2.getContext('2d');   // 模糊用：1/2、1/4 大小   // 小張的「模糊後」光暈：在小畫布上先模糊好，主畫面只要貼一次
function drawEmissive() {
  const p = player;
  g.globalAlpha = .45; BD.drawHazards(); g.globalAlpha = 1;       // Boss 丟出來的東西微微發光
  if (TH().drawWorld) TH().drawWorld();
  if (p && p.J) {
    drawTrails(true);
    for (const gh of p.ghosts) {                          // 殘影發光：3D 模式用拍下來的殘影圖，2D 模式用線條
      if (gh.snap) { g.globalAlpha = gh.life / .2 * .8; g.drawImage(gh.snap.cv, gh.snap.x, gh.snap.y, gh.snap.w, gh.snap.h); g.globalAlpha = 1; }
      else if (!(window.M3D && M3D.ready()) && !(window.SPR && SPR.ready())) stick(gh.J, `rgba(${TH().main},${gh.life / .2 * .9})`, `rgba(${TH().main},${gh.life / .2 * .6})`, 6);
    }
    // 出招、瞬移、強化中：劍身發光
    const lit = p.atk || p.sdash || p.buffT > 0 || p.dashT > 0;
    if (lit && TH().weaponGlow) TH().weaponGlow(p.J);     // 角色自己的武器發光（例如弓）
    else if (lit) { const [hx, hy] = p.J.aH, [tx, ty] = p.J.tip; g.strokeStyle = `rgba(${TH().main},.9)`; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(hx, hy); g.lineTo(tx, ty); g.stroke(); }
    if (p.atk && AT(p.atk.id).charge) {
      const [c0, c1] = AT(p.atk.id).charge, k = clamp((p.atk.t - c0) / (c1 - c0), 0, 1) * (p.atk.t < c1 + .05 ? 1 : 0);
      if (k > 0) { const [tx, ty] = chargePt(p.J); g.fillStyle = `rgba(${TH().main},${k})`; g.beginPath(); g.arc(tx, ty, 8 + 22 * k, 0, 7); g.fill(); }
    }
    if (p.buffT > 0) { const [hx, hy] = p.J.hip; g.fillStyle = `rgba(${TH().main},${.25 + .1 * Math.sin(timer * 9)})`; g.beginPath(); g.ellipse(hx, hy - 12, 26, 40, 0, 0, 7); g.fill(); }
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
  // 模糊的大光暈＋比較銳利的小光暈：先在「小畫布」上合成好（小畫布只有主畫面的 1/9 像素，模糊很便宜），
  // 再用「相加」貼到主畫面一次。以前是在整個主畫面大小上做模糊、再貼兩次 → 手機的顯示晶片每一幀都要算很多，又卡又耗電
  if (glowB.width !== w || glowB.height !== h) { glowB.width = w; glowB.height = h; }
  gb.setTransform(1, 0, 0, 1, 0, 0); gb.globalCompositeOperation = 'source-over'; gb.globalAlpha = 1; gb.clearRect(0, 0, w, h);
  // 模糊：不用畫布的 blur 濾鏡（手機每幀要另外開暫存畫布、算很多次），改成「縮小再放大」——
  // 縮成 1/2、1/4 再拉回原本大小，放大時的平滑插值本身就是模糊；只要幾次普通的貼圖，每支手機、每個瀏覽器都很快
  const w2 = Math.max(1, w >> 1), h2 = Math.max(1, h >> 1), w4 = Math.max(1, w >> 2), h4 = Math.max(1, h >> 2);
  if (glowM1.width !== w2 || glowM1.height !== h2) { glowM1.width = w2; glowM1.height = h2; }
  if (glowM2.width !== w4 || glowM2.height !== h4) { glowM2.width = w4; glowM2.height = h4; }
  gm1.globalCompositeOperation = 'copy'; gm1.drawImage(glowCv, 0, 0, w, h, 0, 0, w2, h2);
  gm2.globalCompositeOperation = 'copy'; gm2.drawImage(glowM1, 0, 0, w2, h2, 0, 0, w4, h4);
  gb.globalCompositeOperation = 'lighter';
  gb.globalAlpha = .5; gb.drawImage(glowM1, 0, 0, w2, h2, 0, 0, w, h);
  gb.globalAlpha = .62; gb.drawImage(glowM2, 0, 0, w4, h4, 0, 0, w, h);
  gb.globalAlpha = .58; gb.drawImage(glowCv, 0, 0);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .95;
  g.drawImage(glowB, 0, 0, w, h, 0, 0, w * GLOW_DIV, h * GLOW_DIV);
  g.restore();
}

// ---------------------------------------------------------------------
// 粒子特效
// ---------------------------------------------------------------------
function dust(x, y, n) { for (let i = 0; i < n; i++) parts.push({ x: x + rand(-14, 14), y, vx: rand(-90, 90), vy: rand(-90, -20), life: rand(.3, .6), max: .6, c: '230,238,255', r: rand(2, 5) }); }
function ring(x, y, c, delay = 0) { parts.push({ ring: true, x, y, life: .45 + delay, max: .45, delay, c, r: 6 }); }
function updateParts(dt) {
  if (parts.length > 260) parts.splice(0, parts.length - 260);   // 保險：同時最多 260 個粒子（一次爆一大堆特效時不會卡住），最舊的先消失
  for (const q of parts) {
    q.life -= dt;
    if (q.ring || q.cut || q.star || q.bolt) continue;
    if (updateAnimPart(q, dt)) continue;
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
      const k = 1 - q.life / q.max, L = q.len * FXS * (.35 + .65 * Math.min(1, k * 4)), w = 4 * (1 - k) + 1;
      g.save(); g.translate(q.x, q.y); g.rotate(q.ang); g.globalAlpha = (1 - k * k) * (typeof playerFade === 'number' ? playerFade : 1);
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


// =====================================================================
// 動畫風打擊特效（參考絕區零的 ZTALK 幕後影片）
//   巨大月牙劍光、墨焰、黑色碎片、白色長刺、巨大刀芒、劍雨、地面裂痕、紅藍錯位
// =====================================================================

// 揮劍時：依照這一刀劍身的角度變化，畫一個比角色大很多的月牙
function swingFX(atk, A, i) {
  const p = player; if (!p.J) return;
  const [t0, t1] = A.hits[i];
  const a0 = atkPose(Object.assign({}, atk, { t: t0 })).sw, a1 = atkPose(Object.assign({}, atk, { t: t1 + .01 })).sw;
  const ang = a => PI / 2 - p.face * a;                   // 骨架角度 → 畫面上的角度
  if (Math.abs(a1 - a0) < .6) {                           // 角度幾乎沒變＝突刺：射出巨大刀芒
    const [hx, hy] = p.J.aH, th = ang(a1);
    parts.push({ pillar: true, x: hx, y: hy, ang: th, len: A.heavy ? 380 : 240, w: A.heavy ? 34 : 22, life: .3, max: .3, c: TH().main });
    if (TH().fx) { styleThrust(hx, hy, th, A.heavy); return; }   // 角色風格：刀芒旁邊加上雷／火／光…（不畫白色長刺）
    for (let k = 0; k < 1; k++) parts.push({ spike: true, x: hx + Math.cos(th) * 140, y: hy + Math.sin(th) * 140 + rand(-26, 26), ang: th + rand(-.06, .06), len: rand(260, 420), w: rand(2, 4), life: .18, max: .18 });
    return;
  }
  const [sx, sy] = p.J.sh, R = (BONE.ua + BONE.fa + BONE.sw) * (A.heavy ? 1.55 : 1.25);   // 月牙：比角色大一點就好（原本 1.85～2.3 倍太大）
  const str = Array.from({ length: 16 }, () => ({ r: rand(.5, 1), u0: rand(0, .5), u1: rand(.55, 1), w: rand(.6, 1.8), a: rand(.3, .9), dark: Math.random() < .35 }));
  parts.push({ swoosh: true, x: sx, y: sy, r: R, a0: ang(a0), a1: ang(a1), life: .22, max: .22, c: TH().main, str, style: TH().fx });
}
// 打中時的額外特效
function animHitFX(x, y, heavy) {
  const p = player, dir = p.face < 0 ? PI : 0;
  inkFlame(x, y, fxn(heavy ? 9 : 5), heavy);
  for (let i = 0; i < fxn(heavy ? 14 : 6); i++) debris(x, y, dir);
  for (let i = 0; i < (heavy ? 2 : 1); i++) parts.push({ spike: true, x: x + rand(-20, 20), y: y + rand(-20, 20), ang: dir + rand(-.5, .5) + (Math.random() < .3 ? PI / 2 : 0), len: rand(heavy ? 380 : 220, heavy ? 620 : 340), w: rand(2, heavy ? 5 : 3), life: heavy ? .2 : .14, max: heavy ? .2 : .14 });
  if (heavy) {
    const gy = floorBelow(x, y);
    parts.push({ crack: true, lines: makeCrack(x, gy), life: .8, max: .8 });
    swordRain(x, gy);
  }
}
function inkFlame(x, y, n, big) {                         // 墨焰：一束束往外竄、會扭動的火舌
  const up = -PI / 2, dir = player.face < 0 ? PI : 0;
  const tongues = Array.from({ length: n }, () => {
    const a = Math.random() < .6 ? up + rand(-.9, .9) : dir + rand(-.8, .8);
    return { a, len: rand(40, big ? 150 : 95) * FXS, w: rand(7, big ? 20 : 13) * FXS, bend: rand(-1, 1), ph: rand(0, 6) };
  });
  parts.push({ flame: true, x, y, tongues, life: big ? .55 : .4, max: big ? .55 : .4, c: TH().main, d: TH().deep });
}
function debris(x, y, dir) {                              // 黑色碎片：不規則多邊形，會旋轉、掉下來
  const n = 3 + Math.floor(rand(0, 3)), s = rand(4, 11), pts = [];
  for (let k = 0; k < n; k++) { const a = k / n * TAU + rand(-.3, .3); pts.push([Math.cos(a) * s * rand(.5, 1.2), Math.sin(a) * s * rand(.5, 1.2)]); }
  const a = dir + rand(-1.1, 1.1), sp = rand(250, 750);
  parts.push({ debris: true, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - rand(100, 300), grav: 1, rot: rand(0, 6), vr: rand(-15, 15), pts, life: rand(.5, .9), max: .9, c: Math.random() < .3 ? TH().deep : '22,16,34' });
}
// 打擊點正下方的地面或樓層（不是最上面那一層）
function floorBelow(x, y) { let fy = GROUND; for (const pl of PLATS) if (x > pl.x && x < pl.x + pl.w && pl.y >= y - 10) fy = Math.min(fy, pl.y); return fy; }
function makeCrack(x, gy) {                               // 地面裂痕：往左右延伸的折線＋分岔
  const lines = [];
  for (let k = 0; k < 5; k++) {
    const d = k % 2 ? 1 : -1, L = rand(90, 260);
    const pts = makeBolt(x, gy, x + d * L, gy + rand(-4, 10), 12, 4).map(([px, py]) => [px, Math.max(gy - 3, py)]);
    lines.push(pts);
    const [bx, by] = pts[Math.floor(pts.length * rand(.3, .7))];
    lines.push(makeBolt(bx, by, bx + d * rand(30, 70), by + rand(4, 14), 6, 3));
  }
  return lines;
}
function swordRain(x, gy) {                               // 劍雨：一排白劍從天上插進地面
  for (let k = 0; k < 4; k++) {                           // 4 把（原本 7 把太多）
    const sx = x + (k - 1.5) * rand(34, 50) + rand(-10, 10);
    parts.push({ fsword: true, x: sx, y: -60 - k * 40, gy: floorBelow(sx, gy - 20) + rand(4, 14), vy: 2600, tilt: rand(-.25, .25), life: 1.1 + k * .03, max: 1.1, delay: k * .035, c: TH().main });
  }
}
// 沒有速度、或要自己控制移動的特效（在 updateParts 裡跳過一般的移動）
function updateAnimPart(q, dt) {
  if (q.swoosh || q.pillar || q.spike || q.crack || q.flame) return true;
  if (q.cfx && q.vx === undefined) return true;           // 角色風格的特效裡不會動的（十字光、光環、電環、光柱…）
  if (q.fsword) {
    if (q.delay > 0) { q.delay -= dt; q.life += dt; return true; }
    if (!q.stuck) { q.y += q.vy * dt; if (q.y >= q.gy) { q.y = q.gy; q.stuck = true; shake = Math.max(shake, 3); spark(q.x, q.gy, 5, q.c, 400, .8, -PI / 2); dust(q.x, q.gy, 3); } }
    return true;
  }
  return false;
}
function drawAnimPart(q, glow) {                          // 角色和 Boss 疊在一起時，揮劍特效跟角色一樣變淡（js/telegraph.js 的 playerFade）
  if (typeof playerFade === 'number' && playerFade < .98 && (q.swoosh || q.pillar || q.spike || q.flame)) { g.save(); g.globalAlpha *= playerFade; const r = drawAnimPart0(q, glow); g.restore(); return r; }
  return drawAnimPart0(q, glow);
}
function drawAnimPart0(q, glow) {
  const k = q.life / q.max, age = q.max - q.life;
  if (q.swoosh) {
    const head = Math.min(1, age / (q.max * .3)), dth = q.a1 - q.a0, n = 30;
    g.save(); g.translate(q.x, q.y);
    for (let i = 0; i < n; i++) {
      const u0 = i / n * head, u1 = (i + 1) / n * head, w = Math.pow((i + 1) / n, 1.4);   // 尾巴細、頭粗
      const ri = q.r * (1 - .5 * w), al = k * (.2 + .8 * w) * FXA;
      const t0 = q.a0 + dth * u0, t1 = q.a0 + dth * u1;
      g.fillStyle = glow ? `rgba(${q.c},${al})` : `rgba(255,255,255,${al * .92})`;
      g.beginPath(); g.arc(0, 0, q.r, t0, t1, dth < 0); g.arc(0, 0, ri, t1, t0, dth >= 0); g.closePath(); g.fill();
    }
    if (!glow) {
      g.strokeStyle = `rgba(${q.c},${k})`; g.lineWidth = 3.5 * k + 1;                   // 外緣一圈角色色
      g.beginPath(); g.arc(0, 0, q.r, q.a0 + dth * head * .25, q.a0 + dth * head, dth < 0); g.stroke();
      for (const s of q.str) {                                                         // 月牙裡的細紋（動態模糊的感覺）
        g.strokeStyle = s.dark ? `rgba(30,14,44,${k * s.a * .6})` : `rgba(255,255,255,${k * s.a})`; g.lineWidth = s.w;
        g.beginPath(); g.arc(0, 0, q.r * s.r, q.a0 + dth * s.u0 * head, q.a0 + dth * s.u1 * head, dth < 0); g.stroke();
      }
    }
    g.restore(); styleSwing(q, glow); return true;
  }
  if (q.pillar) {                                         // 巨大刀芒：從手往前射出的白色長刀形
    const grow = EASE.out(Math.min(1, age / (q.max * .2))), L = q.len * FXS * grow, w = q.w * FXS * (.3 + .7 * k);
    g.save(); g.translate(q.x, q.y); g.rotate(q.ang);
    const sh = (col, s) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, -w * s * .5); g.lineTo(L * .82, -w * s); g.lineTo(L, 0); g.lineTo(L * .82, w * s); g.lineTo(0, w * s * .5); g.closePath(); g.fill(); };
    if (glow) sh(`rgba(${q.c},${k})`, 1.4);
    else { sh(`rgba(${q.c},${k})`, 1.15); sh(`rgba(255,255,255,${k})`, .8); }
    g.restore(); return true;
  }
  if (q.spike) {                                          // 白色長刺：又細又長、兩頭尖
    const L = q.len * FXS * (.3 + .7 * Math.min(1, age / (q.max * .3))), w = q.w * (k * .8 + .2);
    g.save(); g.translate(q.x, q.y); g.rotate(q.ang);
    g.fillStyle = glow ? `rgba(255,255,255,${k * .6})` : `rgba(255,255,255,${Math.min(1, k * 1.5)})`;
    g.beginPath(); g.moveTo(-L / 2, 0); g.lineTo(0, -w); g.lineTo(L / 2, 0); g.lineTo(0, w); g.closePath(); g.fill();
    g.restore(); return true;
  }
  if (q.flame) {                                          // 墨焰
    const t = 1 - k, grow = t < .22 ? EASE.out(t / .22) : 1 - (t - .22) / .78 * .5, thin = 1 - t * .85;
    for (const [col, ls, ws] of glow ? [[`rgba(${q.c},${k})`, 1, 1.3]] : [[`rgba(${q.c},${Math.min(1, k * 1.6)})`, 1, 1], [`rgba(${q.d},${Math.min(1, k * 1.6)})`, .55, .45]]) {
      g.fillStyle = col;
      for (const f of q.tongues) {
        const L = f.len * grow * ls, w = f.w * thin * ws, dx = Math.cos(f.a), dy = Math.sin(f.a), nx = -dy, ny = dx;
        const wob = Math.sin(timer * 22 + f.ph) * .35 + f.bend;
        const cx = q.x + dx * L * .55 + nx * wob * L * .25, cy = q.y + dy * L * .55 + ny * wob * L * .25;
        const tx = q.x + dx * L + nx * wob * L * .45, ty = q.y + dy * L + ny * wob * L * .45;
        g.beginPath(); g.moveTo(q.x + nx * w, q.y + ny * w);
        g.quadraticCurveTo(cx + nx * w * .7, cy + ny * w * .7, tx, ty);
        g.quadraticCurveTo(cx - nx * w * .7, cy - ny * w * .7, q.x - nx * w, q.y - ny * w);
        g.closePath(); g.fill();
      }
    }
    return true;
  }
  if (q.debris) {
    if (glow) return true;
    g.save(); g.translate(q.x, q.y); g.rotate(q.rot); g.fillStyle = `rgba(${q.c},${Math.min(1, k * 1.8)})`;
    g.beginPath(); q.pts.forEach(([px, py], i) => i ? g.lineTo(px, py) : g.moveTo(px, py)); g.closePath(); g.fill();
    g.restore(); return true;
  }
  if (q.crack) {
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = glow ? `rgba(${TH().main},${k})` : `rgba(255,255,255,${Math.min(1, k * 1.5)})`; g.lineWidth = glow ? 5 : 2;
    for (const ln of q.lines) { g.beginPath(); ln.forEach(([px, py], i) => i ? g.lineTo(px, py) : g.moveTo(px, py)); g.stroke(); }
    return true;
  }
  if (q.fsword) {
    if (q.delay > 0) return true;
    const al = Math.min(1, k * 2.5);
    g.save(); g.translate(q.x, q.y); g.rotate(q.tilt);
    if (!q.stuck) { g.fillStyle = glow ? `rgba(${q.c},${al * .6})` : `rgba(255,255,255,${al * .35})`; g.fillRect(-2, -150, 4, 110); }   // 落下時的殘影
    g.fillStyle = glow ? `rgba(${q.c},${al})` : `rgba(255,255,255,${al})`;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(-4, -12); g.lineTo(-3.5, -64); g.lineTo(3.5, -64); g.lineTo(4, -12); g.closePath(); g.fill();   // 劍身（尖端朝下插進地面）
    g.fillRect(-12, -68, 24, 4); g.fillRect(-2.5, -86, 5, 18);                                                                          // 護手、劍柄
    g.restore(); return true;
  }
  return false;
}

// ---- 會「改到已經畫好的畫面」的效果（時之魔女的時停灰階、反色波紋、衝擊幀反色圈）----
function screenGray(a) {                                     // 整個畫面變灰（a：0～1）
  g.save(); g.globalCompositeOperation = 'saturation'; g.globalAlpha = a; g.fillStyle = '#808080'; g.setTransform(1, 0, 0, 1, 0, 0); g.fillRect(0, 0, cv.width, cv.height); g.restore();
}
function screenInvert(x, y, r, r0, a) {                      // 圓（或圓環）裡面顏色反轉；x,y,r 是目前座標系的值
  g.save(); g.globalCompositeOperation = 'difference'; g.fillStyle = `rgba(255,255,255,${a})`; g.beginPath(); g.arc(x, y, r, 0, TAU);
  if (r0 > 0) g.arc(x, y, r0, 0, TAU, true); g.fill(); g.restore();
}
