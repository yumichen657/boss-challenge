// =====================================================================
// 角色：玄燕（刺客・雙匕首）　難度高：血量只有 4 格；靠技能打傷害（普攻很輕）
// 黑紫色配銀色；特效風格「影」（js/charfx.js 的 shadow）
//
// 技能「燕羽」：在 Boss 腳下的地面畫一個看不見的半圓（半徑＝閃避距離 × 0.9），
//   把三把匕首丟到半圓的 30°、90°、150°（半圓平分成三格，每格 60°，匕首在每格的正中間）
//   → 相鄰兩把匕首之間的距離＝半徑（正三角形），比一次閃避短一點：撿到一把之後，下一把剛好一次閃避
//   → 圓心在 Boss 身上：在匕首之間衝來衝去時，很容易順便穿過 Boss
// 放技能時得到 1 次「影閃」（特殊閃避）：按閃避鍵時，搖桿（方向鍵）往哪邊就往哪邊衝，360 度都可以
//   影閃穿過敵人＝1 點傷害；只有影閃撿得到匕首；撿到一把＝再得到 1 次影閃
//   撿到匕首＝下一下普攻變成「影襲」：突刺衝到 Boss 身上（1）→ 揮刀（1），打完停在 Boss 身上（就是半圓的圓心）
//     → 從圓心到每把匕首都是半徑那麼遠，下一次影閃一定到得了
//   這一輪撿到第 1 把：回 1/3 格血　第 2 把：敵人的動作變慢 20%（5 秒）　第 3 把：下一次影閃變成「燕返」（4 點）
// 技能冷卻看這一輪撿到幾把：0 把 11 秒、1 把 8 秒、2 把 5 秒、3 把 0 秒（馬上可以再放）
// 普攻：雙匕首四段，傷害很低（0.5 → 0.5 → 0.5＋0.5 → 1）
// 奧義「燕影決鬥」：衝到 Boss 身邊開始 8 秒決鬥，決鬥中技能沒有冷卻；結束時瞬移到 Boss 背後「千刃終幕」
//   傷害＝4＋決鬥中撿到的匕首數（最多 ＋8）
// =====================================================================
(() => {
const MAIN = '139,92,246', DEEP = '46,16,101', LIGHT = '221,214,254', SILVER = '226,232,240', WHITE = '255,255,255';
const DASH_DIST = DASH * .2;                                    // 一般閃避的距離（衝刺速度 × 0.2 秒 ＝ 144）
const YSK = { cap: 1, cds: [11, 8, 5, 0], range: 0, ahead: 0, r: DASH_DIST * .9, angs: [30, 90, 150] };
const DAG = { life: 4.5, fly: .2, pick: 30, heal: 1 / 3 };   // 匕首丟到 Boss 那邊：要先跑過去，所以留久一點（4.5 秒）
const SD = { spd: DASH, time: .2, dmg: 1, big: 4, inv: .3, grace: 1.2, hang: .3 };   // hang：撿到匕首後停在空中多久（等你按下一次影閃）   // 影閃：速度、時間跟一般閃避一樣；燕返 4 點
const SLOW = { k: .8, time: 5 };
const EMP = { dash: .12, hits: [[.08, 1], [.2, 1]], end: .36, hang: .35, max: 3 };   // 影襲：.12 秒衝到 Boss 身上、兩下各 1 點、打完在 Boss 身上停 .35 秒（不會被推開）                                // 第 2 把：敵人變慢 20%、5 秒
const DUEL = { time: 8, base: 4, maxBonus: 8 };

// ---- 姿勢：雙匕首（前手正握、後手反握）----
Object.assign(POSES, {
  ythrow: pose({ hx: 2, hy: -26, t: PI - .2, aU: 2.6, aL: 2.4, sw: 2.2, bU: -2.4, bL: -2.2, lT: .5, lS: .1, rT: -.4, rS: -.3 }),   // 燕羽：雙手往上、往兩邊甩
  yt1: pose({ hx: -4, hy: -24, t: PI + .1, aU: -1.2, aL: -1.4, sw: -1.5, bU: 1.0, bL: 1.3, lT: .6, lS: .1, rT: -.6, rS: -.5 }),      // 影襲：往後收
  yt2: pose({ hx: 16, hy: -18, t: PI - .8, aU: 1.57, aL: 1.57, sw: 1.57, bU: -1.6, bL: -1.8, lT: 1.3, lS: .6, rT: -1.3, rS: -1.5 }),  // 影襲：突刺
  ysd: pose({ hx: 6, hy: -22, t: PI - .7, aU: 1.6, aL: 1.6, sw: 1.6, bU: -1.4, bL: -1.6, lT: 1.1, lS: .4, rT: -1.0, rS: -1.2 })    // 影閃：整個人壓低往前衝
});
const YATKS = {
  n1: { keys: [[.06, 'n1a', 'io'], [.11, 'n1b', 'out'], [.24, 'n1c', 'io']], hits: [[.06, .11, .5, 100, -34, 96]], lunge: [.06, .11, 300], cancel: .14, next: 'n2' },
  n2: { keys: [[.06, 'n2a', 'io'], [.11, 'n2b', 'out'], [.24, 'n2c', 'io']], hits: [[.06, .11, .5, 95, -64, 124]], lunge: [.06, .11, 220], cancel: .14, next: 'n3' },
  n3: { keys: [[.05, 'n3a', 'io'], [.09, 'n3b', 'out'], [.13, 'n3b', 'lin'], [.18, 'n3c', 'out'], [.32, 'n3c', 'io']],
        hits: [[.05, .09, .5, 100, -26, 80], [.13, .18, .5, 110, -26, 80]], lunge: [.13, .18, 380], cancel: .2, next: 'n4' },
  n4: { keys: [[.08, 'n4a', 'io'], [.18, 'n4a', 'lin'], [.23, 'n4b', 'out'], [.46, 'n4c', 'io']], hits: [[.18, .24, 1, 140, -12, 60]],
        lunge: [.18, .23, 1300], cancel: .36, next: null, heavy: true, charge: [.06, .18] },
  air: { keys: [[.05, 'aira', 'io'], [.11, 'airb', 'out'], [.26, 'airb', 'io']], hits: [[.05, .11, .5, 105, -30, 100]], cancel: .24, next: null },
  cast: { keys: [[.05, 'ythrow', 'out'], [.2, 'ythrow', 'io']], hits: [], cancel: .12, next: null },
  emp: { keys: [[.04, 'yt1', 'io'], [.11, 'yt2', 'out'], [.17, 'n1a', 'io'], [.23, 'n1b', 'out'], [.36, 'n1c', 'io']], hits: [[.08, .12, 1, 150, -20, 70], [.2, .24, 1, 110, -34, 96]], cancel: .36, next: null, heavy: true }   // 影襲（位置、判定由 updateEmp 自己處理；hits 只給揮刀特效用）
};
function atkSfx(id) { noiseBurst(.05, .1, 4200); tone(760, .05, 'triangle', .035, 2); }

// ---- 雙匕首的畫法 ----
function knife(x, y, dx, dy, L, col, normal) {                 // 從 (x, y) 往 (dx, dy) 方向的一把匕首
  const nx = -dy, ny = dx;
  g.fillStyle = normal ? '#2a2236' : col; g.beginPath(); g.arc(x - dx * 3, y - dy * 3, 2, 0, TAU); g.fill();   // 柄頭
  g.strokeStyle = normal ? `rgb(${MAIN})` : col; g.lineWidth = 2; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x + nx * 3.5, y + ny * 3.5); g.lineTo(x - nx * 3.5, y - ny * 3.5); g.stroke();   // 護手（紫色）
  g.fillStyle = normal ? `rgb(${SILVER})` : col; g.beginPath();   // 刀身：微微彎的單刃
  g.moveTo(x + nx * 2, y + ny * 2); g.quadraticCurveTo(x + dx * L * .6 + nx * 2.6, y + dy * L * .6 + ny * 2.6, x + dx * L, y + dy * L);
  g.lineTo(x - nx * 1.6, y - ny * 1.6); g.closePath(); g.fill();
  if (normal) { g.strokeStyle = `rgba(${MAIN},.8)`; g.lineWidth = .8; g.beginPath(); g.moveTo(x + dx * 3, y + dy * 3); g.lineTo(x + dx * L * .8, y + dy * L * .8); g.stroke(); }
}
function drawDaggers(J, col) {
  const normal = col === '#f4f7ff', p = player;
  let [hx, hy] = J.aH, dx = J.tip[0] - hx, dy = J.tip[1] - hy;
  if (J === p.J && !p.atk && !p.sdash && !p.empA) { dx = p.face * .8; dy = .6; }     // 平常：刀尖朝前下方
  const L = Math.hypot(dx, dy) || 1;
  knife(hx, hy, dx / L, dy / L, 26, col, normal);
  const [bx, by] = J.bH, [ex, ey] = J.bE; let ux = ex - bx, uy = ey - by; const M = Math.hypot(ux, uy) || 1; ux /= M; uy /= M;   // 後手：反握，刀身沿著前臂往後
  knife(bx, by, ux * .85 + p.face * .15, uy * .85 + .15, 20, col, normal);
}
function weaponGlow(J) {
  if (!(player.emp > 0)) return;                                // 有影襲可以用：前手的匕首發紫光
  const [hx, hy] = J.aH, [tx, ty] = J.tip;
  g.strokeStyle = `rgba(${MAIN},.95)`; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx + (tx - hx) * .9, hy + (ty - hy) * .9); g.stroke();
}

