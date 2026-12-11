// =====================================================================
// Boss：墨仙・玄筆（第 11 關）
// 穿白色長袍（下襬像暈開的墨）、戴方巾的書生，拿一支比人還高的大毛筆。攻擊都是「畫出來的」大筆畫。
// 核心機制：墨量
//   ・筆裡有墨（筆尖越黑＝墨越多；沒墨時筆尖變白、開岔）。用墨的招式一招用 1 份（墨龍用 2 份）
//   ・墨用完：走去場地邊的「硯台」沾墨（沾墨時不會出招）
//   ・硯台可以打（8 下）→ 打碎了：
//       公爵正在去沾墨／正在沾墨 →「枯筆」：筆斷墨，跪下大破綻 3.5 秒＋受到 15 點反噬
//       之後硯台過一陣子才在另一邊重新出現；這段時間牠只能用不用墨的招式（點睛、印章）
// 前搖都用動作表現（js/telegraph.js 會自動加上前搖的光和時間）：
//   橫掃千軍（用墨）：筆往身後下方拉、身體壓低 → 貼地畫一道很長的橫筆（要跳過去）
//     第二階段：畫完低的，筆再舉到肩膀高 → 再畫一道「高」的橫筆（這次不要跳）
//   豎筆雨（用墨）：筆舉過頭頂、筆尖往下滴墨 → 天上依序落下 3 道（第二階段 4 道）直的大墨柱，落在你的位置
//     （每道墨柱落下前，會先有一滴墨從天上往下掉：看墨滴掉在哪）
//   潑墨（用墨）：筆往後甩到頭頂 → 甩出一大團墨，畫拋物線砸到你的位置，地上留下墨池 4.5 秒（站在墨池裡動作變慢）
//   點睛（不用墨）：筆尖對準你、身體往後拉 → 往前衝刺一點
//   印章（不用墨）：左手把大印章舉過頭 → 跳到你的位置蓋下去，兩邊各跑出一道墨浪（要跳過）
//   墨龍（第二階段、用 2 份墨）：筆在頭頂畫圈，天上慢慢畫出一條墨龍 →
//     墨龍先「貼地」衝過整個場地（要跳），再「在半空」衝回來（不要跳）
// 所有狀態都存在 boss 和 hazards 裡（錄影工具才能存檔／讀檔）
// =====================================================================
(() => {
const HP = 280, INK_MAX = () => boss.phase === 2 ? 5 : 4;
const BRUSH = 150, ARM = 30;                                    // 筆桿長、手到筆桿
const INK = '24,22,28', PAPER = '236,229,212', RED = '190,40,40', ROBE = '#e9e4d8', ROBE2 = '#c9c2b2';
const W1 = { sweep: .62, rain: .62, splash: .64, dot: .52, seal: .64, dragon: 1.05, sweepHi: .45 };   // 前搖秒數（第二階段 ×0.85）
const P2 = () => boss.phase === 2, K = () => P2() ? .8 : 1;
const cx = () => boss.x + boss.w / 2;
const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2;
const STONE = { w: 84, h: 44, hp: 8, back: () => P2() ? 8 : 10 };   // 硯台：大小、要打幾下、碎了幾秒後重新出現
const COST = { sweep: 1, rain: 1, splash: 1, dragon: 2 };

function create() {
  return { x: 1080, y: GROUND - 180, w: 72, h: 180, vx: 0, vy: 0, face: -1, hp: HP, maxHp: HP, phase: 1,
    st: 'intro', t: 1.3, tMax: 1.3, flash: 0, last: '', walkPh: 0, ink: 3, dragonCd: 3,
    ba: .7, pull: 0, crouch: 0, raise: 0, sealK: 0, airborne: false, leapTo: 0, hit: false, colN: 0, colT: 0, hiNext: false,
    stone: newStone('right'), toStone: false };   // 一開始硯台在牠這一邊
}
function newStone(side) {                                       // 硯台：放在場地邊（離主角比較遠的那一邊）
  const x = side === 'left' ? 70 : VW - 70 - STONE.w;
  return { x, y: GROUND - STONE.h, w: STONE.w, h: STONE.h, hp: STONE.hp, maxHp: STONE.hp, flash: 0, st: 'ok', t: 0, isStone: true };
}
const stoneOk = () => boss.stone && boss.stone.st === 'ok';

// ---------------------------------------------------------------------
// 出招
// ---------------------------------------------------------------------
function faceP() { boss.face = pcx() > cx() ? 1 : -1; }
function pickAttack() {
  const b = boss, d = Math.abs(pcx() - cx());
  if (b.ink <= 0 && stoneOk()) return 'dip';                    // 沒墨了：去沾墨
  if (P2() && b.dragonCd <= 0 && b.ink >= COST.dragon) return 'dragon';
  let list = d < 220 ? ['dot', 'seal', 'sweep', 'dot'] : d > 560 ? ['rain', 'splash', 'seal', 'sweep'] : ['sweep', 'rain', 'splash', 'dot', 'seal'];
  list = list.filter(a => a !== b.last && (COST[a] || 0) <= b.ink);
  if (!list.length) list = ['dot', 'seal'].filter(a => a !== b.last);
  const a = list[Math.floor(rand(0, list.length))]; b.last = a; return a;
}
function startAttack(a = pickAttack()) {
  const b = boss; b.move = a;
  if (a === 'dip') { b.toStone = true; goStone(); return; }
  faceP(); b.ink -= COST[a] || 0;
  setBoss('tele_' + a, W1[a] * K());
}
function afterAttack(rec = .5) { setBoss('recover', rec * K()); }
function goStone() {                                            // 走（太遠就跳）到硯台旁邊
  const b = boss, s = b.stone, tx = s.x + s.w / 2 + (s.x < VW / 2 ? 1 : -1) * 70;
  b.stoneX = tx;
  if (Math.abs(tx - cx()) > 380) { b.leapTo = tx; b.vy = -1050; b.airborne = true; setBoss('hop', 2); }
  else setBoss('walkStone', 3);
}

// 筆：ba＝面向的方向為 0、往下是正、往上是負（弧度）
function brushDir(b = boss) { const a = b.face > 0 ? b.ba : PI - b.ba; return [Math.cos(a), Math.sin(a)]; }
function handPos(b = boss) {
  const top = b.y + b.crouch * 30, [dx, dy] = brushDir(b);
  const sx = b.x + b.w / 2 + b.face * (12 - b.pull * 46), sy = top + 70 - b.raise * 40;
  return [sx + dx * ARM * .4, sy + dy * ARM * .4];
}
function tipPos(b = boss) { const [hx, hy] = handPos(b), [dx, dy] = brushDir(b); return [hx + dx * (BRUSH - 40), hy + dy * (BRUSH - 40)]; }
function segRectDist(x0, y0, x1, y1, r) {
  let best = 1e9;
  for (let i = 0; i <= 10; i++) { const u = i / 10, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u;
    const qx = clamp(x, r.x, r.x + r.w), qy = clamp(y, r.y, r.y + r.h); best = Math.min(best, Math.hypot(x - qx, y - qy)); }
  return best;
}

// ---------------------------------------------------------------------
// 每一幀
// ---------------------------------------------------------------------
function update(dt) {
  const b = boss, p = player;
  b.flash -= dt; b.t -= dt; b.dragonCd -= dt;
  const k = b.tMax ? clamp(1 - b.t / b.tMax, 0, 1) : 1, e = k * k * (3 - 2 * k);
  const ease = (v, to, s = 10) => v + (to - v) * Math.min(1, dt * s);
  // 硯台：碎掉之後過一陣子在另一邊重新出現
  const s = b.stone; s.flash -= dt;
  if (s.st === 'broken') { s.t -= dt; if (s.t <= 0) { b.stone = newStone(pcx() < VW / 2 ? 'right' : 'left'); b.stone.st = 'form'; b.stone.t = .6; tone(300, .3, 'sine', .05, .6); } }
  else if (s.st === 'form') { s.t -= dt; if (s.t <= 0) s.st = 'ok'; }
  // 豎筆雨：一道一道落在你的位置
  if (b.colN > 0) { b.colT -= dt; if (b.colT <= 0) { b.colN--; b.colT = P2() ? .38 : .45; hazards.push({ type: 'col', x: clamp(pcx(), 40, VW - 40), t: 0, warn: .6 }); } }
  let ba = .7, pull = 0, crouch = 0, raise = 0, sealK = 0;
  switch (b.st) {
    case 'intro': if (b.t <= 0) setBoss('idle', .4); break;
    case 'idle': case 'walk': {
      const d = pcx() - cx(), far = Math.abs(d) > 260;
      faceP(); b.walkPh += dt * (far ? 6 : 0);
      if (far) b.x += Math.sign(d) * 150 * dt;
      if (b.t <= 0) startAttack();
      break;
    }
    case 'recover': if (b.t <= 0) { if (Math.random() < (P2() ? .75 : .5)) setBoss('idle', 0); else setBoss('idle', (P2() ? .12 : .22) + rand(0, .1)); } break;   // 難度以劍鬼為標準：常常直接接下一招
    case 'roar': raise = 1; ba = -1.3; if (b.t <= 0) setBoss('idle', .3); break;
    case 'dry': crouch = 1; ba = 1.5; if (b.t <= 0) { b.ink = 1; setBoss('idle', .4); } break;   // 枯筆：跪下
    // ---- 去沾墨 ----
    case 'walkStone': b.face = Math.sign(b.stoneX - cx()) || 1; b.walkPh += dt * 8; b.x += b.face * 300 * dt;
      if (Math.abs(b.stoneX - cx()) < 10 || b.t <= 0) { b.x = b.stoneX - b.w / 2; setBoss('dip_in', .25); } break;
    case 'hop': crouch = 0; ba = -.6; b.vy += 2600 * dt; b.y += b.vy * dt; b.x += (b.leapTo - cx()) * Math.min(1, dt * 3.4);
      if (b.vy > 0 && b.y + b.h >= GROUND) { b.y = GROUND - b.h; b.vy = 0; b.airborne = false; dust(cx(), GROUND, 8); setBoss('dip_in', .25); } break;
    case 'dip_in': b.face = b.stone.x + b.stone.w / 2 > cx() ? 1 : -1; ba = 1.2; crouch = .5 * k; if (b.t <= 0) setBoss('dip', P2() ? .55 : .7); break;
    case 'dip': ba = 1.25; crouch = .5;                          // 筆尖泡在硯台裡（這段時間不會出招）
      if (Math.random() < dt * 10) { const [tx, ty] = tipPos(b); parts.push({ x: tx + rand(-6, 6), y: ty, vx: rand(-30, 30), vy: rand(-120, -40), life: .4, max: .4, c: INK, r: rand(2, 4) }); }
      if (b.t <= 0) { b.ink = INK_MAX(); b.toStone = false; tone(520, .2, 'sine', .05, .8); afterAttack(.35); } break;
    // ---- 橫掃千軍 ----
    case 'tele_sweep': ba = 2.4; pull = .8; crouch = .6; if (b.t <= 0) { strokeH(GROUND - 30); setBoss('sweep', .26); } break;
    case 'sweep': b.ba = 2.4 - 2.2 * e; ba = b.ba; crouch = .5; if (b.t <= 0) { if (P2()) { setBoss('tele_sweepHi', W1.sweepHi * K()); } else afterAttack(.55); } break;
    case 'tele_sweepHi': ba = -.9; raise = .5; if (b.t <= 0) { strokeH(GROUND - 132); setBoss('sweep2', .24); } break;   // 筆舉到肩膀高＝這次畫高的
    case 'sweep2': b.ba = -.9 + .9 * e; ba = b.ba; if (b.t <= 0) afterAttack(.6); break;
    // ---- 豎筆雨 ----
    case 'tele_rain': raise = 1; ba = -1.45; if (b.t <= 0) { b.colN = P2() ? 5 : 4; b.colT = 0; setBoss('rain_go', P2() ? 1.4 : 1.2); } break;
    case 'rain_go': raise = 1; ba = -1.45 + Math.sin(b.t * 14) * .25; if (b.t <= 0) afterAttack(.5); break;
    // ---- 潑墨 ----
    case 'tele_splash': ba = -2.6; raise = .7; pull = .5; if (b.t <= 0) { throwBlob(); setBoss('splash_go', .3); } break;
    case 'splash_go': b.ba = -2.6 + 3.2 * e; ba = b.ba; if (b.t <= 0) afterAttack(.5); break;
    // ---- 點睛 ----
    case 'tele_dot': ba = 0; pull = 1; crouch = .5; if (b.t <= 0) { b.hit = false; setBoss('dot', .3); noiseBurst(.12, .12, 1800); } break;
    case 'dot': ba = 0; pull = -.5; crouch = .35; b.x += b.face * 1150 * dt;
      { const [hx, hy] = handPos(b), [tx, ty] = tipPos(b); if (!b.hit && nearD(segRectDist(hx, hy, tx + brushDir(b)[0] * 40, ty, p), 18)) { b.hit = true; hurtPlayer(1, tx); } }
      if (Math.random() < dt * 40) { const [tx, ty] = tipPos(b); parts.push({ x: tx, y: ty + rand(-4, 4), vx: -b.face * 60, vy: rand(-20, 20), life: .5, max: .5, c: INK, r: rand(2, 5) }); }
      if (b.t <= 0) afterAttack(.55); break;
    // ---- 印章 ----
    case 'tele_seal': sealK = k; crouch = .5 * k; if (b.t <= 0) { b.leapTo = clamp(pcx(), 80, VW - 80); b.vy = -1150; b.airborne = true; setBoss('sealLeap', 2); } break;
    case 'sealLeap': sealK = 1; b.vy += 2600 * dt; b.y += b.vy * dt; b.x += (b.leapTo - cx()) * Math.min(1, dt * 3.2);
      if (b.vy > 0 && b.y + b.h >= GROUND) { b.y = GROUND - b.h; b.vy = 0; b.airborne = false; stamp(); setBoss('seal', .35); } break;
    case 'seal': sealK = 1 - k; crouch = .7; if (b.t <= 0) afterAttack(.6); break;
    // ---- 墨龍（第二階段）----
    case 'tele_dragon': raise = 1; ba = -1.5 + Math.sin(timer * 9) * .4; if (b.t <= 0) { startDragon(); b.dragonCd = 12; setBoss('dragon_go', 2.6); } break;
    case 'dragon_go': raise = 1; ba = -1.4; if (b.t <= 0) afterAttack(.4); break;
    case 'dead': crouch = 1; ba = 1.5; break;
  }
  if (!/^(sweep|sweep2|splash_go)$/.test(b.st)) b.ba = ease(b.ba, ba, 12);
  b.pull = ease(b.pull, pull, 12); b.crouch = ease(b.crouch, crouch, 10); b.raise = ease(b.raise, raise, 10);
  b.sealK = /^(tele_seal|sealLeap|seal)$/.test(b.st) ? sealK : ease(b.sealK, 0, 10);
  b.x = clamp(b.x, 10, VW - 10 - b.w);
  if (!b.airborne) b.y = GROUND - b.h;
  // 硯台碎掉時牠正要去沾墨 → 枯筆（在 targetDown 處理）
}

// ---------------------------------------------------------------------
// 攻擊物
// ---------------------------------------------------------------------
function strokeH(y) {                                           // 一道橫筆：從筆尖往前畫出去
  const b = boss, x0 = cx() + b.face * 40;
  hazards.push({ type: 'stroke', x0, dir: b.face, y, th: 54, len: 680, t: 0, grow: .24, stay: .28, fade: .3, seed: rand(0, 99) });
  noiseBurst(.25, .14, 900); tone(160, .25, 'sawtooth', .05, .6);
}
function throwBlob() {                                          // 一團墨：拋物線砸到你的位置
  const [sx, sy] = tipPos(), tx = clamp(pcx(), 60, VW - 60), T = .85, gy = 1800;
  hazards.push({ type: 'blob', x: sx, y: sy, vx: (tx - sx) / T, vy: ((GROUND - 20) - sy - .5 * gy * T * T) / T, g: gy, r: 30, rot: 0 });
  noiseBurst(.2, .12, 1200); tone(240, .2, 'triangle', .05, -.5);
}
function stamp() {                                              // 印章蓋下去：腳邊一下＋兩邊各跑一道墨浪
  const b = boss, x = cx() + b.face * 30;
  shake = Math.max(shake, 14); SFX.slam(); dust(x, GROUND, 14);
  hazards.push({ type: 'seal', x, t: 0 });
  for (const d of [-1, 1]) hazards.push({ type: 'wave', x: x + d * 60, dir: d, t: 0, travel: 0 });
}
function startDragon() {                                        // 墨龍：先貼地衝過去，再從半空衝回來
  const fromLeft = cx() < VW / 2;
  hazards.push({ type: 'dragon', t: 0, dir: fromLeft ? 1 : -1, pass: 0, x: fromLeft ? -200 : VW + 200, y: GROUND - 34, trail: [], hitP: [false, false] });
  tone(110, .9, 'sawtooth', .06, 1.4); noiseBurst(.5, .12, 600);
}
const DRAGON = { spd: 1350, len: 16, gap: 26, r: 30, highY: GROUND - 138, lowY: GROUND - 34, pause: .65 };

function strokeK(h) { return clamp(h.t / h.grow, 0, 1); }
function hzBox(h) {
  if (h.type === 'stroke') {
    if (h.t > h.grow + h.stay) return null;
    const L = h.len * EASE.out(strokeK(h)), x = h.dir > 0 ? h.x0 : h.x0 - L;
    return { x, y: h.y - h.th / 2, w: L, h: h.th };
  }
  if (h.type === 'col') { const u = h.t - h.warn; return u > 0 && u < .32 ? { x: h.x - 34, y: 0, w: 68, h: GROUND } : null; }
  if (h.type === 'blob') return { x: h.x - h.r, y: h.y - h.r, w: h.r * 2, h: h.r * 2 };
  if (h.type === 'seal') return h.t < .12 ? { x: h.x - 90, y: GROUND - 40, w: 180, h: 40 } : null;
  if (h.type === 'wave') return { x: h.x - 26, y: GROUND - 48, w: 52, h: 48 };
  return null;
}
function playerTime() {                                         // 站在墨池裡：動作變慢（0.65 倍）
  const p = player; if (!p || !p.ground) return 1;
  for (const h of hazards) if (h.type === 'puddle' && pcx() > h.x - h.w / 2 && pcx() < h.x + h.w / 2) return .65;
  return 1;
}
function updateHazards(dt) {
  for (const h of hazards) {
    h.t += dt;
    if (h.type === 'stroke') { if (h.t > h.grow + h.stay + h.fade) h.dead = true; }
    else if (h.type === 'col') {
      if (h.t > h.warn && h.t - dt <= h.warn) { shake = Math.max(shake, 6); noiseBurst(.2, .12, 700); for (let i = 0; i < 10; i++) parts.push({ x: h.x + rand(-30, 30), y: GROUND - 4, vx: rand(-260, 260), vy: rand(-320, -80), grav: 1, life: .6, max: .6, c: INK, r: rand(2, 5) }); }
      if (h.t > h.warn + .32 + .25) h.dead = true;
    } else if (h.type === 'blob') {
      h.vy += h.g * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.rot += dt * 6;
      const hitP = overlap(player, hzBox(h));
      if (h.y >= GROUND - 20 || hitP) {                         // 砸到地上（或砸到你）：墨花＋墨池
        if (hitP) hurtPlayer(1, h.x);
        h.y = GROUND - 20;
        h.dead = true; shake = Math.max(shake, 8); noiseBurst(.25, .15, 800);
        for (let i = 0; i < 16; i++) parts.push({ x: h.x + rand(-20, 20), y: GROUND - 6, vx: rand(-360, 360), vy: rand(-380, -60), grav: 1, life: .7, max: .7, c: INK, r: rand(3, 6) });
        if (Math.abs(pcx() - h.x) < 70 && player.y + player.h > GROUND - 50) hurtPlayer(1, h.x);
        hazards = hazards.filter(q => q.type !== 'puddle');      // 只留一個墨池
        hazards.push({ type: 'puddle', x: h.x, w: 250, t: 0, life: 4.5 });
        continue;
      }
    } else if (h.type === 'puddle') { if (h.t > h.life) h.dead = true; continue; }
    else if (h.type === 'seal') { if (h.t > .5) h.dead = true; }
    else if (h.type === 'wave') { const v = 620 * dt; h.x += h.dir * v; h.travel += v; if (h.travel > 560 || h.x < -40 || h.x > VW + 40) h.dead = true; }
    else if (h.type === 'dragon') { updateDragon(h, dt); continue; }
    const box = hzBox(h);
    if (box && !h.dead && !h.hit && hitBox(player, box)) { h.hit = true; hurtPlayer(1, box.x + box.w / 2); if (h.type === 'blob') h.dead = true; }
  }
  hazards = hazards.filter(h => !h.dead);
}
function updateDragon(h, dt) {                                  // 頭往前衝，身體沿著走過的路跟著（記錄頭的軌跡）
  if (h.wait > 0) { h.wait -= dt; return; }
  h.x += h.dir * DRAGON.spd * dt;
  const base = h.pass === 0 ? DRAGON.lowY : DRAGON.highY;
  h.y = base + Math.sin(h.x / 90) * 10;
  h.trail.unshift([h.x, h.y]); if (h.trail.length > DRAGON.len * 4) h.trail.length = DRAGON.len * 4;
  // 判定：頭＋身體（每隔幾個軌跡點一節）
  if (!h.hitP[h.pass]) for (let i = 0; i < h.trail.length; i += 4) {
    const [x, y] = h.trail[i], r = i === 0 ? DRAGON.r + 8 : DRAGON.r - i * .25;
    const qx = clamp(x, player.x, player.x + player.w), qy = clamp(y, player.y, player.y + player.h);
    if (Math.hypot(x - qx, y - qy) < r) { h.hitP[h.pass] = true; hurtPlayer(1, x); break; }
  }
  if (Math.random() < dt * 30) parts.push({ x: h.x - h.dir * 20, y: h.y + rand(-14, 14), vx: -h.dir * 80, vy: rand(-40, 40), life: .6, max: .6, c: INK, r: rand(3, 6) });
  const out = h.dir > 0 ? h.x > VW + 260 : h.x < -260;
  if (out) {
    if (h.pass === 0) { h.pass = 1; h.dir = -h.dir; h.trail = []; h.wait = DRAGON.pause; h.y = DRAGON.highY; tone(150, .5, 'sawtooth', .05, 1.2); }
    else h.dead = true;
  }
}
function slashHazards(hb) {                                     // 墨團可以用武器打散
  for (const h of hazards) if (h.type === 'blob' && !h.dead && overlap(hb, hzBox(h))) { h.dead = true; for (let i = 0; i < 10; i++) parts.push({ x: h.x, y: h.y, vx: rand(-300, 300), vy: rand(-300, 100), grav: 1, life: .5, max: .5, c: INK, r: rand(2, 5) }); noiseBurst(.15, .1, 1500); }
}
// 硯台是可以打的目標（不是分身：只是場地上的道具）
function targets() { const s = boss && boss.stone; return s && s.st === 'ok' && boss.st !== 'intro' ? [s] : []; }
function targetDown(s) {
  const b = boss;
  s.st = 'broken'; s.t = STONE.back();
  for (let i = 0; i < 22; i++) parts.push({ shard: true, x: s.x + rand(0, s.w), y: s.y + rand(0, s.h), vx: rand(-300, 300), vy: rand(-420, -80), grav: 1, rot: rand(0, 6), vr: rand(-12, 12), life: rand(.6, 1.1), max: 1.1, c: '60,58,66', r: rand(3, 7) });
  for (let i = 0; i < 14; i++) parts.push({ x: s.x + s.w / 2, y: s.y, vx: rand(-260, 260), vy: rand(-360, -60), grav: 1, life: .7, max: .7, c: INK, r: rand(3, 6) });
  SFX.shatter(); shake = Math.max(shake, 12); tone(180, .4, 'square', .05, -.6);
  // 正要去沾墨／正在沾墨：枯筆（大破綻＋反噬）
  if (b.toStone && /^(walkStone|hop|dip_in|dip|idle)$/.test(b.st)) {
    b.toStone = false; b.airborne = false; b.y = GROUND - b.h; b.vy = 0; b.ink = 0;
    damageBoss(15, { x: cx() - 10, y: b.y + 40, w: 20, h: 20 }, true);
    if (b.st !== 'dead' && b.st !== 'roar') setBoss('dry', 3.5);
    texts.push({ x: cx(), y: b.y - 30, t: 1.2, m: 1.2, s: '枯筆！', col: '255,214,107' });
  }
}
function onDamage(b) {
  if (b.phase === 1 && b.hp <= HP / 2) {
    b.phase = 2; hazards = hazards.filter(h => h.type === 'puddle'); b.colN = 0; b.airborne = false; b.y = GROUND - b.h; b.ink = INK_MAX(); b.toStone = false; b.dragonCd = 2;
    setBoss('roar', 1.6); SFX.roar();
  }
}

// ---------------------------------------------------------------------
// 畫
// ---------------------------------------------------------------------
function inkBlot(x, y, r, a, seed) {                            // 不規則的墨點（邊緣有毛邊）
  g.fillStyle = `rgba(${INK},${a})`; g.beginPath();
  for (let i = 0; i <= 14; i++) { const t = i / 14 * TAU, rr = r * (.82 + .25 * Math.sin(seed + i * 2.3) * Math.sin(seed * .7 + i)); i ? g.lineTo(x + Math.cos(t) * rr, y + Math.sin(t) * rr) : g.moveTo(x + Math.cos(t) * rr, y + Math.sin(t) * rr); }
  g.closePath(); g.fill();
}
function drawSage(b) {
  const white = b.flash > 0, x = b.x + b.w / 2, f = b.face, top = b.y + b.crouch * 30, feet = b.y + b.h;
  const C = (c) => white ? '#fff' : c;
  // 長袍：下襬像暈開的墨（白 → 灰 → 墨）
  const sway = Math.sin(b.walkPh) * 6;
  const gr = g.createLinearGradient(0, top + 60, 0, feet);
  gr.addColorStop(0, C(ROBE)); gr.addColorStop(.6, C(ROBE2)); gr.addColorStop(1, white ? '#fff' : '#3a3740');
  g.fillStyle = gr;
  g.beginPath(); g.moveTo(x - 22, top + 58); g.lineTo(x + 22, top + 58);
  g.quadraticCurveTo(x + 40 + sway, feet - 30, x + 44 + sway - f * 8, feet - 2);
  for (let i = 0; i <= 6; i++) { const u = i / 6, xx = x + 44 + sway - f * 8 - u * (88), yy = feet - 2 + Math.sin(i * 1.7 + timer * 3) * 3; g.lineTo(xx, yy); }   // 下襬的毛邊
  g.quadraticCurveTo(x - 40 + sway, feet - 30, x - 22, top + 58); g.closePath(); g.fill();
  // 上身＋腰帶
  g.fillStyle = C(ROBE); g.beginPath(); g.moveTo(x - 24, top + 30); g.lineTo(x + 24, top + 30); g.lineTo(x + 22, top + 64); g.lineTo(x - 22, top + 64); g.closePath(); g.fill();
  g.strokeStyle = C('#8f877a'); g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - 10, top + 30); g.lineTo(x + f * 4, top + 62); g.stroke();   // 交領
  g.fillStyle = C(`rgb(${INK})`); g.fillRect(x - 23, top + 60, 46, 7);
  g.fillStyle = C(`rgb(${RED})`); g.fillRect(x + f * 8 - 3, top + 66, 6, 16);   // 腰上的紅繩
  // 左手：大印章（舉過頭）
  const lsx = x - f * 22, lsy = top + 36, up = Math.max(b.raise * .6, b.sealK);
  const lhx = lsx - f * 6 + f * up * 10, lhy = lsy + 30 - up * 86;
  g.strokeStyle = C('#d9d3c4'); g.lineWidth = 14; g.lineCap = 'round';   // 寬袖子
  g.beginPath(); g.moveTo(lsx, lsy); g.lineTo(lhx, lhy); g.stroke();
  if (b.sealK > .05) {                                          // 印章：紅色方塊，底下刻著字（越舉越清楚）
    const s = 22 + 18 * b.sealK, sy = lhy - s - 4;
    g.fillStyle = C('#5b4632'); g.fillRect(lhx - 7, sy + s * .55, 14, s * .5);
    g.fillStyle = C(`rgb(${RED})`); g.fillRect(lhx - s / 2, sy - s * .1, s, s * .65);
    g.strokeStyle = C('#f3d9c9'); g.lineWidth = 2; g.strokeRect(lhx - s / 2 + 4, sy - s * .1 + 4, s - 8, s * .65 - 8);
  }
  // 頭：方巾＋臉（閉著眼的細線）＋長鬍子
  const hy = top + 14;
  g.fillStyle = C('#efe8da'); g.beginPath(); g.ellipse(x, hy, 15, 18, 0, 0, TAU); g.fill();
  g.fillStyle = C(`rgb(${INK})`);
  g.beginPath(); g.moveTo(x - 17, hy - 6); g.lineTo(x + 17, hy - 6); g.lineTo(x + 14, hy - 26); g.lineTo(x - 14, hy - 26); g.closePath(); g.fill();   // 方巾
  g.fillRect(x - f * 14 - 3, hy - 22, 6, 30);                     // 方巾後面垂下的帶子
  g.strokeStyle = C(`rgb(${INK})`); g.lineWidth = 2;
  g.beginPath(); g.moveTo(x + f * 2, hy); g.lineTo(x + f * 11, hy - 1); g.stroke();   // 眼睛（一條細線）
  g.fillStyle = C('#d8d2c6'); g.beginPath(); g.moveTo(x + f * 2, hy + 10); g.lineTo(x + f * 12, hy + 10); g.lineTo(x + f * 6, hy + 34 + Math.sin(timer * 2) * 2); g.closePath(); g.fill();   // 鬍子
  // 右手＋大毛筆
  const [hx, hy2] = handPos(b), [dx, dy] = brushDir(b);
  g.strokeStyle = C('#d9d3c4'); g.lineWidth = 14;
  g.beginPath(); g.moveTo(x + f * 18, top + 36); g.lineTo(hx, hy2); g.stroke();
  const bx0 = hx - dx * 40, by0 = hy2 - dy * 40, bx1 = hx + dx * (BRUSH - 50), by1 = hy2 + dy * (BRUSH - 50);
  g.strokeStyle = C('#7a5a34'); g.lineWidth = 7; g.lineCap = 'butt';   // 筆桿（竹子）
  g.beginPath(); g.moveTo(bx0, by0); g.lineTo(bx1, by1); g.stroke();
  g.strokeStyle = C('#4d3820'); g.lineWidth = 8;
  for (const u of [.25, .55]) { const qx = bx0 + (bx1 - bx0) * u, qy = by0 + (by1 - by0) * u; g.beginPath(); g.moveTo(qx - dx * 2, qy - dy * 2); g.lineTo(qx + dx * 2, qy + dy * 2); g.stroke(); }   // 竹節
  // 筆尖：墨越多越黑；沒墨＝白色、開岔
  const inkK = clamp(b.ink / INK_MAX(), 0, 1), nx = -dy, ny = dx, tl = 48;
  const tipC = white ? '#fff' : inkK > 0 ? `rgb(${Math.round(225 - 200 * inkK)},${Math.round(220 - 198 * inkK)},${Math.round(210 - 182 * inkK)})` : '#ece6d8';
  g.fillStyle = C('#e8e0cc'); g.beginPath(); g.moveTo(bx1 + nx * 9, by1 + ny * 9); g.lineTo(bx1 - nx * 9, by1 - ny * 9); g.lineTo(bx1 + dx * 14 - nx * 10, by1 + dy * 14 - ny * 10); g.lineTo(bx1 + dx * 14 + nx * 10, by1 + dy * 14 + ny * 10); g.closePath(); g.fill();
  g.fillStyle = tipC;
  if (inkK > 0 || white) { g.beginPath(); g.moveTo(bx1 + dx * 10 + nx * 10, by1 + dy * 10 + ny * 10); g.quadraticCurveTo(bx1 + dx * (tl * .7) + nx * 12, by1 + dy * (tl * .7) + ny * 12, bx1 + dx * tl, by1 + dy * tl); g.quadraticCurveTo(bx1 + dx * (tl * .7) - nx * 12, by1 + dy * (tl * .7) - ny * 12, bx1 + dx * 10 - nx * 10, by1 + dy * 10 - ny * 10); g.closePath(); g.fill(); }
  else { g.strokeStyle = tipC; g.lineWidth = 3; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(bx1 + dx * 10 + nx * i * 4, by1 + dy * 10 + ny * i * 4); g.lineTo(bx1 + dx * (tl - 6) + nx * i * 9, by1 + dy * (tl - 6) + ny * i * 9); g.stroke(); } }   // 開岔
  if (inkK > 0 && b.st !== 'dip' && Math.random() < .08 * inkK) { const tx = bx1 + dx * tl, ty = by1 + dy * tl; parts.push({ x: tx, y: ty, vx: 0, vy: 60, grav: 1, life: .5, max: .5, c: INK, r: 2.5 }); }   // 滴墨
  if (b.st === 'dry') {                                         // 枯筆：頭上冒乾掉的灰
    for (let i = 0; i < 3; i++) { const a = timer * 3 + i * 2.1; g.fillStyle = 'rgba(120,115,110,.8)'; g.beginPath(); g.arc(x + Math.cos(a) * 20, top - 34 + Math.sin(a) * 5, 3, 0, TAU); g.fill(); }
  }
}
function drawStone() {
  const s = boss.stone; if (!s) return;
  if (s.st === 'broken') {                                       // 碎掉的痕跡
    g.fillStyle = `rgba(${INK},.35)`; g.beginPath(); g.ellipse(s.x + s.w / 2, GROUND - 2, s.w * .6, 6, 0, 0, TAU); g.fill(); return;
  }
  const a = s.st === 'form' ? 1 - s.t / .6 : 1, w = s.w, h = s.h, x = s.x, y = s.y, white = s.flash > 0;
  g.globalAlpha = a;
  g.fillStyle = white ? '#fff' : '#3d3a42'; g.beginPath(); g.moveTo(x + 6, y + h); g.lineTo(x, y + 12); g.quadraticCurveTo(x + w / 2, y - 6, x + w, y + 12); g.lineTo(x + w - 6, y + h); g.closePath(); g.fill();
  g.fillStyle = white ? '#fff' : `rgb(${INK})`; g.beginPath(); g.ellipse(x + w / 2, y + 14, w * .34, 7, 0, 0, TAU); g.fill();   // 墨池
  g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.ellipse(x + w / 2 - 8, y + 12, 9, 2.5, 0, 0, TAU); g.fill();
  // 裂痕：被打越多越多
  const cr = 1 - s.hp / s.maxHp; g.strokeStyle = `rgba(240,235,225,${.3 + .6 * cr})`; g.lineWidth = 1.5;
  for (let i = 0; i < Math.ceil(cr * 5); i++) { const sx = x + 12 + i * 14; g.beginPath(); g.moveTo(sx, y + h); g.lineTo(sx + 6, y + h - 14); g.lineTo(sx + 2, y + 18); g.stroke(); }
  g.globalAlpha = 1;
}
function drawStroke(h) {                                        // 橫筆：前端有飛白、尾端暈開
  const k = EASE.out(strokeK(h)), L = h.len * k, fade = h.t > h.grow + h.stay ? 1 - (h.t - h.grow - h.stay) / h.fade : 1;
  const xs = h.x0, xe = h.x0 + h.dir * L, th = h.th;
  g.save(); g.globalAlpha = Math.max(0, fade);
  g.fillStyle = `rgba(${INK},.92)`; g.beginPath();
  g.moveTo(xs, h.y - th * .55);
  for (let i = 1; i <= 12; i++) { const u = i / 12, xx = xs + (xe - xs) * u; g.lineTo(xx, h.y - th * (.5 - .12 * u) + Math.sin(h.seed + i * 1.9) * 3); }
  for (let i = 12; i >= 0; i--) { const u = i / 12, xx = xs + (xe - xs) * u; g.lineTo(xx, h.y + th * (.5 - .14 * u) + Math.sin(h.seed * 2 + i * 1.3) * 3); }
  g.closePath(); g.fill();
  g.strokeStyle = `rgba(${PAPER},.55)`; g.lineWidth = 2;        // 飛白：筆畫裡幾條沒沾到墨的細縫
  for (let j = 0; j < 3; j++) { const yy = h.y - th * .25 + j * th * .22; g.beginPath(); g.moveTo(xs + (xe - xs) * (.55 + j * .1), yy); g.lineTo(xe, yy + h.dir * 1); g.stroke(); }
  inkBlot(xs, h.y, th * .62, .92, h.seed);                       // 起筆的墨點
  g.restore();
}
function drawDragon(h) {
  if (h.wait > 0) return;
  const T = h.trail; if (!T.length) return;
  for (let i = Math.min(T.length - 1, DRAGON.len * 4 - 1); i >= 4; i -= 4) {   // 身體：一節一節的墨團，越後面越細
    const [x, y] = T[i], r = DRAGON.r - i * .25;
    inkBlot(x, y, Math.max(8, r), .85, i * .7);
    if (i % 8 === 0) { g.fillStyle = `rgba(${PAPER},.35)`; g.beginPath(); g.arc(x, y - r * .3, r * .35, 0, TAU); g.fill(); }   // 鱗片的留白
  }
  const [x, y] = T[0], d = h.dir;
  inkBlot(x, y, DRAGON.r + 10, .95, 3);                           // 頭
  g.fillStyle = `rgb(${INK})`; g.beginPath(); g.moveTo(x + d * 30, y - 6); g.lineTo(x + d * 62, y - 2); g.lineTo(x + d * 30, y + 14); g.closePath(); g.fill();   // 嘴
  g.strokeStyle = `rgb(${INK})`; g.lineWidth = 4; g.lineCap = 'round';   // 角、鬚
  g.beginPath(); g.moveTo(x - d * 4, y - 26); g.quadraticCurveTo(x - d * 24, y - 52, x - d * 44, y - 50); g.stroke();
  g.lineWidth = 2; g.beginPath(); g.moveTo(x + d * 40, y + 6); g.quadraticCurveTo(x + d * 10, y + 40 + Math.sin(timer * 10) * 6, x - d * 30, y + 34); g.stroke();
  g.fillStyle = `rgb(${RED})`; g.beginPath(); g.arc(x + d * 18, y - 10, 5, 0, TAU); g.fill();   // 點睛：紅色的眼睛
}
function draw() { drawSage(boss); }
function drawHazards() {
  drawStone();
  for (const h of hazards) {
    if (h.type === 'puddle') {                                  // 墨池：地上一大攤（快消失時變淡）
      const a = Math.min(1, (h.life - h.t) / .6) * .8;
      g.fillStyle = `rgba(${INK},${a})`; g.beginPath(); g.ellipse(h.x, GROUND - 1, h.w / 2, 9, 0, 0, TAU); g.fill();
      g.fillStyle = `rgba(255,255,255,${a * .2})`; g.beginPath(); g.ellipse(h.x - 30, GROUND - 3, 30, 2.5, 0, 0, TAU); g.fill();
    }
  }
  for (const h of hazards) {
    if (h.type === 'stroke') drawStroke(h);
    else if (h.type === 'col') {
      if (h.t < h.warn) {                                       // 預兆：一滴墨從天上往下掉，越掉越大；地上的墨影越來越濃
        const k = h.t / h.warn, y = 20 + (GROUND - 120) * k * k;
        inkBlot(h.x, y, 6 + 6 * k, .9, h.x);
        g.fillStyle = `rgba(${INK},${.12 + .3 * k})`; g.beginPath(); g.ellipse(h.x, GROUND - 2, 24 + 14 * k, 5, 0, 0, TAU); g.fill();
      } else {                                                  // 墨柱：從天上直直刷下來
        const u = h.t - h.warn, fall = Math.min(1, u / .08), a = u > .32 ? Math.max(0, 1 - (u - .32) / .25) : 1;
        g.save(); g.globalAlpha = a; g.fillStyle = `rgba(${INK},.9)`;
        const bot = GROUND * fall; g.beginPath(); g.moveTo(h.x - 30, 0);
        for (let i = 0; i <= 10; i++) g.lineTo(h.x - 30 - Math.sin(h.x + i) * 4 - i * .4, bot * i / 10);
        for (let i = 10; i >= 0; i--) g.lineTo(h.x + 30 + Math.sin(h.x * 2 + i) * 4 + i * .6, bot * i / 10);
        g.closePath(); g.fill();
        if (fall >= 1) inkBlot(h.x, GROUND - 4, 46, .9, h.x * .3);
        g.restore();
      }
    } else if (h.type === 'blob') { inkBlot(h.x, h.y, h.r, .95, h.rot); }
    else if (h.type === 'seal') {                               // 蓋印：地上一個紅色的方印
      const a = Math.max(0, 1 - h.t / .5);
      g.fillStyle = `rgba(${RED},${.8 * a})`; g.fillRect(h.x - 46, GROUND - 6, 92, 8);
      g.strokeStyle = `rgba(${RED},${a})`; g.lineWidth = 4; g.strokeRect(h.x - 60, GROUND - 60, 120, 56);
    } else if (h.type === 'wave') {                             // 墨浪：沿著地面往外跑的一道墨
      g.fillStyle = `rgba(${INK},.9)`; g.beginPath(); g.moveTo(h.x - h.dir * 40, GROUND);
      g.quadraticCurveTo(h.x - h.dir * 10, GROUND - 52, h.x + h.dir * 22, GROUND - 40); g.lineTo(h.x + h.dir * 26, GROUND); g.closePath(); g.fill();
    } else if (h.type === 'dragon') drawDragon(h);
  }
  // 墨龍的前搖：天上慢慢畫出一條龍的輪廓
  const b = boss;
  if (b.st === 'tele_dragon') {
    const k = teleK(b), n = Math.floor(20 * k);
    for (let i = 0; i < n; i++) { const u = i / 20, x = VW * .15 + VW * .7 * u, y = 120 + Math.sin(u * 7) * 40; inkBlot(x, y, 20 - u * 8, .45 * k, i); }
  }
}
function paintBG(c) {                                           // 水墨畫卷：米色宣紙、遠山、竹子、角落的紅印
  let gr = c.createLinearGradient(0, 0, 0, GROUND);
  gr.addColorStop(0, '#d8d0bf'); gr.addColorStop(1, '#c8bfac');
  c.fillStyle = gr; c.fillRect(0, 0, VW, VH);
  const hill = (base, amp, col, seed) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, GROUND); for (let x = 0; x <= VW; x += 20) c.lineTo(x, base - Math.abs(Math.sin(x / 260 + seed)) * amp - Math.sin(x / 70 + seed * 3) * amp * .12); c.lineTo(VW, GROUND); c.closePath(); c.fill(); };
  hill(470, 230, 'rgba(70,66,74,.16)', 1.3); hill(560, 170, 'rgba(50,48,56,.22)', 2.7); hill(650, 90, 'rgba(40,38,46,.3)', 4.1);
  c.fillStyle = 'rgba(236,229,212,.35)'; c.fillRect(0, 520, VW, 40);   // 山腰的雲霧
  c.strokeStyle = 'rgba(40,40,40,.35)'; c.lineCap = 'round';   // 兩邊幾根竹子
  for (const [x0, h, w] of [[40, 520, 9], [86, 440, 7], [1360, 560, 9], [1400, 470, 7]]) {
    c.lineWidth = w; c.beginPath(); c.moveTo(x0, GROUND); c.lineTo(x0 + 6, GROUND - h); c.stroke();
    for (let y = GROUND - 80; y > GROUND - h; y -= 90) { c.lineWidth = 2; c.beginPath(); c.moveTo(x0 - 6, y); c.lineTo(x0 + 9, y); c.stroke(); c.fillStyle = 'rgba(40,40,40,.3)'; c.beginPath(); c.ellipse(x0 + 22, y - 10, 22, 5, -.5, 0, TAU); c.fill(); }
  }
  c.fillStyle = 'rgba(180,40,40,.75)'; c.fillRect(VW - 120, 60, 54, 54);   // 角落的紅色印章
  c.strokeStyle = 'rgba(240,220,210,.8)'; c.lineWidth = 3; c.strokeRect(VW - 112, 68, 38, 38);
  c.beginPath(); c.moveTo(VW - 104, 78); c.lineTo(VW - 82, 78); c.moveTo(VW - 93, 72); c.lineTo(VW - 93, 100); c.moveTo(VW - 104, 92); c.lineTo(VW - 82, 92); c.stroke();
  gr = c.createLinearGradient(0, GROUND, 0, VH); gr.addColorStop(0, '#8d8577'); gr.addColorStop(1, '#4b463f');
  c.fillStyle = gr; c.fillRect(0, GROUND, VW, VH - GROUND);
  c.fillStyle = 'rgba(30,28,32,.7)'; c.fillRect(0, GROUND, VW, 3);
}
function drawBack() {                                           // 空中慢慢飄的墨點
  for (let i = 0; i < 18; i++) {
    const y = (i * 131 + timer * (8 + i % 4 * 3)) % VH, x = (i * 257.3) % VW + Math.sin(timer * .4 + i) * 18;
    g.fillStyle = `rgba(${INK},${.08 + (i % 3) * .04})`; g.beginPath(); g.arc(x, y, 2 + i % 3, 0, TAU); g.fill();
  }
}

