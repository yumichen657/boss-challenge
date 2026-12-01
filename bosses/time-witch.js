// =====================================================================
// Boss：時之魔女・刻（第 4 關，非常難）
// 會操控時間的魔女：比起反應快，更考「提前想好」—— 預判、路線規劃、記住彈幕會怎麼回來
//
// 招式（前搖都靠動作判斷，沒有文字、沒有輔助線）：
//   時之針：舉杖、背後的時鐘光環變大 → 兩根巨大的時鐘指針先半透明浮現，接著以牠為中心旋轉橫掃
//   倒轉彈幕：杖往前指、彈幕聚在杖尖 → 射出一排時光彈，飛一段後停住閃一下，再沿原路倒飛回來
//   秒針突刺：你背後先出現一個金色的「未來的牠」→ 0.45 秒後牠真的出現在那裡刺過來（刺完會停一下：輸出時機）
//   時間泥沼：地上出現藍色的圈，圈裡的移動速度減半（放完馬上接下一招）
//   過去的你：一個黑影沿著你 2.5 秒前走過的路線移動，碰到就受傷（不能一直走同一條路、也不能站著不動）
//   時停：滴答聲越來越快、畫面慢慢變灰 → 整個世界停住，你不能動，只有牠在動；牠在你周圍擺一圈飛刀（留一個缺口）
//         → 時間恢復的瞬間飛刀一起射過來：時停中先看好缺口，恢復時往缺口跑或衝刺（衝刺有無敵幀）
//
// 三個階段（血量 140）：
//   時之護盾：平常打不到（無效），只有出完招喘氣（後搖、時之針轉動中、刺完）護盾碎掉才打得到
//   第一階段：五招輪流，8 秒後第一次時停，之後每 14 秒
//   剩 66%「逆時」：過去的你一直跟著你；時停變每 10 秒；泥沼／過去的你放完會直接接下一招
//   剩 33%「時間崩壞」：背景的大時鐘碎掉；多一個 4 秒前的你；時停每 7 秒、飛刀變兩圈；突刺變三次（逆時就變兩次）；幾乎不休息
//
// 所有狀態都存在 boss 物件和 hazards 裡（錄影工具才能存檔／讀檔）
// =====================================================================
(() => {
const GOLD = '255,210,120', AZURE = '130,200,255', WHITE = '255,255,255', VIOLET = '170,140,255';
const HP = 140;
const FLOAT_Y = GROUND - 100;                             // 平常浮在離地 40 的高度（跳起來砍得到）
const STOP_EVERY = [14, 10, 7], STOP_TIME = [1.6, 1.8, 2.0];   // 各階段幾秒一次時停、時停多久
const HIST = 600;                                         // 記錄主角 5 秒內的位置（過去的你用）
const stage = () => boss.stage || 1;
const sp = () => [1, .85, .72][stage() - 1];              // 階段越後面，前搖、後搖越短
// 時之護盾：平常身邊有一層時間屏障（打下去「無效」），只有出完招喘口氣的時候才打得到
const OPEN = ['recover', 'th_go', 'th_rec', 'channel', 'dead'];
const immune = b => !OPEN.includes(b.st);

function create() {
  return { x: VW - 300, y: FLOAT_Y - 60, w: 64, h: 120, face: -1, hp: HP, maxHp: HP, phase: 1, stage: 1,
    st: 'intro', t: 2, tMax: 2, flash: 0, alpha: 0, last: '', ph: 0,
    staffA: -.6, halo: 1, glow: 0, clockA: 0,            // 杖的角度（0＝朝前）、光環轉速、發光程度、光環指針角度
    stopT: 8, stop: null, shield: 1, hist: [], echoes: 0, crack: 0, after: null, combo: 0 };
}
const cx = () => boss.x + boss.w / 2, cy = () => boss.y + boss.h / 2;
const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2;
function faceP() { boss.face = pcx() > cx() ? 1 : -1; }
function setCenter(x, y) { boss.x = x - boss.w / 2; boss.y = y - boss.h / 2; }
const fx = o => hazards.push(Object.assign({ fx: true, life: o.max }, o));
function tick(f = 1) { tone(2200 * f, .03, 'square', .035); }
function chime(f = 1) { tone(880 * f, .6, 'sine', .07, .999); tone(1320 * f, .5, 'sine', .04, .999); }

// ---- 瞬移：淡出 → 換位置 → 淡入，再接 after 指定的狀態 ----
function pickSpot() {
  let x, tries = 0;
  do x = rand(200, VW - 200); while (Math.abs(x - pcx()) < 220 && ++tries < 20);
  const y = Math.random() < .25 && PLATS.length ? (PLATS.find(pl => x > pl.x && x < pl.x + pl.w)?.y ?? GROUND) - 70 : FLOAT_Y;
  return [x, Math.min(y, FLOAT_Y)];
}
function blinkTo(x, y, after, t = .2) {
  const b = boss; b.bx = x; b.by = y; b.after = after;
  fx({ type: 'blinkfx', x: cx(), y: cy(), max: .35 }); SFX.blink();
  setBoss('blink_out', t);
}

// 出招表：一般招式＋「不會停下來」的招式（泥沼、過去的你：放完直接接下一招）
function pickAttack() {
  const S = stage();
  let list = ['hands', 'rewind', 'thrust', 'zone', 'echo', 'rewind', 'thrust'];
  if (S >= 2) list = list.filter(a => a !== 'echo');        // 第二階段開始，過去的你一直都在
  list = list.filter(a => a !== boss.last);
  const a = list[Math.floor(rand(0, list.length))]; boss.last = a; return a;
}
const WIND = { hands: .75, rewind: .6, thrust: .45, zone: .38, echo: .5 };
function startMove(a) {
  const b = boss; b.move = a;
  if (a === 'thrust') { startThrust(); return; }
  setBoss('windup', WIND[a] * sp());
}
function nextMove(rest) {                                   // 出完一招：休息一下（階段越後面越短），再挑下一招
  const b = boss;
  if (b.stopT <= 0) { b.stopT = STOP_EVERY[stage() - 1]; setBoss('ts_wind', 1.1); return; }   // 時停時間到了
  setBoss('idle', rest ?? rand(...[[.6, .9], [.4, .65], [.25, .4]][stage() - 1]));
}

// ---------------------------------------------------------------------
// 更新
// ---------------------------------------------------------------------
function update(dt) {
  const b = boss, p = player;
  b.flash -= dt; b.ph += dt; b.clockA += dt * b.halo * (b.stop ? 0 : 1);
  const stopped = b.stop && b.stop.t > 0;
  if (!stopped && b.st !== 'dead') {                        // 記錄主角走過的路（時停中主角沒動，不用記）
    b.hist.push({ x: p.x, y: p.y, w: p.w, h: p.h, J: p.J });
    if (b.hist.length > HIST) b.hist.shift();
    if (!['intro', 'ts_wind', 'ts_stop', 'chime', 'shatter'].includes(b.st)) b.stopT -= dt;
  }
  b.t -= dt;
  let staff = -.6, halo = 1, glow = 0, bob = Math.sin(b.ph * 2) * 5;

  switch (b.st) {
    case 'intro':                                          // 從時鐘裡浮現
      setCenter(VW - 300, FLOAT_Y); faceP(); b.alpha = clamp(1 - b.t / b.tMax, 0, 1); halo = 4; glow = 1;
      if (b.t <= 0) { b.alpha = 1; chime(); for (let i = 0; i < 3; i++) ring(cx(), cy() - 30, GOLD, i * .12); setBoss('idle', .8); }
      break;
    case 'idle':
      { faceP(); const ty = (b.by ?? FLOAT_Y) + bob; setCenter(cx(), cy() + (ty - cy()) * Math.min(1, dt * 3)); }   // 在原地上下飄
      if (b.t <= 0) {
        const [x, y] = pickSpot();
        blinkTo(x, y, 'move');                              // 每一招之前先瞬移到別的地方
      }
      break;
    case 'blink_out':
      b.alpha = clamp(b.t / b.tMax, 0, 1);
      if (b.t <= 0) { setCenter(b.bx, b.by); faceP(); fx({ type: 'blinkfx', x: cx(), y: cy(), max: .35 }); setBoss('blink_in', .18); }
      break;
    case 'blink_in':
      b.alpha = clamp(1 - b.t / b.tMax, 0, 1); faceP();
      if (b.t <= 0) { b.alpha = 1; if (b.after === 'move') startMove(pickAttack()); else if (b.after) setBoss(b.after, b.afterT || .5); }
      break;

    // ---- 前搖 ----
    case 'windup': {
      const k = clamp(1 - b.t / b.tMax, 0, 1); faceP();
      if (b.move === 'hands') { staff = -2.6; halo = 1 + 5 * k; glow = k; if (!b.handsUp) { b.handsUp = true; castHands(); } }
      else if (b.move === 'rewind') { staff = 0; glow = k; if (Math.random() < dt * 40) { const [tx, ty] = staffTip(); spark(tx + rand(-30, 30), ty + rand(-30, 30), 1, AZURE, 150, PI); } }
      else if (b.move === 'zone') { staff = 1.2; glow = k; }
      else if (b.move === 'echo') { staff = -1.5; halo = -4; glow = k; if (Math.random() < dt * 8) tick(.8); }
      if (b.t <= 0) {
        b.handsUp = false;
        if (b.move === 'hands') setBoss('channel', 2.7);
        else if (b.move === 'rewind') { fireRewind(); setBoss('recover', .9 * sp()); }
        else if (b.move === 'zone') { castZone(); stage() >= 2 ? startMove(pickNonPassive()) : setBoss('recover', .5 * sp()); }
        else if (b.move === 'echo') { spawnEcho(2.5, 5); stage() >= 2 ? startMove(pickNonPassive()) : setBoss('recover', .5 * sp()); }
      }
      break;
    }
    case 'channel':                                        // 時之針轉動中：牠站著不動（可以冒險靠近打）
      staff = -2.6; halo = 6; glow = 1; faceP();
      if (b.t <= 0) setBoss('recover', .6 * sp());
      break;
    case 'recover':
      faceP(); staff = .3; halo = .5;
      if (b.t <= 0) nextMove();
      break;

    // ---- 秒針突刺 ----
    case 'th_mark':                                        // 未來的牠先出現在你背後
      b.alpha = clamp(b.t / b.tMax, 0, 1) * .6;
      if (Math.random() < dt * 14) tick(1.2);
      if (b.t <= 0) {
        setCenter(b.tx, b.ty); b.face = b.tdir; b.alpha = 1; flare(cx(), cy(), 120, GOLD, .18);
        SFX.slash(); setBoss('th_go', .14);
      }
      break;
    case 'th_go': {                                        // 刺
      staff = 0; glow = 1;
      const hb = { x: b.face > 0 ? cx() : cx() - 160, y: cy() - 24, w: 160, h: 48 };
      if (overlap(p, hb)) hurtPlayer(1, cx());
      if (b.t <= 0) {
        if (b.thLeft > 0) { b.thLeft--; startThrust(true); }   // 時間崩壞：再刺一次
        else setBoss('th_rec', .75 * sp());
      }
      break;
    }
    case 'th_rec': staff = .5; if (b.t <= 0) nextMove(); break;   // 刺完停一下（輸出時機）

    // ---- 時停 ----
    case 'ts_wind': {                                      // 前兆：滴答聲越來越快、畫面慢慢變灰
      const k = clamp(1 - b.t / b.tMax, 0, 1); faceP(); staff = -2.9; halo = 8 * k; glow = k;
      b.tickT = (b.tickT ?? 0) - dt; if (b.tickT <= 0) { tick(1 + k); b.tickT = .22 - .17 * k; }
      if (b.t <= 0) {
        b.stop = { t: STOP_TIME[stage() - 1], placed: 0, gap: Math.floor(rand(0, 8)), ox: pcx(), oy: pcy(), next: .15 };
        tone(120, 1.2, 'sawtooth', .12, .3); noiseBurst(.5, .2, 300); shake = 10;
        fx({ type: 'ripple', x: cx(), y: cy(), max: .45 });
        setBoss('ts_stop', b.stop.t);
      }
      break;
    }
    case 'ts_stop': {                                      // 時停中：只有牠在動，擺飛刀
      const s = b.stop; if (!s) { setBoss('recover', .5); break; } s.t -= dt; staff = .3; halo = 0; glow = 1;
      const n = [8, 10, 12][stage() - 1];
      s.next -= dt;
      if (s.next <= 0 && s.placed < n) { placeKnife(s, s.placed, n); s.placed++; s.next = (s.t - .25) / Math.max(1, n - s.placed + 1); }
      if (s.t <= 0) { releaseKnives(); b.stop = null; setBoss('recover', .9 * sp()); }
      break;
    }

    // ---- 階段轉換 ----
    case 'chime':                                          // 逆時：鐘聲響十二下
      staff = -2.9; halo = -8; glow = 1; setCenter(cx(), cy() + (FLOAT_Y - 40 - cy()) * Math.min(1, dt * 3));
      b.bell = (b.bell ?? 0) - dt; if (b.bell <= 0 && b.bells < 12) { chime(.8 + b.bells * .02); ring(cx(), cy() - 30, GOLD); b.bells++; b.bell = .11; }
      if (b.t <= 0) { spawnEcho(2.5, Infinity); b.stopT = 4; nextMove(.3); }
      break;
    case 'shatter':                                        // 時間崩壞：背景的大時鐘碎掉
      staff = -2.9; halo = 12; glow = 1; b.crack = Math.min(1, b.crack + dt * 1.2);
      if (Math.random() < dt * 30) glint(rand(300, VW - 300), rand(80, 500), GOLD, rand(-80, 80), rand(0, 120), .6);
      if (b.t <= 0) { spawnEcho(4, Infinity); b.stopT = 2.5; nextMove(.2); }
      break;
    case 'dead':
      b.alpha = Math.max(0, b.t / 3); staff = 1.4; halo = -1;
      if (Math.random() < dt * 30) glint(cx() + rand(-50, 50), cy() + rand(-60, 60), GOLD, 0, -50, .6);
      break;
  }
  // 護盾：打開的瞬間碎成金色碎片（＝現在可以打）；關上時慢慢長回來
  const sh = immune(b) ? 1 : 0;
  if (sh < b.shield && b.shield > .9 && b.st !== 'dead') { for (let i = 0; i < 14; i++) { const q = rand(0, TAU); glint(cx() + Math.cos(q) * 70, cy() - 20 + Math.sin(q) * 70, GOLD, Math.cos(q) * 160, Math.sin(q) * 160, .45); } tone(1700, .12, 'triangle', .05, .5); }
  b.shield = sh ? Math.min(1, b.shield + dt * 3) : 0;
  // 姿勢平滑過渡
  const s = 1 - Math.exp(-dt * 12);
  b.staffA += (staff - b.staffA) * s; b.halo += (halo - b.halo) * s; b.glow += (glow - b.glow) * s;
}
function pickNonPassive() { const l = ['hands', 'rewind', 'thrust'].filter(a => a !== boss.last); const a = l[Math.floor(rand(0, l.length))]; boss.last = a; return a; }

// ---------------------------------------------------------------------
// 各招式
// ---------------------------------------------------------------------
function staffTip() { const b = boss, a = b.staffA; return [cx() + b.face * Math.cos(a) * 60, cy() - 10 + Math.sin(a) * 60]; }
function castHands() {                                      // 時之針：長針（快）＋短針（慢、反方向），從牠身上轉出去
  const b = boss, ax = cx(), ay = cy() - 10, toP = Math.atan2(pcy() - ay, pcx() - ax), dir = Math.random() < .5 ? 1 : -1;
  const n = stage() >= 3 ? 3 : 2;
  hazards.push({ type: 'hand', cx: ax, cy: ay, len: 600, wd: 14, ang: toP - dir * 1.9, w: dir * 2.2, warn: .75 * sp(), act: 2.6, life: 4 });
  hazards.push({ type: 'hand', cx: ax, cy: ay, len: 340, wd: 20, ang: toP + PI, w: -dir * 1.2, warn: .75 * sp(), act: 2.6, life: 4 });
  if (n === 3) hazards.push({ type: 'hand', cx: ax, cy: ay, len: 480, wd: 10, ang: toP + PI / 2, w: dir * 3.1, warn: .75 * sp(), act: 2.6, life: 4 });
  chime(.7);
}
function fireRewind() {                                     // 倒轉彈幕：扇形（後面的階段變一整圈），飛出去 → 停住 → 沿原路倒飛回來
  const b = boss, [tx, ty] = staffTip(), S = stage();
  const full = S >= 2, n = full ? 18 : 11, base = Math.atan2(pcy() - ty, pcx() - tx);
  for (let i = 0; i < n; i++) {
    const a = full ? base + i / n * TAU : base + (i - (n - 1) / 2) * .13, sp2 = 430;
    hazards.push({ type: 'orb', x: tx, y: ty, vx: Math.cos(a) * sp2, vy: Math.sin(a) * sp2, ph: 'out', t: 1.0, life: 4 });
  }
  flare(tx, ty, 140, AZURE, .2); tone(600, .25, 'triangle', .08, 1.6);
}
function startThrust(again) {                               // 秒針突刺：未來的牠先出現在你背後
  const b = boss, behind = -player.face, x = clamp(pcx() + behind * 95, 60, VW - 60), y = clamp(pcy() - 10, 120, FLOAT_Y);
  b.tx = x; b.ty = y; b.tdir = -behind;
  if (!again) b.thLeft = stage() - 1;                        // 逆時：連刺兩次；時間崩壞：連刺三次
  fx({ type: 'future', x, y, face: -behind, max: .45 * sp() + .05 });
  SFX.blink(); setBoss('th_mark', .45 * sp());
}
function castZone() {                                       // 時間泥沼：主角腳下＋另一個隨機位置
  const xs = [pcx(), rand(150, VW - 150)];
  for (const x of xs.slice(0, stage() >= 2 ? 2 : 1)) hazards.push({ type: 'zone', x, r: 130, t: 5, life: 5 });
  tone(300, .5, 'sine', .08, .5);
}
function spawnEcho(delay, dur) {                            // 過去的你：沿著主角 delay 秒前的路線移動
  hazards.push({ type: 'echo', delay, t: dur, age: 0, life: dur });
  tone(500, .4, 'sawtooth', .05, .4); tone(250, .5, 'sine', .06, .5);
}
function echoAt(h) { const H = boss.hist, i = H.length - 1 - Math.round(h.delay * 120); return i >= 0 ? H[i] : null; }
function placeKnife(s, i, n) {                              // 時停中：在主角周圍擺一圈飛刀，留一個缺口（第三階段：外面再一圈）
  const ring2 = stage() >= 3 && i % 2 === 1, slots = ring2 ? n / 2 : (stage() >= 3 ? n / 2 : n), k = ring2 ? (i - 1) / 2 : (stage() >= 3 ? i / 2 : i);
  const gapSlot = Math.round(s.gap / 8 * slots) % slots;
  if (!ring2 && k === gapSlot) return;                       // 缺口
  const a = (k + (ring2 ? .5 : 0)) / slots * TAU - PI / 2, r = ring2 ? 380 : 250;
  const x = s.ox + Math.cos(a) * r, y = clamp(s.oy + Math.sin(a) * r, -40, GROUND - 10);
  hazards.push({ type: 'knife', x, y, ang: Math.atan2(s.oy - y, s.ox - x), vx: 0, vy: 0, wait: ring2 ? .28 : 0, life: 3, placed: true });
  tone(1800 + i * 60, .06, 'triangle', .05);
}
function releaseKnives() {                                  // 時間恢復：飛刀射向主角現在的位置
  for (const h of hazards) if (h.type === 'knife' && h.placed) { const a = Math.atan2(pcy() - h.y, pcx() - h.x); h.ang = a; h.spd = 700; h.placed = false; }
  fx({ type: 'ripple', x: cx(), y: cy(), max: .35 });
  tone(200, .4, 'sawtooth', .1, 2.5); SFX.slash();
}

// ---------------------------------------------------------------------
// 攻擊物
// ---------------------------------------------------------------------
function segDist(px, py, x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1, t = clamp(((px - x0) * dx + (py - y0) * dy) / L2, 0, 1);
  return Math.hypot(px - (x0 + dx * t), py - (y0 + dy * t));
}
function hzBox(h) {
  if (h.type === 'orb') return { x: h.x - 12, y: h.y - 12, w: 24, h: 24 };
  if (h.type === 'knife') return { x: h.x - 10, y: h.y - 10, w: 20, h: 20 };
  return null;
}
function updateHazards(dt) {
  const p = player, b = boss, stopped = b.stop && b.stop.t > 0;
  for (const h of hazards) {
    if (h.fx) { h.life -= dt; if (h.life <= 0) h.dead = true; continue; }
    if (stopped && h.type !== 'knife') continue;          // 時停：除了飛刀，全部停住
    if (h.type === 'hand') {
      if (h.warn > 0) { h.warn -= dt; continue; }
      h.act -= dt; h.ang += h.w * dt; if (h.act <= 0) { h.dead = true; continue; }
      const x1 = h.cx + Math.cos(h.ang) * h.len, y1 = h.cy + Math.sin(h.ang) * h.len;
      for (const [qx, qy] of [[pcx(), p.y + 8], [pcx(), pcy()], [pcx(), p.y + p.h - 8]]) if (segDist(qx, qy, h.cx, h.cy, x1, y1) < h.wd / 2 + 12) { hurtPlayer(1, h.cx); break; }
    } else if (h.type === 'orb') {
      h.t -= dt;
      if (h.ph === 'out') { h.x += h.vx * dt; h.y += h.vy * dt; if (h.t <= 0) { h.ph = 'hold'; h.t = .35; tick(1.4); } }
      else if (h.ph === 'hold') { if (h.t <= 0) { h.ph = 'back'; h.t = 1.0; } }
      else { h.x -= h.vx * dt; h.y -= h.vy * dt; if (h.t <= 0) h.dead = true; }   // 倒轉：沿原路飛回去
      if (overlap(p, hzBox(h))) { hurtPlayer(1, h.x); h.dead = true; }
    } else if (h.type === 'knife') {
      if (h.placed) continue;
      if (h.wait > 0) { h.wait -= dt; if (h.wait <= 0) { h.ang = Math.atan2(pcy() - h.y, pcx() - h.x); } continue; }
      h.x += Math.cos(h.ang) * h.spd * dt; h.y += Math.sin(h.ang) * h.spd * dt; h.life -= dt;
      if (h.life <= 0 || h.x < -80 || h.x > VW + 80 || h.y > GROUND + 10 || h.y < -120) h.dead = true;
      if (overlap(p, hzBox(h))) { hurtPlayer(1, h.x); h.dead = true; }
    } else if (h.type === 'zone') {
      h.t -= dt; if (h.t <= 0) { h.dead = true; continue; }
      const dx = pcx() - h.x, dy = (p.y + p.h) - GROUND;
      if (Math.abs(dx) < h.r && dy > -h.r) { p.x -= p.vx * dt * .5; if (p.vy < 0) p.y -= p.vy * dt * .35; }   // 圈裡：移動只有一半（往上跳也變慢）
    } else if (h.type === 'echo') {
      h.t -= dt; h.age += dt; if (h.t <= 0) { h.dead = true; continue; }
      const e = echoAt(h);
      if (e && h.age > .6) { const box = { x: e.x + 6, y: e.y + 6, w: e.w - 12, h: e.h - 10 }; if (overlap(p, box)) hurtPlayer(1, e.x + e.w / 2); }
    }
  }
  hazards = hazards.filter(h => !h.dead);
}
function slashHazards(hb) {                                // 時光彈、飛刀可以用劍打掉
  for (const h of hazards) if ((h.type === 'orb' || (h.type === 'knife' && !h.placed)) && !h.dead && overlap(hzBox(h), hb)) { h.dead = true; spark(h.x, h.y, 8, h.type === 'orb' ? AZURE : GOLD, 450, PI); tone(1500, .05, 'square', .04); }
}
function onDamage(b) {
  if (b.stage === 1 && b.hp <= HP * 2 / 3) {               // 逆時
    b.stage = 2; b.phase = 2; b.bells = 0; b.bell = 0;
    hazards = hazards.filter(h => h.fx || h.type === 'echo'); b.stop = null;
    setBoss('chime', 1.6); SFX.roar();
  } else if (b.stage === 2 && b.hp <= HP / 3) {             // 時間崩壞
    b.stage = 3;
    hazards = hazards.filter(h => h.fx || h.type === 'echo'); b.stop = null;
    setBoss('shatter', 1.6); SFX.roar(); noiseBurst(1, .3, 1500); shake = 16;
  }
}
const freezePlayer = () => !!(boss && boss.stop && boss.stop.t > 0);

// ---------------------------------------------------------------------
// 畫：魔女
// ---------------------------------------------------------------------
function drawClock(x, y, r, a, alpha, glow, ticks = 12) {   // 時鐘：外圈、刻度、兩根指針
  g.save(); g.globalAlpha = alpha;
  if (glow > 0) { const gr = g.createRadialGradient(x, y, r * .3, x, y, r * 1.6); gr.addColorStop(0, `rgba(${GOLD},${.25 * glow})`); gr.addColorStop(1, `rgba(${GOLD},0)`); g.fillStyle = gr; g.fillRect(x - r * 1.6, y - r * 1.6, r * 3.2, r * 3.2); }
  g.strokeStyle = `rgba(${GOLD},.9)`; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
  g.lineWidth = 1.2; g.beginPath(); g.arc(x, y, r * .82, 0, TAU); g.stroke();
  for (let i = 0; i < ticks; i++) { const q = i / ticks * TAU, L = i % 3 ? .08 : .16; g.lineWidth = i % 3 ? 1.5 : 3; g.beginPath(); g.moveTo(x + Math.cos(q) * r * (1 - L), y + Math.sin(q) * r * (1 - L)); g.lineTo(x + Math.cos(q) * r * .98, y + Math.sin(q) * r * .98); g.stroke(); }
  g.lineCap = 'round'; g.strokeStyle = `rgba(${WHITE},.9)`; g.lineWidth = 3;
  g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r * .75, y + Math.sin(a) * r * .75); g.stroke();
  g.lineWidth = 4.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a / 12) * r * .48, y + Math.sin(a / 12) * r * .48); g.stroke();
  g.restore();
}
function drawWitch(x, y, face, W, white, alpha) {
  g.save(); g.translate(x, y); g.globalAlpha = alpha;
  const sway = Math.sin(W.ph * 2.3), f = face;
  drawClock(0, -34, 58 + W.glow * 10, W.clockA * 2, .85 * alpha, W.glow);   // 背後的時鐘光環
  g.scale(f, 1);
  // 長長的銀髮（往後飄）
  g.fillStyle = white ? '#fff' : '#dfe6f5';
  g.beginPath(); g.moveTo(-4, -60); g.quadraticCurveTo(-26, -30 + sway * 4, -22, 10 + sway * 6); g.quadraticCurveTo(-12, -10, 2, -44); g.closePath(); g.fill();
  // 長袍：上窄下寬、下擺是波浪形，邊緣金色
  const hem = 58;
  const gr = g.createLinearGradient(0, -36, 0, hem); gr.addColorStop(0, white ? '#fff' : '#2a2463'); gr.addColorStop(1, white ? '#fff' : '#141033');
  g.fillStyle = gr; g.beginPath(); g.moveTo(-10, -36); g.lineTo(10, -36);
  g.quadraticCurveTo(22, 10, 30, hem);
  for (let i = 0; i <= 6; i++) { const hx = 30 - i * 10, hy = hem + (i % 2 ? 8 : 0) + Math.sin(W.ph * 3 + i) * 3; g.lineTo(hx, hy); }
  g.quadraticCurveTo(-24, 10, -10, -36); g.closePath(); g.fill();
  if (!white) {
    g.strokeStyle = `rgba(${GOLD},.85)`; g.lineWidth = 2; g.beginPath();
    for (let i = 0; i <= 6; i++) { const hx = 30 - i * 10, hy = hem + (i % 2 ? 8 : 0) + Math.sin(W.ph * 3 + i) * 3; i ? g.lineTo(hx, hy) : g.moveTo(hx, hy); } g.stroke();
    g.beginPath(); g.moveTo(0, -34); g.lineTo(2, hem - 4); g.stroke();                       // 前襟的金線
    for (const yy of [-10, 14, 38]) { g.beginPath(); g.arc(1.5, yy, 2.5, 0, TAU); g.stroke(); } // 小鐘錶扣子
  }
  // 頭：臉、金色的眼睛
  g.fillStyle = white ? '#fff' : '#f4e7dd'; g.beginPath(); g.arc(4, -48, 10, 0, TAU); g.fill();
  if (!white) { g.fillStyle = `rgb(${GOLD})`; g.beginPath(); g.ellipse(9, -49, 2, 1.4, 0, 0, TAU); g.fill(); g.shadowBlur = 0; }
  // 寬帽簷的魔女帽，帽子上有金色的鐘
  g.fillStyle = white ? '#fff' : '#1b1640';
  g.beginPath(); g.ellipse(2, -57, 24, 5, -.12, 0, TAU); g.fill();
  g.beginPath(); g.moveTo(-12, -58); g.quadraticCurveTo(-2, -76, -14 + sway * 2, -96); g.quadraticCurveTo(4, -80, 14, -60); g.closePath(); g.fill();
  if (!white) { g.strokeStyle = `rgb(${GOLD})`; g.lineWidth = 2.4; g.beginPath(); g.moveTo(-11, -61); g.lineTo(13, -63); g.stroke(); drawClock(1, -67, 4.5, W.clockA * 6, 1, 0, 4); }
  // 手和杖（杖是一根巨大的時鐘指針）
  const a = W.staffA, hx = 8, hy = -22, tx = hx + Math.cos(a) * 62, ty = hy + Math.sin(a) * 62, bx = hx - Math.cos(a) * 22, by = hy - Math.sin(a) * 22;
  g.strokeStyle = white ? '#fff' : '#2a2463'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, -32); g.lineTo(hx, hy); g.stroke();   // 袖子
  g.strokeStyle = white ? '#fff' : '#c9a04a'; g.lineWidth = 3; g.beginPath(); g.moveTo(bx, by); g.lineTo(tx, ty); g.stroke();
  g.fillStyle = white ? '#fff' : `rgb(${GOLD})`;                                                  // 杖尖：指針的箭頭
  const nx = -Math.sin(a), ny = Math.cos(a);
  g.beginPath(); g.moveTo(tx + Math.cos(a) * 14, ty + Math.sin(a) * 14); g.lineTo(tx + nx * 6, ty + ny * 6); g.lineTo(tx - nx * 6, ty - ny * 6); g.closePath(); g.fill();
  g.beginPath(); g.arc(bx, by, 4, 0, TAU); g.fill();
  if (W.glow > .2 && !white) { const gl = g.createRadialGradient(tx, ty, 0, tx, ty, 26 * W.glow); gl.addColorStop(0, `rgba(${WHITE},.9)`); gl.addColorStop(1, `rgba(${AZURE},0)`); g.fillStyle = gl; g.beginPath(); g.arc(tx, ty, 26 * W.glow, 0, TAU); g.fill(); }
  g.fillStyle = white ? '#fff' : '#f4e7dd'; g.beginPath(); g.arc(hx, hy, 3, 0, TAU); g.fill();   // 手
  g.restore();
}
function drawShield(b) {                                    // 時之護盾：一層淡淡的金色球殼，上面有慢慢轉的刻度
  const k = b.shield * b.alpha; if (k <= .02) return;
  const x = cx(), y = cy() - 20, r = 78;
  g.save(); g.globalAlpha = k;
  const gr = g.createRadialGradient(x, y, r * .7, x, y, r); gr.addColorStop(0, `rgba(${GOLD},0)`); gr.addColorStop(1, `rgba(${GOLD},.22)`);
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  g.strokeStyle = `rgba(${GOLD},.55)`; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
  for (let i = 0; i < 24; i++) { const q = i / 24 * TAU + timer * .5, L = i % 6 ? 5 : 10; g.beginPath(); g.moveTo(x + Math.cos(q) * r, y + Math.sin(q) * r); g.lineTo(x + Math.cos(q) * (r - L), y + Math.sin(q) * (r - L)); g.stroke(); }
  g.restore();
}
function draw() {
  const b = boss;
  if (b.stage >= 3 && b.st !== 'dead' && Math.random() < .25) {   // 時間崩壞：身影會錯位閃爍
    drawWitch(cx() + rand(-8, 8), cy() + rand(-4, 4), b.face, b, false, b.alpha * .3);
  }
  drawWitch(cx(), cy(), b.face, b, b.flash > 0, b.alpha);
  drawShield(b);
}