// ---- 技能「燕羽」：三把匕首丟到 Boss 腳下半圓的 30°、90°、150° ----
function dagPositions() {                                       // 圓心＝Boss 的腳下（站在地上＝地面；飛在空中＝牠身體的下緣）；沒有目標才用自己腳下
  const p = player, t = burstTarget(), r = YSK.r;                // 太靠牆就整個半圓往場內推（形狀不變）
  const ox = t ? t.x + t.w / 2 : p.x + p.w / 2, oy = t ? t.y + t.h : p.y + p.h;
  const cx = clamp(ox, r + 30, VW - r - 30), fy = floorBelow(cx, oy - 4), cy = fy - oy < 40 ? fy : oy;   // 離地不到 40 當作站在地上
  // 為什麼飛行 Boss 也要用牠自己的位置：影襲打完你會停在 Boss 身上，匕首要在 Boss 周圍，下一次影閃才到得了
  return YSK.angs.map(a => { const th = a * PI / 180; return [cx + Math.cos(th) * r, cy - Math.sin(th) * r]; });   // 地面「上方」：y 往上是減
}
function throwDaggers() {
  const p = player, [hx, hy] = p.J ? p.J.aH : [p.x + p.w / 2, p.y + 20];
  p.charges = 0; p.chargeT = 0;
  const pos = dagPositions();
  p.round = { n: 0, cx: pos[1][0], cy: pos[0][1] + Math.sin(PI / 6) * YSK.r, idle: 0 };
  p.dags = pos.map(([x, y], i) => ({ x0: hx, y0: hy, x, y, t: 0, life: DAG.life, i }));
  p.sd = 1; p.sdBig = false;                                     // 先給 1 次影閃（不然撿不到第一把）
  p.atk = null; startAtk('cast');
  pRing(p.x + p.w / 2, p.y + p.h, MAIN); noiseBurst(.1, .1, 3600);
  for (let i = 0; i < 3; i++) setTimeout(() => tone(1300 + i * 260, .05, 'triangle', .035, .4), i * 40);
}
// 這一輪結束（三把都撿完、或匕首都消失了）→ 照撿到的數量決定冷卻
function endRound() {
  const p = player, n = p.round ? p.round.n : 0;
  p.round = null; p.dags = []; p.sd = 0; p.sdBig = false;
  p.ycd = p.duel ? 0 : YSK.cds[Math.min(3, n)];
  if (p.ycd <= 0) { p.charges = YSK.cap; p.chargeT = 0; SFX.ready && SFX.ready(); } else { p.charges = 0; p.chargeT = 0; }
}

