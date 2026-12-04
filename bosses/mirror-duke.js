// =====================================================================
// Boss：鏡淵公爵（第 10 關）
// 穿銀紫色長大衣、頭是多面水晶、拿一把玻璃長劍。會在「你和牠的正中間」放一面鏡子：
//   ・鏡子對面會出現「你」和「公爵」的投影（投影打不到，只是鏡像）
//   ・近戰攻擊會被鏡子投影過去：公爵揮劍，鏡子另一邊的投影也同時揮一劍（有傷害）
//     → 公爵站得再遠，揮劍時投影就在你身邊揮
//   ・遠程攻擊只投影動作：投影也做丟的動作，但不會真的丟出東西（沒有傷害）
//   ・出了幾招之後會放「追光彈」：一顆會追著你的大光球 → 引導它去撞鏡子，鏡子就會碎掉
//     鏡子碎掉：投影消失、公爵失去平衡跪下（大破綻）＋受到反噬傷害，過一陣子才會再放鏡子
//   ・第二階段（血量一半）：鏡子會跟著你的位置轉向 → 鏡像的角度一直變，投影會從斜的方向砍過來
// 前搖都用動作表現（js/telegraph.js 會自動加上前搖的光和時間）：
//   鏡刃橫斬：劍舉到背後、身體扭轉 → 往前下方大大地掃一劍
//   突刺：蹲低、劍往後收 → 往前衝刺刺過去
//   跳斬：蹲下、劍舉過頭 → 跳到你的位置往下劈
//   鏡槍（遠程）：左手舉高、頭上慢慢長出一根玻璃長槍 → 朝你丟過去
//   追光彈（遠程）：左手往前伸、手心的光球越來越大 → 放出會追蹤的光球
//   放鏡子：雙手往上舉、光聚在一起 → 鏡子在你和牠中間慢慢浮現
// 所有狀態都存在 boss 和 hazards 裡（錄影工具才能存檔／讀檔）
// =====================================================================
(() => {
const HP = 260, MIR_H = 260, MIR_HALF = MIR_H / 2;
const BLADE = 150, ARM = 34;                                   // 劍長、手到劍柄
const SILVER = '214,220,240', VIO = '168,140,255', GLASS = '190,225,255', CORE = '245,240,255';
const W1 = { slash: .62, lunge: .66, cleave: .72, spear: .7, orb: .85, mirror: .9 };   // 前搖秒數（第二階段 ×0.85）
const P2 = () => boss.phase === 2, K = () => P2() ? .85 : 1;
const cx = () => boss.x + boss.w / 2;
const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2;
const ORB_EVERY = () => P2() ? 3 : 4;                           // 出幾招之後放追光彈

function create() {
  return { x: 1080, y: GROUND - 170, w: 70, h: 170, vx: 0, vy: 0, face: -1, hp: HP, maxHp: HP, phase: 1,
    st: 'intro', t: 1.3, tMax: 1.3, flash: 0, last: '', count: 0, mirCd: 1.2, walkPh: 0,
    sa: .9, pull: 0, crouch: 0, lift: 0, raise: 0, spearK: 0, orbK: 0, airborne: false, leapTo: 0, combo: 0, hitR: false, hitM: false,
    mirror: null };
}

// ---------------------------------------------------------------------
// 鏡子：一條直線（中心 mx,my、方向 a；直立＝PI/2）。點對鏡子做鏡像
// ---------------------------------------------------------------------
function mirOn() { const m = boss.mirror; return !!(m && m.st === 'on'); }
function reflect(x, y, m = boss.mirror) {
  const dx = Math.cos(m.a), dy = Math.sin(m.a), vx = x - m.x, vy = y - m.y, d = vx * dx + vy * dy;
  return [m.x + 2 * d * dx - vx, m.y + 2 * d * dy - vy];
}
function mirEnds(m = boss.mirror) { const dx = Math.cos(m.a) * MIR_HALF, dy = Math.sin(m.a) * MIR_HALF; return [m.x - dx, m.y - dy, m.x + dx, m.y + dy]; }
function placeMirror() {                                        // 放在你和公爵的正中間
  const x = clamp((cx() + pcx()) / 2, 260, VW - 260);
  boss.mirror = { x, y: GROUND - MIR_HALF, a: PI / 2, st: 'form', t: .7, crack: 0 };
  tone(880, .5, 'sine', .06, .5); tone(1320, .6, 'sine', .04, .3);
}
function breakMirror() {
  const m = boss.mirror; if (!m || m.st !== 'on') return;
  m.st = 'break'; m.t = .6;
  const [x0, y0, x1, y1] = mirEnds(m);
  for (let i = 0; i < 26; i++) { const u = rand(0, 1); parts.push({ shard: true, x: x0 + (x1 - x0) * u, y: y0 + (y1 - y0) * u, vx: rand(-320, 320), vy: rand(-380, 60), grav: 1, rot: rand(0, 6), vr: rand(-14, 14), life: rand(.7, 1.2), max: 1.2, c: GLASS, r: rand(3, 7) }); }
  SFX.shatter(); noiseBurst(.4, .25, 2600); tone(2400, .25, 'triangle', .07, -.6); shake = Math.max(shake, 14);
  // 鏡子反噬：公爵失去平衡跪下（大破綻）＋受傷
  const b = boss;
  b.airborne = false; b.y = GROUND - b.h; b.vx = 0;
  damageBoss(15, { x: cx() - 10, y: b.y + 40, w: 20, h: 20 }, true);
  if (b.st !== 'dead' && b.st !== 'roar') setBoss('stagger', P2() ? 2.6 : 3.2);
  b.mirCd = P2() ? 5 : 6.5; b.count = 0;
  hazards = hazards.filter(h => h.type !== 'orb');
}

// ---------------------------------------------------------------------
// 出招
// ---------------------------------------------------------------------
function faceP() { boss.face = pcx() > cx() ? 1 : -1; }
function pickAttack() {
  const b = boss;
  if (!b.mirror && b.mirCd <= 0) return 'mirror';
  if (mirOn() && b.count >= ORB_EVERY() && !hazards.some(h => h.type === 'orb')) return 'orb';
  const d = Math.abs(pcx() - cx());
  let list = ['slash', 'lunge', 'cleave', 'spear', 'slash'];
  if (d > 520) list = ['lunge', 'spear', 'cleave'];             // 離很遠：用衝過來或丟的
  list = list.filter(a => a !== b.last);
  const a = list[Math.floor(rand(0, list.length))]; b.last = a; return a;
}
function startAttack(a = pickAttack()) {
  const b = boss; b.move = a; faceP();
  b.combo = P2() && a === 'slash' ? 1 : 0;                      // 第二階段：橫斬會接第二刀
  setBoss('tele_' + a, W1[a] * K());
}
function afterAttack(rec = .5) {
  const b = boss;
  if (b.move !== 'mirror' && b.move !== 'orb') b.count++;
  setBoss('recover', rec * K());
}

// 劍：sa＝面向的方向為 0、往下是正、往上是負（弧度）
function swordDir(b = boss) { const a = b.face > 0 ? b.sa : PI - b.sa; return [Math.cos(a), Math.sin(a)]; }
function handPos(b = boss) {
  const top = b.y + b.crouch * 30, [dx, dy] = swordDir(b);
  const sx = b.x + b.w / 2 + b.face * (10 - b.pull * 46), sy = top + 62;
  return [sx + dx * ARM, sy + dy * ARM];
}
function bladeSeg(b = boss) { const [hx, hy] = handPos(b), [dx, dy] = swordDir(b); return [hx, hy, hx + dx * BLADE, hy + dy * BLADE]; }

// 近戰攻擊的判定（膠囊形：線段＋半徑）；鏡子另一邊的投影也照鏡像算一份
function strikes() {
  const b = boss, out = [];
  if (b.st === 'slash' || b.st === 'slash2' || b.st === 'lunge' || b.st === 'cleave') { const [x0, y0, x1, y1] = bladeSeg(b); out.push([x0, y0, x1, y1, 14]); }
  if (b.st === 'cleave' && b.t < b.tMax * .5) out.push([cx() - 120, GROUND - 14, cx() + 120, GROUND - 14, 18]);   // 劈到地上：兩邊一小段衝擊
  return out;
}
function segRectDist(x0, y0, x1, y1, r) {                       // 線段到方塊的距離（取樣幾個點，夠準就好）
  let best = 1e9;
  for (let i = 0; i <= 10; i++) { const u = i / 10, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u;
    const qx = clamp(x, r.x, r.x + r.w), qy = clamp(y, r.y, r.y + r.h); best = Math.min(best, Math.hypot(x - qx, y - qy)); }
  return best;
}
function checkStrikes() {
  const b = boss, p = player, S = strikes(); if (!S.length) return;
  for (const [x0, y0, x1, y1, r] of S) {
    if (!b.hitR && segRectDist(x0, y0, x1, y1, p) <= r) { b.hitR = true; hurtPlayer(1, (x0 + x1) / 2); }
    if (mirOn() && !b.hitM) {                                   // 鏡子投影過去的那一劍
      const [a0, a1] = reflect(x0, y0), [c0, c1] = reflect(x1, y1);
      if (segRectDist(a0, a1, c0, c1, p) <= r) { b.hitM = true; hurtPlayer(1, (a0 + c0) / 2); }
    }
  }
}

// ---------------------------------------------------------------------
// 每一幀
// ---------------------------------------------------------------------
function update(dt) {
  const b = boss, p = player;
  b.flash -= dt; b.t -= dt; b.mirCd -= dt;
  const k = b.tMax ? clamp(1 - b.t / b.tMax, 0, 1) : 1, e = k * k * (3 - 2 * k);
  const ease = (v, to, s = 10) => v + (to - v) * Math.min(1, dt * s);
  // 鏡子：浮現 → 出現；第二階段跟著你轉
  const m = b.mirror;
  if (m) {
    m.t -= dt;
    if (m.st === 'form' && m.t <= 0) { m.st = 'on'; tone(1600, .2, 'sine', .05, .4); }
    if (m.st === 'on' && P2()) {
      const tgt = PI / 2 + clamp((pcx() - m.x) / 520, -1, 1) * .55 + clamp((GROUND - (p.y + p.h)) / 320, 0, 1) * .3 * Math.sign(pcx() - m.x || 1);
      m.a += clamp(tgt - m.a, -1.1 * dt, 1.1 * dt);             // 慢慢轉過去（不會瞬間轉）
    }
    if (m.st === 'break' && m.t <= 0) b.mirror = null;
  }
  // 姿勢的目標值（每個狀態設定，下面慢慢靠過去）
  let sa = .9, pull = 0, crouch = 0, raise = 0, spearK = 0, orbK = 0;
  switch (b.st) {
    case 'intro': if (b.t <= 0) setBoss('idle', .4); break;
    case 'idle': case 'walk': {
      const d = pcx() - cx(), far = Math.abs(d) > 230;
      faceP(); b.walkPh += dt * (far ? 7 : 0);
      if (far) b.x += Math.sign(d) * 165 * dt;
      if (b.t <= 0) startAttack();
      break;
    }
    case 'recover': if (b.t <= 0) setBoss('idle', (P2() ? .35 : .55) + rand(0, .3)); break;
    case 'roar': raise = 1; sa = -1.4; if (b.t <= 0) { b.mirCd = 0; setBoss('idle', .3); } break;
    case 'stagger': crouch = 1; sa = 1.45; break;
    // ---- 鏡刃橫斬 ----
    case 'tele_slash': sa = -2.2; crouch = .3; if (b.t <= 0) { b.hitR = b.hitM = false; setBoss('slash', .22); SFX.swing && SFX.swing(); } break;
    case 'slash': b.sa = -2.2 + 3.3 * e; sa = b.sa; crouch = .2; b.x += b.face * 120 * dt; checkStrikes();
      if (b.t <= 0) { if (b.combo > 0) { b.combo--; b.hitR = b.hitM = false; setBoss('slash2', .24); } else afterAttack(.5); } break;
    case 'slash2': b.sa = 1.1 - 3.0 * e; sa = b.sa; crouch = .2; b.x += b.face * 100 * dt; checkStrikes(); if (b.t <= 0) afterAttack(.55); break;
    // ---- 突刺 ----
    case 'tele_lunge': sa = 0; pull = 1; crouch = .55; if (b.t <= 0) { b.hitR = b.hitM = false; setBoss('lunge', .32); noiseBurst(.15, .12, 1500); } break;
    case 'lunge': sa = 0; pull = -.4; crouch = .4; b.x += b.face * 1300 * dt; checkStrikes(); if (b.t <= 0) afterAttack(.55); break;
    // ---- 跳斬 ----
    case 'tele_cleave': sa = -1.5; crouch = .7; if (b.t <= 0) { b.leapTo = clamp(pcx(), 80, VW - 80); b.vy = -1250; b.airborne = true; setBoss('leap', 2); } break;
    case 'leap': sa = -1.5; crouch = 0; {
      b.vy += 2600 * dt; b.y += b.vy * dt; b.x += (b.leapTo - cx()) * Math.min(1, dt * 3.2);
      if (b.vy > 0 && b.y + b.h >= GROUND) { b.y = GROUND - b.h; b.vy = 0; b.airborne = false; b.hitR = b.hitM = false; setBoss('cleave', .2); shake = Math.max(shake, 12); dust(cx() + b.face * 80, GROUND, 10); SFX.slam(); }
    } break;
    case 'cleave': b.sa = -1.5 + 2.95 * Math.min(1, k * 2.5); sa = b.sa; crouch = .5; checkStrikes(); if (b.t <= 0) afterAttack(.7); break;
    // ---- 鏡槍（遠程：投影只做動作）----
    case 'tele_spear': raise = 1; spearK = k; if (b.t <= 0) { throwSpear(); setBoss('spear_go', .25); } break;
    case 'spear_go': raise = 1 - k; if (b.t <= 0) afterAttack(.45); break;
    // ---- 追光彈（遠程）----
    case 'tele_orb': orbK = k; raise = .5; if (b.t <= 0) { fireOrb(); setBoss('orb_go', .3); } break;
    case 'orb_go': if (b.t <= 0) afterAttack(.5); break;
    // ---- 放鏡子 ----
    case 'tele_mirror': raise = 1; sa = -1.3; if (b.t <= 0) { placeMirror(); setBoss('mirror_go', .5); } break;
    case 'mirror_go': raise = 1 - k; if (b.t <= 0) { b.move = 'mirror'; afterAttack(.3); } break;
    case 'dead': crouch = 1; sa = 1.45; break;
  }
  if (b.st === 'stagger' && b.t <= 0) setBoss('idle', .4);
  if (!/^(slash|slash2|cleave)$/.test(b.st)) b.sa = ease(b.sa, sa, 12);
  b.pull = ease(b.pull, pull, 12); b.crouch = ease(b.crouch, crouch, 10); b.raise = ease(b.raise, raise, 10);
  b.spearK = b.st === 'tele_spear' ? spearK : ease(b.spearK, 0, 14); b.orbK = b.st === 'tele_orb' ? orbK : ease(b.orbK, 0, 14);
  b.x = clamp(b.x, 10, VW - 10 - b.w);
  if (!b.airborne) b.y = GROUND - b.h;
}
function throwSpear() {
  const b = boss, [sx, sy] = [cx() - b.face * 6, b.y - 46];
  const a = Math.atan2(pcy() - sy, pcx() - sx), v = P2() ? 1050 : 900;
  hazards.push({ type: 'spear', x: sx, y: sy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a });
  noiseBurst(.18, .12, 2000); tone(700, .15, 'triangle', .05, -.4);
}
function fireOrb() {
  const b = boss, [hx, hy] = orbHand(b);
  hazards.push({ type: 'orb', x: hx, y: hy, vx: b.face * 120, vy: -60, life: P2() ? 8 : 9, ph: 0 });
  tone(500, .4, 'sine', .07, .8);
}
function orbHand(b = boss) { return [b.x + b.w / 2 + b.face * (40 + 20 * b.orbK), b.y + 80 + b.crouch * 30]; }

// ---------------------------------------------------------------------
// 攻擊物：鏡槍、追光彈
// ---------------------------------------------------------------------
function hzBox(h) {
  if (h.type === 'spear') return { x: h.x - 16, y: h.y - 16, w: 32, h: 32 };
  if (h.type === 'orb') return { x: h.x - 20, y: h.y - 20, w: 40, h: 40 };
  return null;
}
function segPointDist(x0, y0, x1, y1, px, py) {
  const dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy || 1, u = clamp(((px - x0) * dx + (py - y0) * dy) / L, 0, 1);
  return Math.hypot(px - (x0 + dx * u), py - (y0 + dy * u));
}
function updateHazards(dt) {
  for (const h of hazards) {
    if (h.type === 'spear') {
      h.x += h.vx * dt; h.y += h.vy * dt;
      if (h.y > GROUND - 6) { h.dead = true; spark(h.x, GROUND - 4, 12, GLASS, 500, .9, -PI / 2); SFX.shatter(); }
      if (h.x < -80 || h.x > VW + 80 || h.y < -200) h.dead = true;
    } else if (h.type === 'orb') {                            // 追光彈：慢慢轉向你（轉得不快，可以繞著它走）
      h.life -= dt; h.ph += dt;
      const sp = P2() ? 300 : 260, turn = P2() ? 2.4 : 2.0;
      const want = Math.atan2(pcy() - h.y, pcx() - h.x), cur = Math.atan2(h.vy, h.vx);
      let d = want - cur; while (d > PI) d -= TAU; while (d < -PI) d += TAU;
      const na = cur + clamp(d, -turn * dt, turn * dt), s = Math.min(sp, Math.hypot(h.vx, h.vy) + 400 * dt);
      h.vx = Math.cos(na) * s; h.vy = Math.sin(na) * s; h.x += h.vx * dt; h.y += h.vy * dt;
      h.y = Math.min(h.y, GROUND - 22);
      if (Math.random() < dt * 30) parts.push({ x: h.x + rand(-6, 6), y: h.y + rand(-6, 6), vx: -h.vx * .2, vy: -h.vy * .2, life: .35, max: .35, c: VIO, r: rand(2, 4) });
      // 撞到鏡子 → 鏡子碎掉
      if (mirOn()) { const [x0, y0, x1, y1] = mirEnds(); if (segPointDist(x0, y0, x1, y1, h.x, h.y) < 22) { h.dead = true; breakMirror(); continue; } }
      if (h.life <= 0) { h.dead = true; spark(h.x, h.y, 10, VIO, 300, PI); }
    }
    const box = hzBox(h);
    if (box && !h.dead && overlap(player, box)) { hurtPlayer(1, h.x); h.dead = true; spark(h.x, h.y, 10, h.type === 'orb' ? VIO : GLASS, 400, PI); }
  }
  hazards = hazards.filter(h => !h.dead);
}
function slashHazards(hb) {                                     // 鏡槍可以用武器打碎（追光彈打不掉：要引去撞鏡子）
  for (const h of hazards) if (h.type === 'spear' && !h.dead && overlap(hb, hzBox(h))) { h.dead = true; spark(h.x, h.y, 12, GLASS, 450, PI); SFX.shatter(); }
}
function onDamage(b) {
  if (b.phase === 1 && b.hp <= HP / 2) {
    b.phase = 2; hazards = []; b.airborne = false; b.y = GROUND - b.h; b.count = 0;
    setBoss('roar', 1.6); SFX.roar();
    if (b.mirror && b.mirror.st === 'on') b.mirror.a = PI / 2;
  }
}

// ---------------------------------------------------------------------
// 畫
// ---------------------------------------------------------------------
function drawDuke(b, ghost) {
  const white = !ghost && b.flash > 0, x = b.x + b.w / 2, f = b.face, top = b.y + b.crouch * 30, feet = b.y + b.h;
  const col = (c, a = 1) => white ? `rgba(255,255,255,${a})` : `rgba(${c},${a})`;
  // 長大衣（下襬左右飄）
  const sway = Math.sin(b.walkPh) * 6;
  g.fillStyle = white ? '#fff' : '#4b3f7a';
  g.beginPath(); g.moveTo(x - 20, top + 54); g.lineTo(x + 20, top + 54); g.lineTo(x + 36 + sway - f * 6, feet - 4); g.lineTo(x - 36 + sway - f * 6, feet - 4); g.closePath(); g.fill();
  g.fillStyle = white ? '#fff' : '#2c2550';                      // 大衣中間的開口（看得到腿）
  g.beginPath(); g.moveTo(x - 4, top + 96); g.lineTo(x + 4, top + 96); g.lineTo(x + 14 + sway, feet - 4); g.lineTo(x - 14 + sway, feet - 4); g.closePath(); g.fill();
  g.strokeStyle = col(SILVER, .9); g.lineWidth = 2;
  g.beginPath(); g.moveTo(x - 36 + sway - f * 6, feet - 4); g.lineTo(x + 36 + sway - f * 6, feet - 4); g.stroke();
  // 腳
  g.fillStyle = white ? '#fff' : '#1c1830';
  g.fillRect(x - 12 + sway * .5, feet - 8, 10, 8); g.fillRect(x + 3 + sway * .5, feet - 8, 10, 8);
  // 身體＋肩甲
  g.fillStyle = white ? '#fff' : '#5c4f96';
  g.beginPath(); g.moveTo(x - 22, top + 30); g.lineTo(x + 22, top + 30); g.lineTo(x + 18, top + 70); g.lineTo(x - 18, top + 70); g.closePath(); g.fill();
  g.fillStyle = col(SILVER);
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + s * 14, top + 26); g.lineTo(x + s * 34, top + 32); g.lineTo(x + s * 26, top + 46); g.closePath(); g.fill(); }
  g.fillStyle = col(VIO); g.beginPath(); g.moveTo(x, top + 40); g.lineTo(x + 6, top + 50); g.lineTo(x, top + 60); g.lineTo(x - 6, top + 50); g.closePath(); g.fill();   // 胸口的鏡晶
  // 左手（沒拿劍的那隻）：舉高放鏡槍／放鏡子、往前伸放光球
  const lsx = x - f * 22, lsy = top + 34;
  const lhx = lsx + f * (b.orbK * 50 - 8) - f * b.raise * 4, lhy = lsy + 34 - b.raise * 74;
  g.strokeStyle = white ? '#fff' : '#5c4f96'; g.lineWidth = 9; g.lineCap = 'round';
  g.beginPath(); g.moveTo(lsx, lsy); g.lineTo(lhx, lhy); g.stroke();
  g.fillStyle = col(SILVER); g.beginPath(); g.arc(lhx, lhy, 5, 0, TAU); g.fill();
  if (b.orbK > .02) {                                           // 手心的光球越來越大
    const [ox, oy] = orbHand(b), r = 6 + 16 * b.orbK;
    const gr = g.createRadialGradient(ox, oy, 0, ox, oy, r * 1.8); gr.addColorStop(0, `rgba(${CORE},1)`); gr.addColorStop(.5, `rgba(${VIO},.8)`); gr.addColorStop(1, `rgba(${VIO},0)`);
    g.fillStyle = gr; g.beginPath(); g.arc(ox, oy, r * 1.8, 0, TAU); g.fill();
  }
  if (b.spearK > .02) {                                         // 頭上慢慢長出玻璃長槍
    const L = 130 * b.spearK, sy = b.y - 46, sx = x - f * 6;
    g.save(); g.translate(sx, sy); g.rotate(f > 0 ? 0 : PI);
    g.fillStyle = `rgba(${GLASS},${.5 + .5 * b.spearK})`; g.beginPath(); g.moveTo(-L / 2, 0); g.lineTo(L / 2 - 18, -6); g.lineTo(L / 2, 0); g.lineTo(L / 2 - 18, 6); g.closePath(); g.fill();
    g.strokeStyle = `rgba(255,255,255,${b.spearK})`; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-L / 2, 0); g.lineTo(L / 2, 0); g.stroke();
    g.restore();
  }
  // 頭：多面水晶＋玻璃碎片王冠
  const hy = top + 14;
  g.fillStyle = white ? '#fff' : '#d9e2ff';
  g.beginPath(); g.moveTo(x, hy - 20); g.lineTo(x + 14, hy - 6); g.lineTo(x + 10, hy + 14); g.lineTo(x - 10, hy + 14); g.lineTo(x - 14, hy - 6); g.closePath(); g.fill();
  g.strokeStyle = col('140,150,200', .8); g.lineWidth = 1; g.beginPath(); g.moveTo(x, hy - 20); g.lineTo(x + f * 3, hy + 14); g.moveTo(x - 14, hy - 6); g.lineTo(x + 14, hy - 6); g.stroke();
  g.fillStyle = col(VIO); g.fillRect(x + f * 2 - 6, hy - 1, 12, 3);   // 發光的眼縫
  g.fillStyle = col(GLASS);
  for (const [dx, h] of [[-12, 12], [-5, 18], [3, 22], [10, 14]]) { g.beginPath(); g.moveTo(x + dx - 3, hy - 16); g.lineTo(x + dx, hy - 16 - h); g.lineTo(x + dx + 3, hy - 16); g.closePath(); g.fill(); }
  // 右手＋玻璃長劍
  const ssx = x + f * (10 - b.pull * 46), ssy = top + 62 - 30, [hx, hy2] = handPos(b), [dx, dy] = swordDir(b);
  g.strokeStyle = white ? '#fff' : '#5c4f96'; g.lineWidth = 9;
  g.beginPath(); g.moveTo(x + f * 16, top + 34); g.lineTo(hx, hy2); g.stroke();
  const tx = hx + dx * BLADE, ty = hy2 + dy * BLADE, nx = -dy, ny = dx;
  g.fillStyle = white ? '#fff' : `rgba(${GLASS},.85)`;
  g.beginPath(); g.moveTo(hx + nx * 6, hy2 + ny * 6); g.lineTo(tx - dx * 20 + nx * 5, ty - dy * 20 + ny * 5); g.lineTo(tx, ty); g.lineTo(tx - dx * 20 - nx * 5, ty - dy * 20 - ny * 5); g.lineTo(hx - nx * 6, hy2 - ny * 6); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(hx, hy2); g.lineTo(tx, ty); g.stroke();
  g.fillStyle = col(SILVER); g.fillRect(hx - nx * 12 - 2, hy2 - ny * 12 - 2, 4, 4); g.beginPath(); g.moveTo(hx - nx * 13, hy2 - ny * 13); g.lineTo(hx + nx * 13, hy2 + ny * 13); g.lineWidth = 4; g.strokeStyle = col(SILVER); g.stroke();
  // 揮劍的殘影（劍刃掃過的地方）
  if (!ghost && /^(slash|slash2|cleave|lunge)$/.test(b.st)) { g.strokeStyle = `rgba(${GLASS},.35)`; g.lineWidth = 20; g.beginPath(); g.moveTo(hx + dx * 40, hy2 + dy * 40); g.lineTo(tx, ty); g.stroke(); }
  if (b.st === 'stagger') {                                     // 跪下：頭上冒碎片光
    for (let i = 0; i < 3; i++) { const a = timer * 4 + i * 2.1; g.fillStyle = `rgba(${GLASS},.8)`; g.fillRect(x + Math.cos(a) * 22 - 2, top - 26 + Math.sin(a) * 6, 4, 4); }
  }
}
// 鏡像：把畫好的東西整個對鏡子翻過去（畫在另一張畫布，再半透明、偏冷色貼回來）
const mirCv = document.createElement('canvas'), mirG = mirCv.getContext('2d');
function drawReflected(fn, alpha, tintCol) {
  const m = boss.mirror;
  if (mirCv.width !== cv.width || mirCv.height !== cv.height) { mirCv.width = cv.width; mirCv.height = cv.height; }
  const M = g.getTransform();
  mirG.setTransform(1, 0, 0, 1, 0, 0); mirG.clearRect(0, 0, mirCv.width, mirCv.height); mirG.setTransform(M);
  const c2 = Math.cos(2 * m.a), s2 = Math.sin(2 * m.a);
  mirG.translate(m.x, m.y); mirG.transform(c2, s2, s2, -c2, 0, 0); mirG.translate(-m.x, -m.y);
  const g0 = g; g = mirG;
  try { fn(); } finally { g = g0; }
  mirG.setTransform(1, 0, 0, 1, 0, 0); mirG.globalCompositeOperation = 'source-atop'; mirG.fillStyle = `rgba(${tintCol},.35)`; mirG.fillRect(0, 0, mirCv.width, mirCv.height); mirG.globalCompositeOperation = 'source-over';
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = alpha; g.drawImage(mirCv, 0, 0); g.restore();
}
function drawMirror() {
  const m = boss.mirror; if (!m) return;
  const [x0, y0, x1, y1] = mirEnds(m), form = m.st === 'form' ? 1 - m.t / .7 : 1, br = m.st === 'break' ? m.t / .6 : 1;
  g.save(); g.translate(m.x, m.y); g.rotate(m.a - PI / 2);
  const H = MIR_H * (m.st === 'form' ? .4 + .6 * form : 1), w = 16;
  if (m.st !== 'break') {
    const gr = g.createLinearGradient(-w, 0, w, 0);
    gr.addColorStop(0, `rgba(${GLASS},${.15 * form})`); gr.addColorStop(.5, `rgba(235,245,255,${.55 * form})`); gr.addColorStop(1, `rgba(${GLASS},${.15 * form})`);
    g.fillStyle = gr; g.fillRect(-w / 2, -H / 2, w, H);
    const sh = ((timer * .6) % 1) * H - H / 2;                    // 一道光從上往下滑過鏡面
    g.fillStyle = `rgba(255,255,255,${.6 * form})`; g.fillRect(-w / 2, sh, w, 10);
    g.strokeStyle = `rgba(${SILVER},${form})`; g.lineWidth = 3; g.strokeRect(-w / 2 - 2, -H / 2 - 2, w + 4, H + 4);
    g.fillStyle = `rgba(${VIO},${form})`; for (const s of [-1, 1]) { g.beginPath(); g.arc(0, s * (H / 2 + 6), 6, 0, TAU); g.fill(); }
  } else {                                                      // 碎掉：裂痕＋慢慢消失
    g.strokeStyle = `rgba(255,255,255,${br})`; g.lineWidth = 2;
    for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(0, -H / 2 + i * H / 7); g.lineTo((i % 2 ? 1 : -1) * 10, -H / 2 + (i + .6) * H / 7); g.stroke(); }
  }
  g.restore();
}
function draw() { drawDuke(boss, false); }
// 鏡子和投影畫在「攻擊物」這層（在公爵前面畫）：前搖的後仰、外框只套在公爵本體，鏡子不會跟著歪
function drawMirrorWorld() {
  const b = boss, m = b.mirror;
  drawMirror();
  if (m && m.st === 'on') {
    // 鏡子另一邊：公爵的投影（前搖時身後也有紅光）、主角的投影
    if (isTele(b)) { const [rx, ry] = reflect(cx(), b.y + b.h / 2), kk = teleK(b), gr = g.createRadialGradient(rx, ry, 10, rx, ry, 130);
      gr.addColorStop(0, `rgba(255,80,60,${.25 + .35 * kk})`); gr.addColorStop(1, 'rgba(255,80,60,0)'); g.fillStyle = gr; g.beginPath(); g.arc(rx, ry, 130, 0, TAU); g.fill(); }
    drawReflected(() => drawDuke(b, true), .62, GLASS);
    if (player && player.J) drawReflected(() => drawPlayer(), .4, GLASS);
  }
}
function drawHazards() {
  drawMirrorWorld();
  for (const h of hazards) {
    if (h.type === 'spear') {
      g.save(); g.translate(h.x, h.y); g.rotate(h.a);
      g.fillStyle = `rgba(${GLASS},.9)`; g.beginPath(); g.moveTo(-70, 0); g.lineTo(46, -7); g.lineTo(66, 0); g.lineTo(46, 7); g.closePath(); g.fill();
      g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-70, 0); g.lineTo(66, 0); g.stroke();
      g.restore();
    } else if (h.type === 'orb') {
      const pulse = 1 + .12 * Math.sin(h.ph * 10), r = 18 * pulse, fade = Math.min(1, h.life / .6);
      const gr = g.createRadialGradient(h.x, h.y, 0, h.x, h.y, r * 2.4);
      gr.addColorStop(0, `rgba(${CORE},${fade})`); gr.addColorStop(.35, `rgba(${VIO},${.85 * fade})`); gr.addColorStop(1, `rgba(${VIO},0)`);
      g.fillStyle = gr; g.beginPath(); g.arc(h.x, h.y, r * 2.4, 0, TAU); g.fill();
      g.strokeStyle = `rgba(255,255,255,${.7 * fade})`; g.lineWidth = 2;   // 外面一圈轉動的光環（看得出往哪飛）
      g.beginPath(); g.arc(h.x, h.y, r * 1.3, h.ph * 6, h.ph * 6 + 4); g.stroke();
    }
  }
}
function paintBG(c) {                                           // 鏡之迴廊：深紫色大廳，兩邊一排高高的鏡框
  let gr = c.createLinearGradient(0, 0, 0, GROUND);
  gr.addColorStop(0, '#120f26'); gr.addColorStop(1, '#2a2350');
  c.fillStyle = gr; c.fillRect(0, 0, VW, VH);
  for (let i = 0; i < 7; i++) {
    const x = 60 + i * 215, w = 120, top = 170, bot = GROUND - 30;
    c.fillStyle = 'rgba(160,170,230,.06)'; c.beginPath(); c.moveTo(x, bot); c.lineTo(x, top + 60); c.quadraticCurveTo(x + w / 2, top - 30, x + w, top + 60); c.lineTo(x + w, bot); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(200,205,240,.18)'; c.lineWidth = 3; c.stroke();
    c.fillStyle = 'rgba(255,255,255,.05)'; c.beginPath(); c.moveTo(x + 18, bot - 10); c.lineTo(x + 40, top + 50); c.lineTo(x + 52, top + 54); c.lineTo(x + 30, bot - 10); c.closePath(); c.fill();
  }
  gr = c.createLinearGradient(0, GROUND, 0, VH); gr.addColorStop(0, '#3a3168'); gr.addColorStop(1, '#151129');
  c.fillStyle = gr; c.fillRect(0, GROUND, VW, VH - GROUND);
  c.fillStyle = 'rgba(214,220,240,.6)'; c.fillRect(0, GROUND, VW, 2);
  c.strokeStyle = 'rgba(214,220,240,.12)'; c.lineWidth = 1;     // 會反光的地磚
  for (let x = 0; x < VW; x += 90) { c.beginPath(); c.moveTo(x, GROUND); c.lineTo(x - 40, VH); c.stroke(); }
}
function drawBack() {                                           // 空中慢慢飄的玻璃碎屑
  for (let i = 0; i < 30; i++) {
    const y = (i * 97 + timer * (10 + i % 5 * 4)) % VH, x = (i * 211.7) % VW + Math.sin(timer * .5 + i) * 14;
    g.fillStyle = `rgba(${GLASS},${.12 + (i % 4) * .06})`; g.fillRect(x, y, 2, 3);
  }
}

BOSSES['mirror-duke'] = {
  name: '鏡淵公爵', name2: '鏡淵公爵・逆光',
  create, update, updateHazards, draw, drawHazards, hzBox, onDamage, slashHazards,
  paintBG, drawBack, noSnow: true, band: ['#3a3168', '#151129'],
  status: b => b.st === 'stagger' ? '破綻！' : '',
  debug: { go: a => { if (a === 'mirror') { boss.mirror = null; boss.mirCd = 0; } startAttack(a); } },
  hint: b => b.phase === 2
    ? '提示：鏡子會跟著你轉，投影會從斜的方向砍過來；追光彈會飛得比較快，提早繞到鏡子另一邊'
    : '提示：公爵揮劍時，鏡子另一邊的投影也會揮（有傷害）；丟東西的動作投影只會做樣子。把追光彈引去撞鏡子，鏡子就會碎'
};
})();
