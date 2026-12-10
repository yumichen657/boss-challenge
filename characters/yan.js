// =====================================================================
// 角色：玄燕（刺客・雙匕首）　難度高：血量只有 4 格；普攻很輕，傷害靠「閃避反擊」
// 黑紫色配銀色；特效風格「影」（js/charfx.js 的 shadow）
//
// 沒有普攻、也不用按攻擊（使用者：「刺客也能閃避直接造成效果，不要按普攻」）：攻擊鍵＝閃避，閃避本身就會觸發反擊
// 閃避反擊「燕返三斬」：影分身瞬間出現在 Boss 身邊（整個畫面都夠得到，飛在空中也是），三刀連成「之」字穿過牠。會自動放的時機：
//   ・完美閃避（攻擊擦過閃避的無敵幀）或「擦刃」兩次（劍鬼的血線從身邊很近的地方掃過、沒被斬到）→ 馬上自動放一輪
//     （Boss 無敵、還在斬上一輪的時候先存著，最多 7 次，可以放的時候一輪接一輪自動放）
//   ・有「燕返層數」時，任何一次閃避結束 → 自動放一輪、用掉 1 層
//   三刀是「影分身」去斬的：玄燕本人留在原地、可以馬上再閃避（使用者：「讓他的分身打，自己留在原地」）
//   （以前是本人衝過去斬，斬完掉在 Boss 身上直接吃到下一招）
//   層數：技能＋1 層，最多 7 層；完美閃避不會讓時間變慢（玄燕專用）
// 閃避的特殊機制「殘影」：每次閃避，起點留下一個紫色殘影（1.6 秒，最多 3 個）
//   → 殘影還在的時候放燕返：每個殘影也會一起衝向 Boss 斬一刀（各 1，殺意中 ×1.6）＝先閃避幾次、再反擊，傷害更高
//   ① 從下面往斜上方斬過去（弧線，斬過 Boss 的上半身）② 折回來往斜下方斬（穿過 Boss）③ 再往斜上方斬穿（穿過 Boss 正中間）
//   每刀 1.2、1.2、1.6 點；斬的途中無敵
//   → 玄燕要靠「看前搖 → 閃避 → 馬上反擊」打傷害（跟這個遊戲的玩法一樣：看懂前搖才打得痛）
// 技能「殺意」（一按就放，冷卻 10 秒）：① 燕返層數＋1 ② 8 秒內閃避反擊（含殘影）的傷害 ×1.6
// 奧義「燕舞・五芒」：圍著 Boss 連斬五刀，像畫星星一樣交叉穿過牠（2＋2＋2＋2，最後一刀長斬 6），全程無敵
// 普攻：雙匕首四段，傷害很低（0.5 → 0.5 → 0.5＋0.5 → 1）
// =====================================================================
(() => {
const MAIN = '139,92,246', DEEP = '46,16,101', LIGHT = '221,214,254', SILVER = '226,232,240', WHITE = '255,255,255';
const CNT = { dmg: [1.2, 1.2, 1.6] };                                        // 一輪三刀 1.2＋1.2＋1.6（沒有普攻之後反擊變多，所以每刀調低）
const KILL = { cd: 10, time: 8, mul: 1.6 };                                  // 殺意：8 秒內反擊 ×1.6
const STK_MAX = 7;                                                           // 燕返層數最多 5 層
const PEND = { max: 7 };                                                     // 完美閃避存的反擊：最多 5 次，沒有時間限制（存到你按攻擊為止）
const STAR = { dmg: [2, 2, 2, 2, 6] };
const SHADE = { life: 1.6, max: 3, dmg: 1, gap: .07 };              // 殘影：留 1.6 秒、最多 3 個，燕返時各斬一刀 1
const SILS = new Map(); let shadeId = 0;                              // 殘影的剪影圖（不放在 player 身上：錄影工具存檔時不能有畫布）

// ---- 普攻：雙匕首四段（很輕）----
const YATKS = {
  n1: { keys: [[.06, 'n1a', 'io'], [.11, 'n1b', 'out'], [.24, 'n1c', 'io']], hits: [[.06, .11, .5, 100, -34, 96]], lunge: [.06, .11, 300], cancel: .14, next: 'n2' },
  n2: { keys: [[.06, 'n2a', 'io'], [.11, 'n2b', 'out'], [.24, 'n2c', 'io']], hits: [[.06, .11, .5, 95, -64, 124]], lunge: [.06, .11, 220], cancel: .14, next: 'n3' },
  n3: { keys: [[.05, 'n3a', 'io'], [.09, 'n3b', 'out'], [.13, 'n3b', 'lin'], [.18, 'n3c', 'out'], [.32, 'n3c', 'io']],
        hits: [[.05, .09, .5, 100, -26, 80], [.13, .18, .5, 110, -26, 80]], lunge: [.13, .18, 380], cancel: .2, next: 'n4' },
  n4: { keys: [[.08, 'n4a', 'io'], [.18, 'n4a', 'lin'], [.23, 'n4b', 'out'], [.46, 'n4c', 'io']], hits: [[.18, .24, 1, 140, -12, 60]],
        lunge: [.18, .23, 1300], cancel: .36, next: null, heavy: true, charge: [.06, .18] },
  air: { keys: [[.05, 'aira', 'io'], [.11, 'airb', 'out'], [.26, 'airb', 'io']], hits: [[.05, .11, .5, 105, -30, 100]], cancel: .24, next: null },
  yslash: { keys: [[.03, 'n1a', 'io'], [.07, 'n1b', 'out'], [.2, 'n1c', 'io']], hits: [], cancel: 1, next: null },   // 斬擊路線上的姿勢（位置、判定由 updatePath 處理）
  cast: { keys: [[.05, 'n2a', 'out'], [.18, 'n2a', 'io']], hits: [], cancel: .1, next: null }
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
  if (J === p.J && !p.atk && !p.path) { dx = p.face * .8; dy = .6; }     // 平常：刀尖朝前下方
  const L = Math.hypot(dx, dy) || 1;
  knife(hx, hy, dx / L, dy / L, 26, col, normal);
  const [bx, by] = J.bH, [ex, ey] = J.bE; let ux = ex - bx, uy = ey - by; const M = Math.hypot(ux, uy) || 1; ux /= M; uy /= M;   // 後手：反握，刀身沿著前臂往後
  knife(bx, by, ux * .85 + p.face * .15, uy * .85 + .15, 20, col, normal);
}
function counterReady() { const p = player; return p.pend > 0 || (p.armed && p.stk > 0); }   // 完美閃避存的反擊，或「有層數＋閃避過」
function weaponGlow(J) {
  if (!counterReady()) return;                                   // 可以反擊：前手的匕首發紫光
  const [hx, hy] = J.aH, [tx, ty] = J.tip;
  g.strokeStyle = `rgba(${MAIN},.95)`; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx + (tx - hx) * .9, hy + (ty - hy) * .9); g.stroke();
}

// ---- 目標：最近的、打得動的敵人 ----
function nearTarget(maxX = 1e9, maxY = 1e9) {
  const p = player, px = p.x + p.w / 2, py = p.y + p.h / 2;
  let best = null, bs = 1e9;
  for (const t of allTargets()) {
    const dx = Math.abs(t.x + t.w / 2 - px) - t.w / 2, dy = Math.abs(t.y + t.h / 2 - py) - t.h / 2;
    if (dx > maxX || dy > maxY) continue;
    const s = Math.max(0, dx) + (t === boss && BD.immune && BD.immune(t) ? 5000 : 0);
    if (s < bs) { bs = s; best = t; }
  }
  return best;
}

// ---- 斬擊路線（燕返三斬、五芒共用）：玩家沿著一段一段的線衝過去，每段穿過 Boss 就打一下 ----
// segs：[{ to:[x,y], ctrl:[x,y]（有的話是弧線）, dur, dmg, gap }]；座標是玩家身體的中心
const clampPt = ([x, y]) => [clamp(x, 24, VW - 24), clamp(y, 60, GROUND - player.h / 2)];
function startPath(segs, kind, mul = 1) {
  const p = player;
  p.path = { segs, i: 0, t: 0, from: [p.x + p.w / 2, p.y + p.h / 2], kind, mul, lines: [] };
  p.atk = null; p.dashT = 0; p.hurtT = 0; p.vx = p.vy = 0;
  segStart();
}
function segStart() {
  const p = player, P = p.path, s = P.segs[P.i];
  if (Math.abs(s.to[0] - P.from[0]) > 4) p.face = s.to[0] > P.from[0] ? 1 : -1;
  startAtk('yslash'); P.hit = [];
  noiseBurst(.06, .12, 3600); tone(560 + P.i * 90, .06, 'sawtooth', .04, 2.6);
}
function bez(a, c, b, u) { const v = 1 - u; return c ? [v * v * a[0] + 2 * v * u * c[0] + u * u * b[0], v * v * a[1] + 2 * v * u * c[1] + u * u * b[1]] : [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; }
function updatePath(dt) {
  const p = player, P = p.path, s = P.segs[P.i];
  p.dodgeT = Math.max(p.dodgeT, .08); p.dodgeSrc = 'skill'; p.dodged = true;           // 斬的途中無敵（不算完美閃避）
  p.dashT = .05; p.vx = p.vy = 0;                                 // dashT > 0：Boss 不會把你推開
  if (P.wait > 0) { P.wait -= dt; return; }                       // 段跟段之間停一下（一刀一刀看得清楚）
  P.t += dt; if (p.atk) p.atk.t = Math.min(P.t / s.dur * .2, .2);
  const u = EASE.out(clamp(P.t / s.dur, 0, 1)), pos = bez(P.from, s.ctrl, s.to, u);
  p.x = clamp(pos[0] - p.w / 2, 8, VW - 8 - p.w); p.y = clamp(pos[1] - p.h / 2, 0, GROUND - p.h);
  P.gh = (P.gh || 0) - dt; if (p.J && P.gh <= 0) { P.gh = .03; p.ghosts.push({ J: p.J, life: .18 }); }   // 殘影每 0.03 秒一個（以前每 1/120 秒就一個，同時有 20 幾個要畫，太重）
  // 判定：身體掃過去的地方碰到敵人（每段每個敵人一次）
  const box = { x: p.x - 18, y: p.y - 12, w: p.w + 36, h: p.h + 24 };
  if (s.dmg > 0) for (const t of allTargets()) {                  // dmg 0＝只是移動到下一刀的起點（不打、不留斬痕）
    if (P.hit.includes(t) || !overlap(box, t)) continue;
    P.hit.push(t);
    const hb = { x: clamp(p.x, t.x, t.x + t.w - 20), y: clamp(p.y, t.y, t.y + t.h - 20), w: 20, h: 20 }, big = (P.i === P.segs.length - 1 || !!(P.segs[P.i + 1] && P.segs[P.i + 1].ret));
    hitTarget(t, Math.round(s.dmg * P.mul * 10) / 10, hb, P.kind === 'star'); hitFX(hb, big, t);
  }
  if (BD.slashHazards) BD.slashHazards(box);
  if (P.t >= s.dur) {
    // 留下一道斬痕（照路線畫，慢慢淡掉）
    const pts = []; for (let k = 0; k <= 10; k++) pts.push(bez(P.from, s.ctrl, s.to, k / 10));
    if (s.dmg > 0) p.slashes.push({ pts, life: P.kind === 'star' ? 1.6 : .45, max: P.kind === 'star' ? 1.6 : .45, w: ((P.i === P.segs.length - 1 || !!(P.segs[P.i + 1] && P.segs[P.i + 1].ret)) ? 7 : 4) * (P.kind === 'star' ? 1.4 : 1) });
    pSpark(s.to[0], s.to[1], 6, LIGHT, 420, PI);
    P.from = s.to; P.i++; P.t = 0; P.wait = s.gap || 0;
    if (P.i >= P.segs.length) { endPath(); return; }
    segStart();
  }
}
function endPath() {
  const p = player, P = p.path; p.path = null; p.atk = null; p.dashT = 0;
  p.vx = p.face * 140; p.vy = -180; p.ground = false; p.jumps = Math.max(p.jumps, 1);
  if (P.kind === 'star') {                                        // 五芒：最後所有斬痕一起閃一下
    for (const L of p.slashes) L.flash = .25;
    shake = Math.max(shake, 16); SFX.heavy();
  }
}

// ---- 燕返三斬：「之」字三刀（影片一）----
function triSegs(t, from) {
  const p = player, cx = t.x + t.w / 2, top = t.y, bot = Math.min(GROUND, t.y + t.h), hw = t.w / 2;
  let s = from[0] <= cx ? 1 : -1;                                // 從分身這一邊往另一邊斬
  if (cx + s * (hw + 140) > VW - 30 || cx + s * (hw + 140) < 30) s = -s;   // 另一邊是牆：反過來
  const yLow = Math.min(bot - 24, GROUND - p.h / 2), yHigh = Math.max(70, top - 50);
  const A = clampPt([cx + s * (hw + 70), yHigh]);                 // ① 往斜上方（弧線斬過 Boss 的上半身）
  const B = clampPt([cx - s * (hw + 60), yLow]);                  // ② 折回斜下方（穿過 Boss）
  const D = clampPt([cx + s * (hw + 140), Math.max(60, top - 80)]);   // ③ 再往斜上方斬穿（穿過 Boss 正中間）
  const ctrl = [cx, top + Math.min(40, (bot - top) * .25)];         // 弧線的彎曲點在 Boss 上半身 → 第一刀也會斬到
  return [{ to: A, ctrl, dur: .11, dmg: CNT.dmg[0], gap: .03 }, { to: B, dur: .08, dmg: CNT.dmg[1], gap: .03 }, { to: D, dur: .1, dmg: CNT.dmg[2] }];
}
// 燕返：由「影分身」去斬（使用者：「讓他的分身打，自己留在原地可以繼續閃避」）
//   分身從玄燕身上分出來、瞬間出現在 Boss 旁邊斬「之」字三刀，斬完就散掉；玄燕本人不動、不會被帶到 Boss 身上，可以馬上再閃避
function startTriple(t) {
  const p = player, mul = p.killT > 0 ? KILL.mul : 1;
  if (p.pend > 0) p.pend--;                                        // 完美閃避存的：一次用 1 次（＝刷三刀）
  else p.stk--;                                                    // 用 1 層燕返層數
  p.armed = false;                                                 // 一次閃避只換一輪（完美閃避另外算）
  const ox = p.x + p.w / 2, oy = p.y + p.h / 2, cx = t.x + t.w / 2, cy = t.y + t.h / 2, sd = ox <= cx ? 1 : -1;
  const from = clampPt([cx - sd * (t.w / 2 + 50), oy]);            // 分身出現在 Boss 靠你這一邊的旁邊
  // 路線存成「相對 Boss 中心」的位置：Boss 移動的話，分身每一刀都跟著牠（不會斬空）
  const rel = q => q && [q[0] - cx, q[1] - cy];
  const segs = triSegs(t, from).map(g2 => ({ to: rel(g2.to), ctrl: rel(g2.ctrl), dur: g2.dur, dmg: g2.dmg, gap: g2.gap }));
  p.clone = { id: ++shadeId, J: p.J, ox, oy, tg: t, from: rel(from), pos: from, segs, i: 0, t: 0, wait: .04, mul, trail: [], started: -1 };
  p.shades.forEach((S, i) => { const [hx, hy] = S.J.hip; p.shadeHits.push({ x: hx, y: hy - 6, delay: .12 + i * SHADE.gap, mul }); });   // 殘影一起衝過去
  p.shades = [];
  pRing(ox, oy, mul > 1 ? '255,214,107' : LIGHT); pRing(from[0], from[1], MAIN);
  p.slashes.push({ pts: [[ox, oy], from], life: .18, max: .18, w: 2 });   // 分身從你身上衝出去的一道細光
  texts.push({ x: ox, y: p.y - 18, t: .6, m: .6, s: (mul > 1 ? '燕返・殺' : '燕返'), col: mul > 1 ? '255,214,107' : LIGHT });
  noiseBurst(.06, .12, 3600);
}
function updateClone(dt) {
  const p = player, C = p.clone; if (!C) return;
  if (!allTargets().includes(C.tg)) { const t = nearTarget(); if (!t) { p.clone = null; return; } C.tg = t; }   // 目標不見了（分身散掉、Boss 換形態）→ 換最近的
  const t = C.tg, cx = t.x + t.w / 2, cy = t.y + t.h / 2, abs = q => q && clampPt([cx + q[0], cy + q[1]]);
  if (C.wait > 0) { C.wait -= dt; return; }
  const s = C.segs[C.i], big = C.i === C.segs.length - 1;
  // 每一刀「一出來就算打中」（使用者：「動畫出來就有傷害，不然一直空」）：不用等分身真的碰到 Boss
  if (C.started !== C.i) {
    C.started = C.i;
    const hb = { x: cx - 10, y: cy - 10, w: 20, h: 20 };
    if (s.dmg > 0) { hitTarget(t, Math.round(s.dmg * C.mul * 10) / 10, hb, false); hitFX(hb, big, t); }
    tone(560 + C.i * 90, .06, 'sawtooth', .04, 2.6);
  }
  C.t += dt;
  const u = EASE.out(clamp(C.t / s.dur, 0, 1)), a = abs(C.from), b = abs(s.to), pos = bez(a, abs(s.ctrl), b, u);
  C.pos = pos; C.trail.push(pos); if (C.trail.length > 5) C.trail.shift();
  if (BD.slashHazards) BD.slashHazards({ x: pos[0] - 33, y: pos[1] - 40, w: 66, h: 80 });
  if (C.t >= s.dur) {
    const pts = []; for (let k = 0; k <= 10; k++) pts.push(bez(a, abs(s.ctrl), b, k / 10));
    p.slashes.push({ pts, life: .45, max: .45, w: big ? 7 : 4 });
    pSpark(b[0], b[1], 6, LIGHT, 420, PI);
    C.from = s.to; C.i++; C.t = 0; C.wait = s.gap || 0;
    if (C.i >= C.segs.length) { p.clone = null; for (let k = 0; k < 6; k++) parts.push({ x: b[0] + rand(-14, 14), y: b[1] + rand(-24, 24), vx: rand(-60, 60), vy: rand(-90, -20), life: .4, max: .4, c: MAIN, r: rand(2, 4) }); }   // 斬完散成紫煙
  }
}

// ---- 技能「殺意」----
function killCast() {
  const p = player;
  p.charges = 0; p.chargeT = 0;
  p.stk = Math.min(STK_MAX, p.stk + 1); p.killT = KILL.time;
  p.atk = null; startAtk('cast');
  const x = p.x + p.w / 2, y = p.y + p.h / 2;
  pFlare(x, y, 160, MAIN, .3); pRing(x, y, LIGHT); pRing(x, y, MAIN, .1);
  texts.push({ x, y: p.y - 20, t: .8, m: .8, s: '殺意', col: '255,214,107' });
  tone(220, .3, 'sawtooth', .06, 1.5); noiseBurst(.2, .12, 1500);
}

// ---- 奧義「燕舞・五芒」：像畫星星一樣圍著 Boss 連斬五刀（影片二）----
function burstTarget() { return nearTarget(); }
function starSegs(t) {
  const cx = t.x + t.w / 2, top = t.y, bot = Math.min(GROUND, t.y + t.h), hw = t.w / 2, R = Math.max(150, hw + 90);
  const hi = Math.max(70, top - 90), lo = Math.min(bot - 20, GROUND - 28);
  const P1 = clampPt([cx + R * .9, hi]);                          // ① 左下 → 右上（弧線）
  const P2 = clampPt([cx + R * .55, lo]);                         // ② 直直往下（Boss 右邊）
  const P3 = clampPt([cx - R * .65, hi - 10]);                    // ③ 往左上（穿過 Boss）
  const P4 = clampPt([cx + R * .75, lo]);                         // ④ 往右下（穿過 Boss）
  const S5 = clampPt([cx - R * 1.4, lo + 4]), P5 = clampPt([cx + R * 1.6, hi - 30]);   // ⑤ 從左下很遠，一刀長斬到右上很遠（穿過正中間）
  return [
    { to: P1, ctrl: [cx - R * .2, hi - 40], dur: .12, dmg: STAR.dmg[0], gap: .04 },
    { to: P2, dur: .09, dmg: STAR.dmg[1], gap: .04 },
    { to: P3, dur: .1, dmg: STAR.dmg[2], gap: .04 },
    { to: P4, dur: .1, dmg: STAR.dmg[3], gap: .2 },
    { to: S5, dur: .07, dmg: 0, gap: .12 },                         // 移到最後一刀的起點（不打）
    { to: P5, dur: .14, dmg: STAR.dmg[4] }
  ];
}
function yanBurst() {
  const p = player, t = burstTarget();
  p.mp = 0; p.atk = null; p.path = null; p.dashT = 0;
  hitstop = .3; shake = 12; SFX.burst2();
  cutText.innerHTML = '<small>奧 義</small>燕舞・五芒'; cutText.classList.remove('pink', 'green', 'orange', 'red', 'gold'); cutText.classList.add('violet');
  cutText.style.transition = 'none'; cutText.style.opacity = 1; cutText.style.transform = 'translateX(-50%) scale(1.15)';
  setTimeout(() => { cutText.style.transition = 'opacity .5s, transform .5s'; cutText.style.opacity = 0; cutText.style.transform = 'translateX(-50%) scale(1)'; cutText.classList.remove('violet'); }, 650);
  flashEl.style.background = '#8b5cf6'; flashEl.style.transition = 'none'; flashEl.style.opacity = .5;
  setTimeout(() => { flashEl.style.transition = 'opacity .5s'; flashEl.style.opacity = 0; setTimeout(() => { flashEl.style.background = '#fff'; flashEl.style.transition = ''; }, 520); }, 60);
  if (!t) return;
  // 先瞬間移到 Boss 左下（五芒的起點）
  const cx = t.x + t.w / 2, R = Math.max(150, t.w / 2 + 90), s0 = clampPt([cx - R, Math.min(GROUND, t.y + t.h) - 24]);
  for (let i = 0; i < 5; i++) p.ghosts.push({ J: p.J, life: .2 });
  p.x = clamp(s0[0] - p.w / 2, 8, VW - 8 - p.w); p.y = clamp(s0[1] - p.h / 2, 0, GROUND - p.h);
  startPath(starSegs(t), 'star', 1);
  pFlare(p.x + p.w / 2, p.y + p.h / 2, 200, MAIN, .35);
}

// ---- 畫：斬痕 ----
function drawYanWorld() {
  const p = player; if (!p || !p.slashes) return;
  for (const L of p.slashes) {
    const k = clamp(L.life / L.max, 0, 1), fl = L.flash > 0 ? 1 : 0;
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [w, col] of [[L.w * 2.2 + fl * 6, `rgba(${MAIN},${.35 * k + fl * .4})`], [L.w, `rgba(${SILVER},${k})`], [L.w * .35, `rgba(255,255,255,${k})`]]) {
      g.strokeStyle = col; g.lineWidth = w; g.beginPath(); L.pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
    }
  }
  for (const S of p.shades) {                                     // 殘影：紫色剪影，快消失時閃一閃
    let sil = SILS.get(S.id); if (!sil) { sil = silSnap(S.J, MAIN); if (sil) SILS.set(S.id, sil); }
    if (sil) silDraw(sil, (.32 + .12 * Math.sin(timer * 14)) * Math.min(1, S.life / .4));
  }
  const C = p.clone;                                              // 影分身：玄燕的紫色剪影沿著斬擊路線衝，後面拖幾個淡的
  if (C && C.pos) {
    let sil = SILS.get(C.id); if (!sil) { sil = silSnap(C.J, MAIN); if (sil) SILS.set(C.id, sil); }
    if (sil) C.trail.forEach((q, k) => { g.save(); g.translate(q[0] - C.ox, q[1] - C.oy); silDraw(sil, k === C.trail.length - 1 ? .85 : .12 + k * .08); g.restore(); });
  }
  for (const [id, sil] of SILS) if (!p.shades.some(S => S.id === id) && !(C && C.id === id)) { silRelease(sil); SILS.delete(id); }
  if (p.pend > 0 && p.J) {                                        // 完美閃避存的反擊：頭上一排金色小刀（幾次就幾把）
    const [nx, ny] = p.J.head, n = p.pend;
    for (let i = 0; i < n; i++) { const x = nx + (i - (n - 1) / 2) * 9, y = ny - 22;
      g.fillStyle = 'rgba(255,214,107,.95)'; g.beginPath(); g.moveTo(x, y - 7); g.lineTo(x + 2.5, y); g.lineTo(x, y + 7); g.lineTo(x - 2.5, y); g.fill(); }
  }
  if (p.stk > 0 && p.J) {                                         // 燕返層數：身邊繞著幾道小刀光（殺意中變金色）
    const [hx, hy] = p.J.hip, n = p.stk;
    for (let i = 0; i < n; i++) { const a = timer * 4 + i * TAU / n, x = hx + Math.cos(a) * 24, y = hy - 22 + Math.sin(a) * 9;
      g.fillStyle = p.killT > 0 ? 'rgba(255,214,107,.95)' : `rgba(${LIGHT},.9)`; g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x + 2, y); g.lineTo(x, y + 6); g.lineTo(x - 2, y); g.fill(); }
  }
}