// ---- 影閃（特殊閃避）：方向＝搖桿／方向鍵（360 度）；完全由玩家控制，沒推方向就往面前衝 ----
function sdDir() {
  const p = player;
  if (stickId !== null && Math.hypot(stickX, stickY) > .3) return [stickX, stickY];   // 手機：搖桿往哪邊就往哪邊
  const kx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0), ky = (keys.down ? 1 : 0) - (keys.jump ? 1 : 0);
  if (kx || ky) return [kx, ky];                                   // 鍵盤：A／D 左右、W 上、S 下（可以斜）
  return [p.face, 0];                                              // 沒推方向：往面前（不會自己朝匕首）
}
function startShadowDash() {
  const p = player; let [dx, dy] = sdDir(); const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
  p.sd--; p.atk = null; p.empA = null; p.dashT = .05; p.hurtT = 0; p.sdHang = 0;   // dashT > 0：Boss 不會把你推開（可以穿過去）
  p.sdash = { dx, dy, t: 0, hit: [], big: p.sdBig };
  p.sdBig = false;
  if (Math.abs(dx) > .1) p.face = dx > 0 ? 1 : -1;
  p.dodgeT = Math.max(p.dodgeT, SD.inv); p.dodged = false;       // 跟一般閃避一樣有無敵幀（擦過攻擊＝完美閃避）
  noiseBurst(.1, .12, 3400); tone(p.sdash.big ? 300 : 640, .1, 'sawtooth', .045, 2.4);
  if (p.sdash.big) { pRing(p.x + p.w / 2, p.y + p.h / 2, LIGHT); shake = Math.max(shake, 6); }
}
function updateShadowDash(dt) {
  const p = player, d = p.sdash;
  d.t += dt;
  p.dashT = .05;
  p.x = clamp(p.x + d.dx * SD.spd * dt, 8, VW - 8 - p.w);
  p.y = clamp(p.y + d.dy * SD.spd * dt, 0, GROUND - p.h);
  p.vx = p.vy = 0;
  if (Math.random() < .9 && p.J) p.ghosts.push({ J: p.J, life: d.big ? .24 : .16 });
  if (Math.random() < .7) parts.push({ x: p.x + p.w / 2, y: p.y + rand(8, p.h - 6), vx: -d.dx * rand(40, 120), vy: -d.dy * rand(40, 120), life: .3, max: .3, c: MAIN, r: rand(1.5, 3) });
  // 穿過敵人：1 點（燕返 4 點）
  const box = { x: p.x - 10, y: p.y - 6, w: p.w + 20, h: p.h + 12 };
  for (const t of allTargets()) {
    if (d.hit.includes(t) || !overlap(box, t)) continue;
    d.hit.push(t);
    const hb = { x: clamp(p.x, t.x, t.x + t.w - 20), y: p.y, w: 20, h: p.h };
    hitTarget(t, d.big ? SD.big : SD.dmg, hb, d.big); hitFX(hb, d.big, t);
  }
  if (BD.slashHazards) BD.slashHazards(box);
  // 撿匕首（只有影閃撿得到）
  const pc = [p.x + p.w / 2, p.y + p.h / 2];
  for (const g2 of p.dags || []) {
    if (g2.dead || g2.t < DAG.fly) continue;
    const nx = clamp(g2.x, p.x, p.x + p.w), ny = clamp(g2.y, p.y, p.y + p.h);
    if (Math.hypot(nx - g2.x, ny - g2.y) <= DAG.pick) {
      pickDagger(g2);
      // 撿到就停在匕首的位置（身體中心對準匕首）→ 下一把一定在一次閃避的距離內（相鄰兩把的距離＝半徑＝閃避的 0.9 倍）
      p.x = clamp(g2.x - p.w / 2, 8, VW - 8 - p.w); p.y = clamp(g2.y - p.h / 2, 0, GROUND - p.h);
      p.sdash = null; p.vx = p.vy = 0; p.ground = p.y >= GROUND - p.h; p.jumps = Math.max(p.jumps, 1);
      p.sdHang = SD.hang;                                          // 停在匕首上一下下（可以在 Boss 身體裡，不會被推開）
      return;
    }
  }
  if (d.t >= SD.time) {
    if (d.big) {                                                   // 燕返：最後一條長長的斬線
      const ex = p.x + p.w / 2, ey = p.y + p.h / 2, L = SD.spd * SD.time;
      parts.push({ cut: true, x: ex - d.dx * L / 2, y: ey - d.dy * L / 2, ang: Math.atan2(d.dy, d.dx), len: L + 120, life: .3, max: .3 });
      pFlare(ex, ey, 160, MAIN, .3);
    }
    p.sdash = null; p.dashT = 0; p.vx = d.dx * 160; p.vy = d.dy < -.3 ? -200 : 0; p.ground = false; p.jumps = Math.max(p.jumps, 1);
  }
}
function pickDagger(d) {
  const p = player, R = p.round; d.dead = true;
  if (R) R.n++;
  if (p.duel) p.duel.n++;
  const n = R ? R.n : 1, x = d.x, y = d.y;
  p.sd++;                                                         // 撿到一把＝再一次影閃
  p.emp = Math.min(EMP.max, (p.emp || 0) + 1);                    // 也得到一次影襲（下一下普攻）
  let msg = '', col = LIGHT;
  if (n === 1) { if (healThird()) { msg = '+⅓'; col = '180,255,190'; } else msg = '影閃'; }
  else if (n === 2) { enemySlow(SLOW.time); msg = '減速'; col = '190,210,255'; }
  else { p.sdBig = true; msg = '燕返'; col = '255,214,107'; }
  pRing(x, y, MAIN); pSpark(x, y, 10, LIGHT, 420, PI); glint(x, y, SILVER, 0, -80, .4);
  texts.push({ x, y: y - 22, t: .8, m: .8, s: msg, col });
  tone(1100 + n * 220, .07, 'triangle', .05, .6); tone(1650 + n * 220, .1, 'sine', .035);
  if (p.dags.every(q => q.dead)) p.round && (p.round.idle = 0);
}
// ---- 影襲：撿到匕首之後的下一下普攻：突刺衝到 Boss 身上 → 揮刀，打完停在 Boss 身上 ----
function startEmp() {
  const p = player, t = burstTarget();
  p.emp--; p.sdHang = 0; startAtk('emp');
  p.empA = { t: 0, x0: p.x, y0: p.y, tgt: t, done: [] };
  if (t) p.face = t.x + t.w / 2 >= p.x + p.w / 2 ? 1 : -1;
  noiseBurst(.08, .12, 3800); tone(420, .08, 'sawtooth', .05, 2.5);
}
function updateEmp(dt) {
  const p = player, E = p.empA, A = AT('emp'); E.t += dt;
  if (p.atk && p.atk.id === 'emp') p.atk.t = E.t;                 // 動作照時間走（姿勢、殘影）
  const t = E.tgt && allTargets().includes(E.tgt) ? E.tgt : null;
  if (t) {                                                        // 衝到 Boss 身上：站在 Boss 正中間、腳對齊 Boss 的腳（地上的 Boss＝站在半圓的圓心）
    const k = EASE.out(clamp(E.t / EMP.dash, 0, 1));
    const x1 = clamp(t.x + t.w / 2 - p.w / 2, 8, VW - 8 - p.w), y1 = clamp(t.y + t.h - p.h, 0, GROUND - p.h);
    p.x = E.x0 + (x1 - E.x0) * k; p.y = E.y0 + (y1 - E.y0) * k;
    if (E.t < EMP.dash && Math.random() < .8 && p.J) p.ghosts.push({ J: p.J, life: .16 });
  }
  p.vx = p.vy = 0; p.dashT = .05;
  EMP.hits.forEach(([t0, dmg], i) => {                             // 突刺、揮刀：打 Boss（打完一定在 Boss 身上，所以一定打得到）
    if (E.done[i] || E.t < t0) return; E.done[i] = true;
    swingFX(p.atk || { id: 'emp', t: E.t, from: p.pose }, A, i);
    for (const q of allTargets()) {
      const hb = { x: p.x - 30, y: p.y - 10, w: p.w + 60, h: p.h + 20 };
      if (overlap(hb, q)) { hitTarget(q, dmg, hb); hitFX(hb, i === 0, q); }
    }
  });
  if (E.t >= EMP.end) { p.empA = null; p.atk = null; p.dashT = 0; p.sdHang = EMP.hang; }   // 打完：停在 Boss 身上一下（不會被推開），可以馬上影閃去下一把
}
function healThird() {
  const p = player; if (p.hp >= p.maxHp) return false;
  p.hp = Math.min(p.maxHp, Math.round((p.hp + DAG.heal) * 3) / 3);   // 用「三分之一」為單位存，不會有 0.3333… 的誤差
  return true;
}
function enemySlow(t) { window.enemySlowT = Math.max(window.enemySlowT || 0, t); window.enemySlowK = SLOW.k; }   // game.js：敵人這段時間 ×0.8 速度