// ---------------------------------------------------------------------
// 畫：攻擊物
// ---------------------------------------------------------------------
function drawKnife(x, y, a, alpha) {
  g.save(); g.translate(x, y); g.rotate(a); g.globalAlpha = alpha;
  g.fillStyle = `rgba(${GOLD},.3)`; g.beginPath(); g.moveTo(-34, 0); g.lineTo(-8, -4); g.lineTo(-8, 4); g.closePath(); g.fill();
  g.fillStyle = '#ffe9b0'; g.beginPath(); g.moveTo(16, 0); g.lineTo(0, -5); g.lineTo(-14, 0); g.lineTo(0, 5); g.closePath(); g.fill();
  g.fillStyle = '#b8862e'; g.fillRect(-20, -2, 7, 4); g.beginPath(); g.arc(-21, 0, 3, 0, TAU); g.fill();
  g.restore();
}
function drawHazards(onlyKnives) {
  for (const h of hazards) {
    if (onlyKnives && h.type !== 'knife') continue;
    const k = h.max ? clamp(h.life / h.max, 0, 1) : 1;
    if (h.type === 'hand') {                               // 巨大的時鐘指針
      const x1 = h.cx + Math.cos(h.ang) * h.len, y1 = h.cy + Math.sin(h.ang) * h.len, warn = h.warn > 0;
      const a = warn ? .25 + .25 * Math.sin(timer * 20) : 1;
      g.save(); g.lineCap = 'round';
      if (!warn) { g.strokeStyle = `rgba(${GOLD},.35)`; g.lineWidth = h.wd + 14; g.beginPath(); g.moveTo(h.cx, h.cy); g.lineTo(x1, y1); g.stroke(); }
      g.strokeStyle = warn ? `rgba(${GOLD},${a})` : '#ffe2a0'; g.lineWidth = warn ? 2 : h.wd; g.setLineDash(warn ? [12, 8] : []);
      g.beginPath(); g.moveTo(h.cx, h.cy); g.lineTo(x1, y1); g.stroke(); g.setLineDash([]);
      const nx = -Math.sin(h.ang), ny = Math.cos(h.ang), L = h.wd * 1.6;
      g.fillStyle = warn ? `rgba(${GOLD},${a})` : '#ffe2a0'; g.beginPath(); g.moveTo(x1 + Math.cos(h.ang) * L * 1.4, y1 + Math.sin(h.ang) * L * 1.4); g.lineTo(x1 + nx * L, y1 + ny * L); g.lineTo(x1 - nx * L, y1 - ny * L); g.closePath(); g.fill();
      g.restore();
    } else if (h.type === 'orb') {                          // 時光彈：藍白色的小時鐘；停住時會閃
      const fl = h.ph === 'hold' ? (Math.floor(timer * 16) % 2 ? 1 : .4) : 1, back = h.ph === 'back';
      const gr = g.createRadialGradient(h.x, h.y, 0, h.x, h.y, 20); gr.addColorStop(0, `rgba(255,255,255,${.95 * fl})`); gr.addColorStop(.45, `rgba(${back ? VIOLET : AZURE},${.8 * fl})`); gr.addColorStop(1, `rgba(${AZURE},0)`);
      g.fillStyle = gr; g.beginPath(); g.arc(h.x, h.y, 20, 0, TAU); g.fill();
      g.strokeStyle = `rgba(20,30,60,${.6 * fl})`; g.lineWidth = 1.4; g.beginPath(); g.moveTo(h.x, h.y); g.lineTo(h.x + Math.cos(timer * (back ? -8 : 8)) * 7, h.y + Math.sin(timer * (back ? -8 : 8)) * 7); g.stroke();
    } else if (h.type === 'knife') {
      drawKnife(h.x, h.y, h.ang, h.placed ? .6 + .4 * Math.sin(timer * 20) : 1);
    } else if (h.type === 'zone') {                         // 時間泥沼：地上一個藍色的半圓，裡面的時鐘慢慢轉
      const a = Math.min(1, h.t / .4, (5 - h.t) / .3);
      g.save(); g.globalAlpha = a;
      const gr = g.createRadialGradient(h.x, GROUND, 0, h.x, GROUND, h.r); gr.addColorStop(0, `rgba(${AZURE},.08)`); gr.addColorStop(.85, `rgba(${AZURE},.22)`); gr.addColorStop(1, `rgba(${AZURE},.5)`);
      g.fillStyle = gr; g.beginPath(); g.arc(h.x, GROUND, h.r, PI, TAU); g.closePath(); g.fill();
      g.strokeStyle = `rgba(${AZURE},.7)`; g.lineWidth = 2; g.beginPath(); g.arc(h.x, GROUND, h.r, PI, TAU); g.stroke();
      drawClock(h.x, GROUND - h.r * .45, h.r * .32, timer * .4, .5, 0);
      g.restore();
    } else if (h.type === 'echo') {                         // 過去的你：深紫色的剪影，邊緣閃金光
      const e = echoAt(h); if (!e || !e.J) continue;
      const a = clamp(h.age / .6, 0, 1) * (h.t < .4 ? h.t / .4 : 1);
      const gx = e.x + e.w / 2, gy = e.y + e.h / 2, gl = g.createRadialGradient(gx, gy, 4, gx, gy, 60);   // 外面一圈紫色的光暈
      gl.addColorStop(0, `rgba(${VIOLET},${.35 * a})`); gl.addColorStop(1, `rgba(${VIOLET},0)`); g.fillStyle = gl; g.fillRect(gx - 60, gy - 60, 120, 120);
      silhouette(e.J, h.age > .6 ? '150,110,240' : '110,90,170', .85 * a);                // 剪影（還不會傷人的時候比較暗）
      const e2 = boss.hist[Math.max(0, boss.hist.indexOf(e) - 12)];                         // 後面拖一個淡淡的殘影，看得出往哪裡走
      if (e2 && e2.J) silhouette(e2.J, '150,110,240', .25 * a);
    } else if (h.type === 'future') {                       // 未來的牠：金色半透明的身影
      g.save(); g.globalAlpha = .55 * k; const W = Object.assign({}, boss, { staffA: 0, glow: 1 });
      drawWitch(h.x, h.y, h.face, W, false, .7); g.restore();
      g.fillStyle = `rgba(${GOLD},${.2 * k})`; g.fillRect(h.x - 40, h.y - 70, 80, 140);
    } else if (h.type === 'blinkfx') {                      // 瞬移：一圈收縮的金色刻度
      g.strokeStyle = `rgba(${GOLD},${k})`; g.lineWidth = 2;
      for (let i = 0; i < 12; i++) { const q = i / 12 * TAU, r = 30 + 40 * k; g.beginPath(); g.moveTo(h.x + Math.cos(q) * r, h.y + Math.sin(q) * r); g.lineTo(h.x + Math.cos(q) * (r + 8), h.y + Math.sin(q) * (r + 8)); g.stroke(); }
    }
  }
}