function onPerfectDodge(label = '反擊') {                         // 完美閃避（或擦刃）：存 1 次反擊（沒有時間限制，按攻擊時用掉）
  const p = player; p.pend = Math.min(PEND.max, p.pend + 1);
  pRing(p.x + p.w / 2, p.y + p.h / 2, '255,214,107');
  texts.push({ x: p.x + p.w / 2, y: p.y - 34, t: .6, m: .6, s: `${label} ×${p.pend}`, col: '255,214,107' });
}
function onGraze() {                                              // 擦刃：兩次才算一次反擊（血線很多，一次就算的話太強）
  const p = player; p.graze = (p.graze || 0) + 1;
  if (p.graze >= 2) { p.graze = 0; onPerfectDodge('擦刃'); } else texts.push({ x: p.x + p.w / 2, y: p.y - 34, t: .4, m: .4, s: '擦刃 ½', col: '255,214,107' });
}
function updateYan(dt) {
  const p = player;
  if (p.char !== 'yan') return;
  if (p.charges < 1) { p.chargeT += dt; if (p.chargeT >= KILL.cd) { p.charges = 1; p.chargeT = 0; SFX.ready(); } } else p.chargeT = 0;
  p.killT = Math.max(0, p.killT - dt);
  updateClone(dt);
  for (const L of p.slashes) { L.life -= dt; if (L.flash > 0) L.flash -= dt; }
  p.slashes = p.slashes.filter(L => L.life > 0);
  // 閃避一開始：有層數的話，這次閃避結束就自動放燕返三斬
  if (p.dashT > 0 && !p.wasDash && !p.path) { p.armed = p.stk > 0; if (p.stk > 0) parts.push({ cfx: 'cring', x: p.x + p.w / 2, y: p.y + p.h / 2, life: .3, max: .3, delay: 0, c: MAIN, rot: rand(0, TAU) }); }
  const dashEnded = p.wasDash && p.dashT <= 0;
  p.wasDash = p.dashT > 0 && !p.path;
  // 殘影：閃避一開始在起點留一個；時間到就消失
  if (p.dashT > 0 && !p.shadeDash && !p.path && p.J) {
    p.shades.push({ id: ++shadeId, J: p.J, life: SHADE.life });
    while (p.shades.length > SHADE.max) p.shades.shift();
  }
  p.shadeDash = p.dashT > 0 && !p.path;
  for (const S of p.shades) S.life -= dt;
  p.shades = p.shades.filter(S => S.life > 0);
  // 燕返時殘影一起衝過去：時間到才斬
  for (const H of p.shadeHits) {
    H.delay -= dt; if (H.delay > 0 || H.done) continue;
    H.done = true; const t = nearTarget(); if (!t) continue;
    const tx = t.x + t.w / 2, ty = t.y + t.h / 2, L = Math.hypot(tx - H.x, ty - H.y) || 1, ex = tx + (tx - H.x) / L * 90, ey = ty + (ty - H.y) / L * 90;
    const hb = { x: tx - 10, y: ty - 10, w: 20, h: 20 };
    hitTarget(t, Math.round(SHADE.dmg * H.mul * 10) / 10, hb, false); hitFX(hb, false, t);
    p.slashes.push({ pts: [[H.x, H.y], [tx, ty], [ex, ey]], life: .4, max: .4, w: 3 });
    noiseBurst(.05, .1, 3000); tone(700, .05, 'sawtooth', .04, 2);
  }
  p.shadeHits = p.shadeHits.filter(H => !H.done);
  // 自動反擊：完美閃避存的馬上放（閃避中也會直接接上）；層數換的等這次閃避結束才放
  const go = p.pend > 0 || (p.armed && p.stk > 0 && (dashEnded || p.dashT <= 0));
  if (go && !p.path && !p.clone && state === 'play' && !(typeof cut !== 'undefined' && cut)) {
    const t = nearTarget();                                       // 整個畫面都夠得到
    if (t && !(t === boss && BD.immune && BD.immune(t))) startTriple(t);
  }
}