function updateRound(dt) {
  const p = player; if (!p.round) return;
  for (const d of p.dags) {
    if (d.dead) continue;
    d.t += dt; d.life -= dt;
    if (d.t >= DAG.fly && !d.landed) { d.landed = true; spark(d.x, d.y, 5, SILVER, 240, PI); }
    if (d.life <= 0) { d.dead = true; pSpark(d.x, d.y, 6, MAIN, 200, PI); }
  }
  p.dags = p.dags.filter(d => !d.dead);
  // 匕首都沒了：剩下的影閃再留一下（例如撿完第 3 把要放燕返），沒用掉就結束這一輪
  if (!p.dags.length && !p.sdash) { p.round.idle += dt; if (p.sd <= 0 || p.round.idle > SD.grace) endRound(); }
}

// ---- 畫：空中的匕首、決鬥的燕紋、敵人變慢的光環 ----
function drawYanWorld() {
  const p = player; if (!p) return;
  for (const d of p.dags || []) {
    let x, y, ang;
    if (d.t < DAG.fly) { const k = EASE.out(d.t / DAG.fly); x = d.x0 + (d.x - d.x0) * k; y = d.y0 + (d.y - d.y0) * k; ang = d.t * 40; }   // 飛出去：一邊轉
    else { x = d.x; y = d.y + Math.sin(timer * 4 + d.i) * 2; ang = PI / 2; }   // 停在空中：刀尖朝下，上下浮動
    const blink = d.life < 1 && Math.floor(d.life * 10) % 2 === 0;
    if (d.t >= DAG.fly) {
      const a = blink ? .3 : 1, pulse = .8 + .2 * Math.sin(timer * 8 + d.i * 2);
      const gr = g.createRadialGradient(x, y, 2, x, y, 34); gr.addColorStop(0, `rgba(${MAIN},${.5 * a})`); gr.addColorStop(1, `rgba(${MAIN},0)`);
      g.fillStyle = gr; g.fillRect(x - 34, y - 34, 68, 68);
      g.strokeStyle = `rgba(${LIGHT},${.75 * a})`; g.lineWidth = 2;
      g.beginPath(); g.arc(x, y, DAG.pick * pulse, timer * 3, timer * 3 + 4.4); g.stroke();   // 撿得到的範圍
    }
    if (blink) continue;
    g.save(); g.translate(x, y); g.rotate(ang); g.scale(1.45, 1.45); g.translate(-10, 0);
    g.fillStyle = `rgb(${SILVER})`; g.beginPath(); g.moveTo(0, -3); g.quadraticCurveTo(14, -3.5, 24, 0); g.lineTo(0, 2.5); g.closePath(); g.fill();
    g.strokeStyle = `rgb(${MAIN})`; g.lineWidth = 2.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, -6); g.lineTo(0, 6); g.stroke();
    g.strokeStyle = '#1c1628'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(-1, 0); g.lineTo(-11, 0); g.stroke();
    g.fillStyle = `rgb(${LIGHT})`; g.beginPath(); g.arc(-12, 0, 2.2, 0, TAU); g.fill();
    g.restore();
  }
  // 敵人變慢中：Boss 腳下一圈慢慢轉的紫色鐘紋
  if (window.enemySlowT > 0) for (const t of allTargets()) {
    const x = t.x + t.w / 2, y = Math.min(GROUND, t.y + t.h) - 2, R = Math.max(40, t.w * .7), a = Math.min(1, enemySlowT);
    g.strokeStyle = `rgba(${LIGHT},${.6 * a})`; g.lineWidth = 2;
    g.beginPath(); g.ellipse(x, y, R, R * .22, 0, 0, TAU); g.stroke();
    for (let i = 0; i < 12; i++) { const th = i / 12 * TAU - timer * .8; g.beginPath(); g.moveTo(x + Math.cos(th) * R * .82, y + Math.sin(th) * R * .18); g.lineTo(x + Math.cos(th) * R, y + Math.sin(th) * R * .22); g.stroke(); }
  }
  // 決鬥中：Boss 頭上一個紫色的燕紋，數字＝這次決鬥撿到幾把
  const D = p.duel; if (D && D.tgt && allTargets().includes(D.tgt)) {
    const t = D.tgt, x = t.x + t.w / 2, y = t.y - 34 + Math.sin(timer * 4) * 3;
    g.save(); g.translate(x, y);
    g.fillStyle = `rgba(${DEEP},.85)`; g.strokeStyle = `rgb(${MAIN})`; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, -16); g.lineTo(13, -2); g.lineTo(5, 0); g.lineTo(16, 12); g.lineTo(0, 5); g.lineTo(-16, 12); g.lineTo(-5, 0); g.lineTo(-13, -2); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.font = '700 13px sans-serif'; g.textAlign = 'center'; g.fillText(String(D.n), 0, 32);
    g.restore();
    const k = D.t / DUEL.time; g.strokeStyle = `rgba(${MAIN},.8)`; g.lineWidth = 3;   // 決鬥剩下的時間：腳下一圈慢慢缺掉的紫環
    g.beginPath(); g.arc(p.x + p.w / 2, p.y + p.h + 2, 20, -PI / 2, -PI / 2 + TAU * k); g.stroke();
  }
  // 有影襲：身邊飄著紫色的小刀光（幾次就幾道；燕返準備好時變金色）
  if (p.emp > 0 && p.J) for (let i = 0; i < Math.min(3, p.emp); i++) {
    const a = timer * 5 + i * TAU / Math.min(3, p.emp), [hx, hy] = p.J.hip, x = hx + Math.cos(a) * 22, y = hy - 22 + Math.sin(a) * 8;
    g.save(); g.translate(x, y); g.rotate(a + PI / 2); g.fillStyle = p.sdBig ? 'rgba(255,214,107,.95)' : `rgba(${LIGHT},.9)`; g.beginPath(); g.moveTo(0, -7); g.lineTo(2, 0); g.lineTo(0, 7); g.lineTo(-2, 0); g.fill(); g.restore();
  }
}