BOSSES['ink-sage'] = {
  deflect: dfl({ tele: ['tele_sweep', 'tele_sweepHi', 'tele_dot'], atk: ['sweep', 'sweep2', 'dot'] }),   // 黃光彈刀（js/deflect.js）：橫掃、點墨
  name: '墨仙・玄筆', name2: '墨仙・潑天',
  create, update, updateHazards, draw, drawHazards, hzBox, onDamage, slashHazards, targets, targetDown, playerTime,
  paintBG, drawBack, noSnow: true, band: ['#8d8577', '#4b463f'],
  status: b => b.st === 'dry' ? '枯筆！' : b.toStone ? '去沾墨…' : '',
  debug: { go: a => { if (a === 'dip') { boss.ink = 0; } if (a !== 'dip') boss.ink = Math.max(boss.ink, COST[a] || 0); startAttack(a); } },
  hint: b => b.phase === 2
    ? '提示：橫掃畫完低的會再畫一道高的（第二道不要跳）；天上畫出墨龍＝牠會先貼地衝過來（跳），再從半空衝回來（不要跳）'
    : '提示：筆尖越黑墨越多，墨用完牠會走去硯台沾墨 —— 搶先把硯台打碎，牠會「枯筆」跪下。看天上掉下來的墨滴，墨柱就落在那裡'
};
})();