// ---------------------------------------------------------------------
// 場景：時鐘塔（背景的大時鐘、齒輪、浮在空中的金色粉塵）
// ---------------------------------------------------------------------
const CLK = { x: VW / 2, y: 330, r: 270 };
function paintBG(b) {
  let gr = b.createLinearGradient(0, 0, 0, VH); gr.addColorStop(0, '#0a0718'); gr.addColorStop(.6, '#160f33'); gr.addColorStop(1, '#221848');
  b.fillStyle = gr; b.fillRect(0, 0, VW, VH);
  // 角落的齒輪剪影
  const gear = (x, y, r, teeth, c) => { b.fillStyle = c; b.beginPath(); for (let i = 0; i < teeth * 2; i++) { const a = i / (teeth * 2) * TAU, rr = i % 2 ? r : r * .86; b.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } b.closePath(); b.fill(); b.fillStyle = '#0d0a20'; b.beginPath(); b.arc(x, y, r * .35, 0, TAU); b.fill(); };
  gear(90, 120, 130, 16, '#1d1640'); gear(VW - 60, 220, 170, 20, '#1b1438'); gear(170, 620, 110, 14, '#1a1336'); gear(VW - 220, 640, 90, 12, '#1d1640');
  // 大時鐘的鐘面
  gr = b.createRadialGradient(CLK.x, CLK.y, 40, CLK.x, CLK.y, CLK.r); gr.addColorStop(0, 'rgba(60,46,120,.55)'); gr.addColorStop(1, 'rgba(30,22,70,.5)');
  b.fillStyle = gr; b.beginPath(); b.arc(CLK.x, CLK.y, CLK.r, 0, TAU); b.fill();
  b.strokeStyle = 'rgba(255,210,120,.35)'; b.lineWidth = 6; b.beginPath(); b.arc(CLK.x, CLK.y, CLK.r, 0, TAU); b.stroke();
  b.lineWidth = 2; b.beginPath(); b.arc(CLK.x, CLK.y, CLK.r * .86, 0, TAU); b.stroke();
  const ROM = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  b.fillStyle = 'rgba(255,210,120,.4)'; b.font = '700 30px "Noto Serif TC", serif'; b.textAlign = 'center'; b.textBaseline = 'middle';
  ROM.forEach((t, i) => { const a = i / 12 * TAU - PI / 2; b.fillText(t, CLK.x + Math.cos(a) * CLK.r * .73, CLK.y + Math.sin(a) * CLK.r * .73); });
  // 地面：深色石磚
  gr = b.createLinearGradient(0, GROUND, 0, VH); gr.addColorStop(0, '#2c2350'); gr.addColorStop(1, '#130e28');
  b.fillStyle = gr; b.fillRect(0, GROUND, VW, VH - GROUND);
  b.fillStyle = 'rgba(255,210,120,.45)'; b.fillRect(0, GROUND, VW, 2);
  b.strokeStyle = 'rgba(0,0,0,.25)'; b.lineWidth = 1; for (let x = 0; x < VW; x += 80) { b.beginPath(); b.moveTo(x, GROUND); b.lineTo(x - 20, VH); b.stroke(); }
}
const dustP = Array.from({ length: 50 }, () => ({ x: rand(0, VW), y: rand(0, GROUND), s: rand(.5, 1.5), ph: rand(0, TAU) }));
let backT = performance.now();
function drawBack() {
  const b = boss, now = performance.now(), dt = Math.min(.05, (now - backT) / 1000); backT = now;
  const frozen = b && b.stop && b.stop.t > 0, crack = b ? b.crack : 0, rev = b && b.stage >= 2;
  // 大時鐘的指針（逆時：倒著轉；時間崩壞：亂轉）
  const t = (b ? b.clockA : now / 1000) * (rev ? -1 : 1) * (crack > 0 ? 3 : 1);
  g.save(); g.lineCap = 'round';
  g.strokeStyle = 'rgba(255,225,160,.35)'; g.lineWidth = 10; g.beginPath(); g.moveTo(CLK.x, CLK.y); g.lineTo(CLK.x + Math.cos(t * .5 - PI / 2) * 200, CLK.y + Math.sin(t * .5 - PI / 2) * 200); g.stroke();
  g.lineWidth = 16; g.beginPath(); g.moveTo(CLK.x, CLK.y); g.lineTo(CLK.x + Math.cos(t * .04 - PI / 2) * 130, CLK.y + Math.sin(t * .04 - PI / 2) * 130); g.stroke();
  g.fillStyle = 'rgba(255,225,160,.5)'; g.beginPath(); g.arc(CLK.x, CLK.y, 14, 0, TAU); g.fill();
  if (crack > 0) {                                         // 時間崩壞：鐘面裂開
    g.strokeStyle = `rgba(255,240,200,${.6 * crack})`; g.lineWidth = 2.5; g.beginPath();
    for (let i = 0; i < 9; i++) { const a = i * 2.39; let x = CLK.x, y = CLK.y; g.moveTo(x, y); for (let j = 1; j <= 4; j++) { const r = CLK.r * crack * j / 4; x = CLK.x + Math.cos(a + Math.sin(j * 3 + i) * .25) * r; y = CLK.y + Math.sin(a + Math.sin(j * 3 + i) * .25) * r; g.lineTo(x, y); } }
    g.stroke();
  }
  g.restore();
  // 浮在空中的金色粉塵（時停時也停住）
  for (const d of dustP) {
    if (!frozen) { d.y -= 14 * d.s * dt; d.x += Math.sin(now / 1500 + d.ph) * 6 * dt; if (d.y < -10) { d.y = GROUND; d.x = rand(0, VW); } }
    g.fillStyle = `rgba(${GOLD},${.25 + .25 * Math.sin(now / 400 + d.ph)})`; g.beginPath(); g.arc(d.x, d.y, 1.2 * d.s, 0, TAU); g.fill();
  }
}
function drawPlat(pl) {                                    // 黃銅平台：邊緣有齒輪的齒
  const gr = g.createLinearGradient(0, pl.y, 0, pl.y + 16); gr.addColorStop(0, '#c9a04a'); gr.addColorStop(1, '#6b4f1d');
  g.fillStyle = gr; g.fillRect(pl.x, pl.y, pl.w, 14);
  g.fillStyle = '#ffe2a0'; g.fillRect(pl.x, pl.y, pl.w, 2);
  g.fillStyle = '#5a4218'; for (let x = pl.x + 6; x < pl.x + pl.w - 6; x += 16) g.fillRect(x, pl.y + 14, 8, 5);
}
// 最上層：時停的灰階（只有魔女和飛刀是彩色的）、時停前兆的暗角
function drawFront() {
  const b = boss; if (!b) return;
  const W0 = -offX - 40, W1 = VW + offX + 40, H0 = -offY - 40, H1 = VH + 300;
  let gray = 0;
  if (b.st === 'ts_wind') gray = .55 * clamp(1 - b.t / b.tMax, 0, 1);
  if (b.stop && b.stop.t > 0) gray = 1;
  if (gray > 0) {
    g.save(); g.globalCompositeOperation = 'saturation'; g.globalAlpha = gray; g.fillStyle = '#808080'; g.fillRect(W0, H0, W1 - W0, H1 - H0); g.restore();
    g.fillStyle = `rgba(30,20,60,${.25 * gray})`; g.fillRect(W0, H0, W1 - W0, H1 - H0);
    if (gray >= 1) { drawHazards(true); draw(); }          // 時停中只有魔女和飛刀有顏色
  }
  for (const h of hazards) if (h.type === 'ripple') {     // 時停／時間恢復的瞬間：一圈顏色反轉的波
    const k = 1 - h.life / h.max, r = 60 + k * 1400;
    g.save(); g.globalCompositeOperation = 'difference'; g.fillStyle = `rgba(255,255,255,${.9 * (1 - k)})`; g.beginPath(); g.arc(h.x, h.y, r, 0, TAU); g.arc(h.x, h.y, Math.max(0, r - 90), 0, TAU, true); g.fill(); g.restore();
  }
}

BOSSES['time-witch'] = {
  name: '時之魔女・刻', name2: '時之魔女・刻・逆時',
  create, update, updateHazards, draw, drawHazards: () => drawHazards(false), hzBox, onDamage, slashHazards, freezePlayer, immune,
  status: b => b.stop && b.stop.t > 0 ? '' : !immune(b) && b.st !== 'dead' ? '破綻！' : b.stage >= 3 ? '時間崩壞' : '',
  paintBG, drawBack, drawFront, drawPlat, noSnow: true, band: ['#2c2350', '#130e28'],
  debug: { startMove },                                    // 測試工具用：直接指定出哪一招
  hint: b => b.stage >= 2 ? '提示：「過去的你」會走你走過的路 —— 不要原地繞圈；時停時先看飛刀的缺口在哪，恢復的瞬間往缺口衝' : '提示：金色護盾碎掉才打得到（出完招喘氣的時候）；滴答聲變快＝要時停了；彈幕停住閃一下就會沿原路飛回來；背後出現金色的身影＝牠要從那裡刺過來'
};
})();