// ---- 奧義「燕影決鬥」----
function burstTarget() {
  const p = player, ts = allTargets(); if (!ts.length) return null;
  const ok = ts.filter(t => !(t === boss && BD.immune && BD.immune(t))), list = ok.length ? ok : ts, px = p.x + p.w / 2;
  return list.reduce((a, t) => Math.abs(t.x + t.w / 2 - px) < Math.abs(a.x + a.w / 2 - px) ? t : a);
}
function yanBurst() {
  const p = player, t = burstTarget();
  p.mp = 0; p.atk = null; p.sdash = null; p.dashT = 0;
  hitstop = .3; shake = 12; SFX.burst2();
  cutText.innerHTML = '<small>奧 義</small>燕影決鬥'; cutText.classList.remove('pink', 'green', 'orange', 'red', 'gold'); cutText.classList.add('violet');
  cutText.style.transition = 'none'; cutText.style.opacity = 1; cutText.style.transform = 'translateX(-50%) scale(1.15)';
  setTimeout(() => { cutText.style.transition = 'opacity .5s, transform .5s'; cutText.style.opacity = 0; cutText.style.transform = 'translateX(-50%) scale(1)'; cutText.classList.remove('violet'); }, 650);
  flashEl.style.background = '#8b5cf6'; flashEl.style.transition = 'none'; flashEl.style.opacity = .55;
  setTimeout(() => { flashEl.style.transition = 'opacity .5s'; flashEl.style.opacity = 0; setTimeout(() => { flashEl.style.background = '#fff'; flashEl.style.transition = ''; }, 520); }, 60);
  const ox = p.x + p.w / 2, oy = p.y + p.h / 2;
  if (t) {                                                       // 瞬間貼到 Boss 身邊（留下一道黑紫色的影子）
    const side = ox < t.x + t.w / 2 ? -1 : 1;
    p.x = clamp(side < 0 ? t.x - p.w - 14 : t.x + t.w + 14, 8, VW - 8 - p.w);
    p.y = Math.min(Math.max(p.y, t.y + t.h - p.h), GROUND - p.h); p.face = -side;
    for (let i = 0; i < 6; i++) p.ghosts.push({ J: p.J, life: .2 - i * .015 });
    parts.push({ cut: true, x: (ox + p.x + p.w / 2) / 2, y: (oy + p.y + p.h / 2) / 2, ang: Math.atan2(p.y + p.h / 2 - oy, p.x + p.w / 2 - ox), len: Math.abs(p.x + p.w / 2 - ox) + 40, life: .25, max: .25 });
  }
  p.vx = p.vy = 0;
  p.duel = { t: DUEL.time, n: 0, tgt: t };
  if (!p.round) { p.charges = YSK.cap; p.chargeT = 0; }            // 決鬥中技能沒有冷卻
  for (let i = 0; i < 3; i++) pRing(p.x + p.w / 2, p.y + p.h / 2, LIGHT, i * .1);
  pFlare(p.x + p.w / 2, p.y + p.h / 2, 220, MAIN, .4);
}
function duelFinish() {                                          // 決鬥結束：瞬移到 Boss 背後「千刃終幕」
  const p = player, D = p.duel; p.duel = null;
  const t = D.tgt && allTargets().includes(D.tgt) ? D.tgt : burstTarget(); if (!t) return;
  const dmg = DUEL.base + Math.min(DUEL.maxBonus, D.n), imm = BD.immune && t === boss && BD.immune(t);
  const back = t === boss && boss.face ? -boss.face : (p.x + p.w / 2 < t.x + t.w / 2 ? 1 : -1);   // Boss 背後那一邊
  const ox = p.x + p.w / 2, oy = p.y + p.h / 2;
  p.x = clamp(back > 0 ? t.x + t.w + 10 : t.x - p.w - 10, 8, VW - 8 - p.w); p.y = Math.min(Math.max(p.y, t.y + t.h - p.h), GROUND - p.h); p.face = -back;
  p.atk = null; p.sdash = null; p.vx = p.vy = 0; skillInv(.4);
  const cx = t.x + t.w / 2, cy = t.y + t.h / 2, hb = { x: cx - 30, y: cy - 30, w: 60, h: 60 };
  if (!imm) { hitTarget(t, dmg, hb, true); hitFX(hb, true, t); }
  for (let i = 0; i < 8; i++) { const a = i / 8 * PI + rand(-.1, .1); parts.push({ cut: true, x: cx, y: cy, ang: a, len: 220 + i * 10, life: .18 + i * .025, max: .3 }); }
  bolt(ox, oy, p.x + p.w / 2, p.y + p.h / 2, MAIN, 2, .25, 1);
  pFlare(cx, cy, 260, MAIN, .4); pRing(cx, cy, LIGHT); pRing(cx, cy, WHITE, .08); pSpark(cx, cy, 24, SILVER, 900, PI);
  texts.push({ x: cx, y: t.y - 30, t: 1.2, m: 1.2, s: `千刃終幕 ×${D.n}`, col: LIGHT });
  shake = 18; hitstop = Math.max(hitstop, .14); SFX.heavy();
}