CHARACTERS.yan = {
  name: '玄燕',
  fx: 'shadow',                                                  // 特效風格（js/charfx.js）：影
  tag: '紫・刺客（難）',
  desc: '沒有普攻：完美閃避／擦刃就自動反擊，殘影一起斬',
  main: MAIN, deep: DEEP,
  scarf: '#6d28d9', blade: `rgb(${SILVER})`,
  // 外觀（js/body.js）：黑紫色長外套（燕尾）、深色短髮、蒙面
  look: { hair: '#17131f', hairStyle: 'short', tie: '#a78bfa', coat: '#1f1b2e', coat2: '#7c3aed', trim: '#c4b5fd', pants: '#100e18', boots: '#191522', belt: '#4c1d95', eye: '#a78bfa', tails: 17, mask: '#2a2440' },
  maxHp: 1000, speed: 1.25, swLen: 28,
  atks: YATKS, atkSfx, drawWeapon: drawDaggers, weaponGlow,
  burstColor: LIGHT, burstIn: [MAIN, DEEP],
  skill: {
    cap: 1, cd: KILL.cd, range: 0, ahead: 0,
    icon: '<path d="M5 19L19 5"/><path d="M5 5l14 14"/><circle cx="12" cy="12" r="3"/>',
    instant: true,                                               // 不用瞄準：一按就放
    busy: () => !!player.path,
    cast: killCast
  },
  init(p) { p.path = null; p.slashes = []; p.armed = false; p.pend = 0; p.stk = 0; p.killT = 0; p.wasDash = false; p.shades = []; p.shadeHits = []; p.shadeDash = false; p.clone = null; },
  onPerfectDodge: () => onPerfectDodge(), onGraze, noDodgeSlow: true,
  noAtk: true, atkDash: true,                                    // 沒有普攻：攻擊鍵＝閃避（閃避就會自動反擊）
  atkIcon: '<path d="M4 8h9M2 12h12M4 16h9M15 6l6 6-6 6"/>',                             // 完美閃避：不讓時間變慢（反擊要馬上接）
  update: updateYan,
  override(dt) {                                                 // 斬擊路線中由角色自己控制位置（可以穿過 Boss 的身體）
    const p = player;
    p.phasing = !!p.path;
    if (p.path) { updatePath(dt); return true; }
    return false;
  },
  drawWorld: drawYanWorld,
  burst: yanBurst
};
})();