function updateYan(dt) {
  const p = player;
  if (p.char !== 'yan') return;
  // 技能冷卻：這一輪進行中不回；結束後照撿到的數量（11／8／5／0 秒）
  if (!p.round && p.charges < YSK.cap) {
    if (p.duel) { p.charges = YSK.cap; p.chargeT = 0; }
    else { p.chargeT += dt; if (p.chargeT >= p.ycd) { p.charges = YSK.cap; p.chargeT = 0; SFX.ready(); } }
  }
  // 影閃：有次數時，按閃避鍵＝影閃（取代一般閃避）
  if (p.sd > 0 && pressed.dash && !p.sdash) { pressed.dash = false; startShadowDash(); }
  if (p.empA && p.hurtT > 0) p.empA = null;                        // 被打斷
  if (p.emp > 0 && pressed.attack && !p.sdash && !p.empA && p.hurtT <= 0) { pressed.attack = false; startEmp(); }
  updateRound(dt);
  if (p.duel) {
    const D = p.duel; D.t -= dt;
    if (Math.random() < dt * 24) parts.push({ x: p.x + rand(0, p.w), y: p.y + rand(6, p.h), vx: rand(-20, 20), vy: rand(-90, -40), life: .45, max: .45, c: MAIN, r: rand(1.5, 3) });
    if (D.t <= 0) duelFinish();
  }
}

CHARACTERS.yan = {
  name: '玄燕',
  fx: 'shadow',                                                  // 特效風格（js/charfx.js）：影
  tag: '紫・刺客（難）',
  desc: '<b style="color:#f87171">高難度：血量 4 格；普攻很輕，傷害靠技能</b><br>技能「燕羽」：在 Boss 腳下（飛行 Boss＝牠身體下緣）的半圓丟出三把匕首，得到一次「影閃」<br>影閃：閃避時搖桿往哪就衝哪（360°；沒推就往前），穿過敵人 1 點；只有影閃撿得到匕首，撿到再給一次<br>撿到匕首：下一下普攻變「影襲」：突刺衝到 Boss 身上＋揮刀（1＋1），打完停在 Boss 身上<br>第 1 把回 1/3 血、第 2 把敵人變慢 20%、第 3 把下一次影閃變燕返（4 點）<br>技能冷卻：撿 0／1／2／3 把＝11／8／5／0 秒<br>奧義「燕影決鬥」：8 秒內技能沒有冷卻，結束時千刃終幕（撿越多越痛）',
  main: MAIN, deep: DEEP,
  scarf: '#6d28d9', blade: `rgb(${SILVER})`,
  // 外觀（js/body.js）：黑紫色長外套（燕尾）、深色短髮、蒙面
  look: { hair: '#17131f', hairStyle: 'short', tie: '#a78bfa', coat: '#1f1b2e', coat2: '#7c3aed', trim: '#c4b5fd', pants: '#100e18', boots: '#191522', belt: '#4c1d95', eye: '#a78bfa', tails: 17, mask: '#2a2440' },
  maxHp: 4, speed: 1.15, swLen: 28,
  atks: YATKS, atkSfx, drawWeapon: drawDaggers, weaponGlow,
  burstColor: LIGHT, burstIn: [MAIN, DEEP],
  skill: {
    cap: YSK.cap, range: YSK.range, ahead: YSK.ahead,
    get cd() { return Math.max(.01, player && player.ycd || YSK.cds[0]); },   // 冷卻長度每一輪不一樣（給技能鍵的冷卻圈用）
    icon: '<path d="M12 4v7"/><path d="M5 9l4 4"/><path d="M19 9l-4 4"/><path d="M4 19h16"/>',
    instant: true,                                               // 不用瞄準：一按就丟（匕首的位置固定在 Boss 腳下的半圓）
    busy: () => !!player.sdash || !!player.round,
    cast: throwDaggers
  },
  specialDash: () => player.sd > 0,                              // 手機閃避鍵變紫色（下一次閃避是影閃）
  init(p) { p.sdash = null; p.sdHang = 0; p.empA = null; p.emp = 0; p.dags = []; p.round = null; p.sd = 0; p.sdBig = false; p.duel = null; p.ycd = YSK.cds[0]; window.enemySlowT = 0; },
  update: updateYan,
  override(dt) {                                                 // 影閃中、停在匕首上時由角色自己控制位置
    const p = player;
    p.phasing = !!p.sdash || !!p.empA || p.sdHang > 0;           // 影閃、影襲中可以穿過 Boss 的身體（古樹的樹幹也可以）
    if (p.sdash) { updateShadowDash(dt); return true; }
    if (p.empA) { updateEmp(dt); return true; }
    if (p.sdHang > 0) { p.sdHang -= dt; p.vx = p.vy = 0; p.dashT = p.sdHang > 0 ? .05 : 0; return p.sdHang > 0; }
    return false;
  },
  drawWorld: drawYanWorld,
  burst: yanBurst
};
})();
