// =====================================================================
// Boss：劍鬼・朧月（blade-demon）
// 拿刀的劍士。比霜之巨像小、快，很多招會瞬移，打法偏向「看清楚再躲」
//
// 招式（每一招都有前搖：頭上「！招式名」＋準備動作；出完都有後搖：頭上「…」）
//   1. 瞬影・五連劍氣：瞬移到幾個位置（會先在目的地出現紅色記號），每到一個位置朝主角射出扇形五道劍氣
//   2. 疾風連突：連續衝刺好幾段，每一段衝之前會先畫出紅色路線
//   3. 居合・一閃：一條紅線橫過整個場地，亮到最滿時變成全螢幕的一刀 → 跳過去或站到樓層上
//   4. 見切：架刀擋格。這時候打它會被彈開並立刻反擊 → 不要出手，等它自己收招
//   5. 落櫻劍雨（第二階段才有）：天上掉下一排劍，地上會先出現紅圈
// 血量剩一半進入第二階段「覺醒」：動作變快、瞬移次數和衝刺段數變多、居合變成兩刀
// =====================================================================
(() => {
const S = 2.5;                                   // 用主角的火柴人骨架放大 2.5 倍來畫
const RED = '255,70,90', WHITE = '255,255,255';
const NAME = { tele: '瞬影・五連劍氣', dash: '疾風連突', iai: '居合・一閃', guard: '見切', rain: '落櫻劍雨' };
const WINDUP = { tele: .8, dash: .9, iai: 1.1, guard: .35, rain: .8 };

// ---- 劍鬼自己的姿勢（角度規則和主角一樣：0 朝下、π/2 朝前、π 朝上） ----
const BP = {
  idle: pose({ t: PI - .18, aU: .7, aL: 1.25, sw: 1.75, bU: -.3, bL: .2, lT: .35, lS: .05, rT: -.3, rS: -.15 }),
  aim: POSES.casta,
  dashA: POSES.n4a, dashB: POSES.n4b,
  iaiA: pose({ hx: -2, hy: -20, t: PI - .55, aU: .35, aL: -.55, sw: -2.3, bU: .5, bL: .1, lT: 1.0, lS: .15, rT: -.8, rS: -1.3 }),
  iaiB: POSES.n3c,
  guard: pose({ t: PI - .05, aU: 1.15, aL: 2.35, sw: 3.05, bU: 1.0, bL: 2.2, lT: .45, lS: .1, rT: -.35, rS: -.2 }),
  slash: POSES.n1b,
  rain: POSES.aira,
  tired: pose({ hy: -24, t: PI - .4, aU: .25, aL: .1, sw: .15, bU: -.1, bL: .3, lT: .5, lS: .15, rT: -.25, rS: -.35 }),
  dead: pose({ hy: -15, t: PI - .7, aU: .1, aL: 0, sw: .05, bU: .2, bL: .4, lT: 1.5, lS: -.1, rT: -.3, rS: -1.6 })
};

function create() {
  return { x: 1100, y: GROUND - 150, w: 60, h: 150, vx: 0, vy: 0, face: -1, hp: 75, maxHp: 75, phase: 1,
    st: 'intro', t: 1.2, tMax: 1.2, flash: 0, last: '', shakeX: 0, alpha: 1, pose: Object.assign({}, BP.idle), ph: 0 };
}
const P2 = () => boss.phase === 2;
const sp = () => P2() ? .8 : 1;                   // 第二階段所有前搖、間隔 ×0.8
const cx = () => boss.x + boss.w / 2, cy = () => boss.y + boss.h * .45;
const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2;
function faceP() { boss.face = pcx() > cx() ? 1 : -1; }
function moveTo(x, footY) { boss.x = clamp(x - boss.w / 2, 10, VW - 10 - boss.w); boss.y = Math.min(footY, GROUND) - boss.h; }
function pickAttack() {
  const list = (P2() ? ['tele', 'dash', 'iai', 'guard', 'rain', 'dash'] : ['tele', 'dash', 'iai', 'guard']).filter(a => a !== boss.last);
  const a = list[Math.floor(Math.random() * list.length)]; boss.last = a; return a;
}
function recover(t) { setBoss('recover', t * (P2() ? .85 : 1)); }
const fx = o => hazards.push(Object.assign({ fx: true, life: o.max }, o));   // 只是特效、不會傷人的東西也放進 hazards 一起畫

// ---------------------------------------------------------------------
// 動作
// ---------------------------------------------------------------------
function update(dt) {
  const b = boss, p = player;
  b.flash -= dt; b.t -= dt; b.ph += dt; b.shakeX = 0;
  let target = BP.idle;
  if (b.st.startsWith('tele_') && b.st !== 'tele_out' || b.st === 'windup' && b.next === 'tele') target = BP.aim;

  switch (b.st) {
    case 'intro': target = BP.guard; if (b.t <= 0) setBoss('idle', .5); break;
    case 'idle': faceP(); if (b.t <= 0) setBoss('walk', rand(.5, 1)); break;
    case 'walk': {
      faceP(); const d = pcx() - cx();
      if (Math.abs(d) > 260) { b.x += Math.sign(d) * (P2() ? 170 : 130) * dt; target = runPose(b.ph * 9, .6); }
      if (b.t <= 0) { b.next = pickAttack(); setBoss('windup', WINDUP[b.next] * sp()); }
      break;
    }
    // ---- 前搖：頭上「！招式名」、身體發紅光，接著進入各招 ----
    case 'windup':
      faceP(); b.shakeX = Math.sin(b.ph * 70) * 1.5;
      target = { tele: BP.aim, dash: BP.dashA, iai: BP.iaiA, guard: BP.guard, rain: BP.rain }[b.next];
      if (b.next === 'iai' && !b.iaiSet) { b.iaiSet = true; iaiLines(); }
      if (b.t <= 0) startAttack(b.next);
      break;

    // ---- 1. 瞬影・五連劍氣 ----
    case 'tele_mark':                                       // 目的地先出現紅色記號，本體淡出
      b.alpha = Math.max(0, b.t / b.tMax); target = BP.aim;
      if (b.t <= 0) { moveTo(b.tx, b.ty); b.alpha = 1; faceP(); burst(cx(), cy(), 10); SFX.blink(); setBoss('tele_aim', .42 * sp()); }
      break;
    case 'tele_aim':                                        // 五條瞄準線 → 射出
      faceP(); target = BP.aim;
      if (!b.aimA) b.aimA = Math.atan2(pcy() - cy(), pcx() - cx());
      if (b.t <= 0) { fireQi(b.aimA); b.aimA = null; b.left--; if (b.left > 0) nextTele(); else { b.fall = true; recover(1.2); } }
      break;

    // ---- 2. 疾風連突 ----
    case 'dash_aim':                                        // 紅色路線預告
      target = BP.dashA; b.shakeX = Math.sin(b.ph * 80) * 2;
      if (b.t <= 0) { setBoss('dash_go', 1); b.sx = cx(); b.sy = b.y + b.h; SFX.dash(); }
      break;
    case 'dash_go': {                                       // 高速衝向目標點，留下殘影、刀痕
      target = BP.dashB;
      const fx0 = cx(), fy0 = b.y + b.h, dx = b.dx - fx0, dy = b.dy - fy0, L = Math.hypot(dx, dy), v = (P2() ? 2300 : 1900) * dt;
      if (Math.random() < .9) fx({ type: 'ghost', x: b.x, y: b.y, face: b.face, pose: Object.assign({}, BP.dashB), max: .25 });
      if (L <= v) {
        moveTo(b.dx, b.dy);
        fx({ type: 'trail', x0: b.sx, y0: b.sy - 60, x1: b.dx, y1: b.dy - 60, max: .45 });
        spark(b.dx, b.dy - 60, 10, RED, 600, PI); flare(b.dx, b.dy - 60, 90, RED, .2); shake = Math.max(shake, 5);
        b.left--;
        if (b.left > 0) nextDash(); else { b.fall = true; recover(1.4); }
      } else { b.x += dx / L * v; b.y += dy / L * v; }
      break;
    }

    // ---- 3. 居合・一閃 ----
    case 'iai_wait':                                        // 等紅線亮滿
      target = BP.iaiA; b.shakeX = Math.sin(b.ph * 90) * 2;
      if (!hazards.some(h => h.type === 'iai' && h.warn > 0)) setBoss('iai_after', .25);
      break;
    case 'iai_after': target = BP.iaiB; if (b.t <= 0) recover(1.3); break;

    // ---- 4. 見切（擋格架式） ----
    case 'guard': target = BP.guard; faceP(); if (b.t <= 0) recover(.5); break;
    case 'counter_in':                                      // 被打到：瞬間繞到主角背後
      target = BP.dashA;
      if (b.t <= 0) { const side = player.face; moveTo(pcx() - side * 70, player.y + player.h); b.face = side; burst(cx(), cy(), 12); setBoss('counter_go', .16); b.hitDone = false; }
      break;
    case 'counter_go':                                      // 反擊的一刀
      target = BP.slash;
      if (!b.hitDone) {
        b.hitDone = true;
        const hb = { x: b.face > 0 ? b.x + b.w - 10 : b.x - 120, y: b.y + 20, w: 130, h: 120 };
        fx({ type: 'crescent', x: cx() + b.face * 30, y: b.y + 70, r: 110, a0: b.face > 0 ? -1.6 : PI + 1.6, a1: b.face > 0 ? 1.2 : PI - 1.2, max: .25 });
        if (overlap(player, hb)) hurtPlayer(1, cx());
        SFX.slash();
      }
      if (b.t <= 0) recover(.9);
      break;

    // ---- 5. 落櫻劍雨 ----
    case 'rain': target = BP.rain; if (b.t <= 0) recover(1.1); break;

    case 'recover':
      target = BP.tired;
      if ((Math.random() < dt * 10)) hazards.push({ fx: true, type: 'puff', x: cx() + rand(-20, 20), y: b.y + 30, vy: -50, life: .8, max: .8 });
      if (b.t <= 0) setBoss('idle', P2() ? .3 : .5);
      break;
    case 'stun': target = BP.tired; if (b.t <= 0) setBoss('idle', .4); break;   // 被凜的 3D 奧義打中後會暈一下
    case 'roar':                                            // 進入第二階段：紅色氣焰爆開
      target = BP.guard; b.shakeX = Math.sin(b.ph * 90) * 4; shake = Math.max(shake, 4);
      if (!b.sub) { b.sub = 1; for (let i = 0; i < 3; i++) ring(cx(), cy(), RED, i * .15); burst(cx(), cy(), 30); }
      if (b.t <= 0) setBoss('idle', .3);
      break;
    case 'dead': target = BP.dead; b.shakeX = Math.sin(b.ph * 60) * 2; break;
  }
  // 從空中落下（瞬移、衝刺結束後）
  const floating = ['tele_mark', 'tele_aim', 'dash_aim', 'dash_go', 'counter_in'].includes(b.st);
  if (!floating && b.y + b.h < GROUND) { b.vy += 2600 * dt; b.y = Math.min(GROUND - b.h, b.y + b.vy * dt); if (b.y + b.h >= GROUND) { b.vy = 0; dust(cx(), GROUND, 8); } } else if (!floating) b.vy = 0;
  // 姿勢：衝刺時直接套用（要很俐落），其他時候平滑過渡
  b.pose = b.st === 'dash_go' || b.st === 'counter_go' ? Object.assign({}, target) : lerpPose(b.pose, target, 1 - Math.exp(-dt * 18), true);
  // 身體碰撞：衝刺中碰到會受傷；平常碰到只會被推開
  const body = { x: b.x + 8, y: b.y + 20, w: b.w - 16, h: b.h - 20 };
  if (overlap(p, body)) {
    if (b.st === 'dash_go') hurtPlayer(1, cx());
    else if (!['dead', 'intro', 'tele_mark'].includes(b.st) && p.dashT <= 0 && b.alpha > .5) {
      if (pcx() < cx()) p.x = Math.min(p.x, body.x - p.w); else p.x = Math.max(p.x, body.x + body.w);
      p.x = clamp(p.x, 8, VW - 8 - p.w);
    }
  }
}
function startAttack(a) {
  const b = boss; b.iaiSet = false;
  if (a === 'tele') { b.left = P2() ? 3 : 2; nextTele(); }
  else if (a === 'dash') { b.left = P2() ? 5 : 3; nextDash(); }
  else if (a === 'iai') setBoss('iai_wait', 3);
  else if (a === 'guard') setBoss('guard', 1.7 * sp());
  else if (a === 'rain') { swordRain(); setBoss('rain', .4); }
}
function nextTele() {                                     // 找一個離主角 300～420 的位置（可以在空中或樓層上）
  const b = boss;
  for (let k = 0; k < 20; k++) {
    const a = rand(-PI, 0), d = rand(300, 420), x = clamp(pcx() + Math.cos(a) * d, 60, VW - 60), y = clamp(pcy() + Math.sin(a) * d * .6 + 60, 280, GROUND);
    if (Math.abs(x - cx()) > 150) { b.tx = x; b.ty = y; break; }
  }
  fx({ type: 'telemark', x: b.tx, y: b.ty - 70, max: .32 * sp() + .1 });
  setBoss('tele_mark', .3 * sp());
}
function nextDash() {                                     // 下一段衝刺的目標：主角現在的位置（再往前多衝一點）
  const b = boss, fx0 = cx(), fy0 = b.y + b.h;
  let tx = pcx(), ty = player.y + player.h;
  const dx = tx - fx0, dy = ty - fy0, L = Math.hypot(dx, dy) || 1;
  tx = clamp(tx + dx / L * 140, 40, VW - 40); ty = clamp(ty + dy / L * 60, 300, GROUND);
  b.dx = tx; b.dy = ty; b.face = tx > fx0 ? 1 : -1;
  fx({ type: 'dashline', x0: fx0, y0: fy0 - 60, x1: tx, y1: ty - 60, max: (P2() ? .2 : .3) + .05, warnT: P2() ? .2 : .3 });
  setBoss('dash_aim', P2() ? .2 : .3);
}
function fireQi(base) {                                   // 扇形五道劍氣
  const spd = P2() ? 430 : 350;                            // 比之前慢（原本 420／520）
  for (let i = 0; i < 5; i++) {
    const a = base + (i - 2) * .42;                          // 每道之間的角度從 0.26 拉開到 0.42，中間的空隙更好鑽
    hazards.push({ type: 'qi', x: cx(), y: cy(), vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, ang: a, life: 3, age: 0 });
  }
  flare(cx(), cy(), 100, RED, .2); SFX.slash(); shake = Math.max(shake, 3);
}
function iaiLines() {                                     // 居合：地面那條一定有；第二階段再加一條樓層高度的
  const lines = [GROUND - 26];
  if (P2()) lines.push(Math.random() < .5 ? 574 : 440);
  lines.forEach((y, i) => hazards.push({ type: 'iai', y, warn: 1.1 * sp() + .1 + i * .55, act: .14 }));
}
function swordRain() {
  const xs = [pcx()]; for (let i = 0; i < 7; i++) xs.push(rand(60, VW - 60));
  xs.forEach((x, i) => hazards.push({ type: 'rain', x, y: -80, vy: 0, warn: .8 + i * .1, landY: surfaceY(x), stuck: 0 }));
}
function burst(x, y, n) { spark(x, y, n, RED, 500, PI); for (let i = 0; i < n / 2; i++) glint(x + rand(-25, 25), y + rand(-40, 40), RED, rand(-60, 60), rand(-80, 0), .4); }

// 被打到時：擋格中＝彈開並反擊
function parry(b, dmg, hb) {
  if (b.st !== 'guard') return false;
  const x = clamp(hb.x + hb.w / 2, b.x, b.x + b.w), y = hb.y + hb.h / 2;
  flare(x, y, 140, WHITE, .25); spark(x, y, 20, '255,230,160', 800, PI); tone(1800, .18, 'square', .08, .5); tone(2400, .12, 'triangle', .06);
  texts.push({ x, y: y - 20, t: .8, m: .8, s: '見切！', col: '255,230,160' });
  hitstop = .12; shake = 8;
  player.vx = -player.face * 380; player.atk = null;
  setBoss('counter_in', .14);
  return true;
}
function onDamage(b) {
  if (b.hp <= b.maxHp / 2 && b.phase === 1) { b.phase = 2; b.alpha = 1; setBoss('roar', 1.5); hazards = hazards.filter(h => h.fx); SFX.roar(); }
}

// ---------------------------------------------------------------------
// 攻擊物
// ---------------------------------------------------------------------
// 劍氣的形狀：一個跟飛行方向垂直的大月牙（中間厚、兩端尖），半徑 QR
const QR = 50, QSPAN = 1.05;
function qiScale(h) { return .45 + .55 * EASE.out(Math.min(1, h.age / .14)); }   // 剛射出時從小變大
function qiPoints(h) {                                    // 沿著月牙外緣取 7 個點，用來判定有沒有碰到
  const R = QR * qiScale(h), ox = h.x - Math.cos(h.ang) * R * .7, oy = h.y - Math.sin(h.ang) * R * .7, pts = [];
  for (let i = 0; i < 7; i++) { const a = h.ang + (i / 6 - .5) * 2 * QSPAN * .9; pts.push([ox + Math.cos(a) * R, oy + Math.sin(a) * R]); }
  return pts;
}
function qiHits(h, box) {                                 // 只要月牙上有一點在方框裡（方框四周縮 4 像素，判定寬鬆一點）
  const b2 = { x: box.x + 4, y: box.y + 4, w: box.w - 8, h: box.h - 8 };
  return qiPoints(h).some(([x, y]) => x > b2.x && x < b2.x + b2.w && y > b2.y && y < b2.y + b2.h);
}
function hzBox(h) {
  if (h.type === 'qi') { const ps = qiPoints(h), xs = ps.map(q => q[0]), ys = ps.map(q => q[1]); return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs) + 1, h: Math.max(...ys) - Math.min(...ys) + 1 }; }
  if (h.type === 'iai') return h.warn <= 0 && h.act > 0 ? { x: 0, y: h.y - 22, w: VW, h: 44 } : null;
  if (h.type === 'rain') return h.warn <= 0 && !h.stuck ? { x: h.x - 8, y: h.y - 70, w: 16, h: 70 } : null;
  return null;
}
function updateHazards(dt) {
  for (const h of hazards) {
    if (h.fx) { h.life -= dt; if (h.type === 'puff') h.y += h.vy * dt; if (h.life <= 0) h.dead = true; continue; }
    if (h.type === 'qi') {
      h.x += h.vx * dt; h.y += h.vy * dt; h.life -= dt; h.age += dt;
      if (Math.random() < dt * 40) { const [px, py] = qiPoints(h)[Math.floor(rand(0, 7))]; parts.push({ spark: true, x: px, y: py, vx: -h.vx * .25 + rand(-40, 40), vy: -h.vy * .25 + rand(-40, 40), drag: 5, gv: 0, life: .25, max: .25, c: RED, w: 1.4 }); }   // 邊緣灑出火花
      if (h.x < -60 || h.x > VW + 60 || h.y < -60 || h.y > GROUND + 10 || h.life <= 0) h.dead = true;
      if (PLATS.some(pl => h.x > pl.x && h.x < pl.x + pl.w && h.y > pl.y && h.y < pl.y + 16)) { h.dead = true; spark(h.x, h.y, 6, RED, 300, PI); }
    } else if (h.type === 'iai') {
      if (h.warn > 0) { h.warn -= dt; if (h.warn <= 0) { iaiFlash(h); } continue; }
      h.act -= dt; if (h.act <= -.4) h.dead = true;
    } else if (h.type === 'rain') {
      if (h.warn > 0) { h.warn -= dt; continue; }
      if (h.stuck) { h.stuck += dt; if (h.stuck > .6) h.dead = true; continue; }
      h.vy += 4000 * dt; h.y += h.vy * dt;
      if (h.y >= h.landY) { h.y = h.landY; h.stuck = .001; spark(h.x, h.landY, 8, RED, 450, .8, -PI / 2); dust(h.x, h.landY, 4); shake = Math.max(shake, 3); }
    }
    const box = hzBox(h);
    if (box && (h.type === 'qi' ? qiHits(h, player) : overlap(player, box))) { hurtPlayer(1, h.x ?? cx()); if (h.type === 'qi') h.dead = true; }
  }
  hazards = hazards.filter(h => !h.dead);
}
function iaiFlash(h) {                                    // 紅線亮滿 → 一刀橫斬整個場地，劍鬼瞬間到另一邊
  const b = boss, toRight = cx() < VW / 2;
  fx({ type: 'iaiflash', y: h.y, max: .35 });
  for (let i = 0; i < 4; i++) parts.push({ spike: true, x: VW / 2 + rand(-300, 300), y: h.y + rand(-14, 14), ang: rand(-.02, .02), len: rand(600, 1200), w: rand(2, 4), life: .22, max: .22 });
  fx({ type: 'trail', x0: cx(), y0: h.y, x1: toRight ? VW - 60 : 60, y1: h.y, max: .4 });
  if (h.y > GROUND - 60) { moveTo(toRight ? VW - 90 : 90, GROUND); b.face = toRight ? -1 : 1; }
  shake = Math.max(shake, 14); hitstop = Math.max(hitstop, .06);
  tone(90, .4, 'sawtooth', .2, .4); noiseBurst(.3, .3, 2500);
}
function slashHazards(hb) {                               // 主角揮劍可以把劍氣打掉（拼刀）
  for (const h of hazards) if (h.type === 'qi' && !h.dead && qiHits(h, hb)) { h.dead = true; spark(h.x, h.y, 10, '255,230,160', 500, PI); flare(h.x, h.y, 60, WHITE, .15); tone(1500, .08, 'square', .05, .6); }
}

// ---------------------------------------------------------------------
// 畫
// ---------------------------------------------------------------------
function drawFigure(x, y, face, P0, col, back, lw, alpha, glowEye) {
  const J = skeleton({ x: -15, y: -56, w: 30, h: 56, face }, P0);
  g.save(); g.translate(x, y); g.scale(S, S); g.globalAlpha = alpha;
  g.lineCap = 'round'; g.lineJoin = 'round';
  // 長髮
  const [hx, hy] = J.head;
  g.strokeStyle = back; g.lineWidth = 2.2;
  for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(hx - face * 3, hy - 4 + i); g.quadraticCurveTo(hx - face * (12 + i * 2), hy + Math.sin(timer * 6 + i) * 3, hx - face * (18 + i * 3), hy + 10 + i * 3 + Math.sin(timer * 6 + i + 1) * 4); g.stroke(); }
  // 後面的手腳
  const P = (pts, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke(); };
  P([J.sh, J.bE, J.bH], lw * .85, back); P([J.hip, J.rK, J.rF], lw, back);
  // 衣服（從肩膀往下擴開到膝蓋）
  const kx = [J.lK[0], J.rK[0]].sort((a, c) => a - c), ky = Math.max(J.lK[1], J.rK[1]) + 3;
  g.fillStyle = col === '#14080e' ? '#3a0f1c' : col;
  g.beginPath(); g.moveTo(J.sh[0] - 5, J.sh[1] - 1); g.lineTo(J.sh[0] + 5, J.sh[1] - 1); g.lineTo(Math.max(kx[1], J.hip[0]) + 8, ky); g.lineTo(Math.min(kx[0], J.hip[0]) - 8, ky); g.closePath(); g.fill();
  if (col === '#14080e') { g.strokeStyle = '#c99a2e'; g.lineWidth = .8; g.stroke(); }
  P([J.hip, J.lK, J.lF], lw, col);
  // 面具
  g.fillStyle = col === '#14080e' ? '#efe6dc' : col; g.beginPath(); g.arc(hx, hy, BONE.hr, 0, 7); g.fill();
  if (col === '#14080e') {
    g.fillStyle = glowEye ? '#ff3050' : '#a0102a'; g.beginPath(); g.ellipse(hx + face * 2.5, hy - 1, 2.8, 1, face * .2, 0, 7); g.fill();
    g.strokeStyle = '#a0102a'; g.lineWidth = .7; g.beginPath(); g.moveTo(hx - face * 1, hy + 3); g.lineTo(hx + face * 3.5, hy + 2.4); g.stroke();
  }
  P([J.sh, J.aE, J.aH], lw * .85, col);
  // 長刀（比主角的劍長 1.3 倍）
  const [ax, ay] = J.aH, tx = ax + (J.tip[0] - ax) * 1.3, ty = ay + (J.tip[1] - ay) * 1.3, L = Math.hypot(tx - ax, ty - ay), nx = (ty - ay) / L, ny = -(tx - ax) / L;
  g.fillStyle = col === '#14080e' ? '#e8ecf4' : col;
  g.beginPath(); g.moveTo(ax + nx * 1.6, ay + ny * 1.6); g.lineTo(tx, ty); g.lineTo(ax - nx * 1.6, ay - ny * 1.6); g.closePath(); g.fill();
  if (col === '#14080e') { g.strokeStyle = 'rgba(255,70,90,.8)'; g.lineWidth = .7; g.beginPath(); g.moveTo(ax + nx * 1.6, ay + ny * 1.6); g.lineTo(tx, ty); g.stroke(); }
  g.strokeStyle = col === '#14080e' ? '#c99a2e' : col; g.lineWidth = 1.8; g.beginPath(); g.moveTo(ax + nx * 3.5, ay + ny * 3.5); g.lineTo(ax - nx * 3.5, ay - ny * 3.5); g.stroke();
  g.restore();
}
function draw() {
  const b = boss, tele = b.st === 'windup', fade = b.st === 'dead' ? Math.max(0, b.t / 3) : 1;
  const x = b.x + b.w / 2 + b.shakeX, y = b.y + b.h;
  // 前搖：紅色氣場；見切：白色光暈；第二階段：一直有淡淡紅焰
  if (tele || b.st === 'guard' || b.phase === 2) {
    const k = tele ? clamp(1 - b.t / b.tMax, 0, 1) : b.st === 'guard' ? .7 : .25, c = b.st === 'guard' || (tele && b.next === 'guard') ? '220,235,255' : RED;
    const ag = g.createRadialGradient(x, y - 75, 10, x, y - 75, 110 + 30 * k);
    ag.addColorStop(0, `rgba(${c},${.12 + .35 * k})`); ag.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = ag; g.fillRect(x - 160, y - 240, 320, 300);
  }
  if (b.y + b.h < GROUND - 4) { g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(x, GROUND + 2, 30, 6, 0, 0, 7); g.fill(); }
  const white = b.flash > 0;
  drawFigure(x, y, b.face, b.pose, white ? '#ffffff' : '#14080e', white ? '#ffffff' : '#2a1220', 4.6, b.alpha * fade, tele || b.phase === 2 || b.st.startsWith('dash'));
  // 頭上的「！招式名」／見切／後搖「…」
  g.textAlign = 'center'; g.lineJoin = 'round';
  if (tele) {
    const k = clamp(1 - b.t / b.tMax, 0, 1), by = b.y - 30 - Math.abs(Math.sin(timer * 12)) * 8;
    g.font = `900 ${76 + 26 * k}px system-ui`; g.lineWidth = 8; g.strokeStyle = 'rgba(10,8,20,.85)'; g.strokeText('！', x, by);
    g.fillStyle = b.phase === 2 ? '#ff6f8a' : '#ffe48a'; g.fillText('！', x, by);
    g.font = '900 30px system-ui'; g.lineWidth = 6; g.strokeText(NAME[b.next], x, by - 86); g.fillStyle = '#fff'; g.fillText(NAME[b.next], x, by - 86);
  }
  if (b.st === 'guard') { g.font = '900 34px system-ui'; g.lineWidth = 6; g.strokeStyle = 'rgba(10,8,20,.85)'; g.strokeText('見切・別出手', x, b.y - 24); g.fillStyle = '#dff0ff'; g.fillText('見切・別出手', x, b.y - 24); }
  if (b.st === 'recover') { g.font = '900 52px system-ui'; g.fillStyle = 'rgba(255,220,225,.85)'; g.fillText('…', x, b.y - 18); }
}
function drawHazards() {
  for (const h of hazards) {
    const k = h.life !== undefined && h.max ? clamp(h.life / h.max, 0, 1) : 1;
    if (h.type === 'qi') {                              // 劍氣：跟飛行方向垂直的大月牙，後面拖著殘影和速度線
      const R = QR * qiScale(h), fl = .85 + .15 * Math.sin(timer * 50 + h.x);
      g.save(); g.translate(h.x - Math.cos(h.ang) * R * .7, h.y - Math.sin(h.ang) * R * .7); g.rotate(h.ang);
      const moon = (r, back, span, col) => { g.fillStyle = col; g.beginPath(); g.arc(0, 0, r, -span, span); g.arc(-back, 0, r * .92, span * .93, -span * .93, true); g.closePath(); g.fill(); };
      for (let k = 3; k >= 1; k--) { g.save(); g.translate(-k * 16, 0); moon(R, R * .34, QSPAN, `rgba(${RED},${.16 / k * fl})`); g.restore(); }   // 殘影
      g.strokeStyle = `rgba(255,255,255,${.35 * fl})`; g.lineWidth = 1.5;                                                                   // 速度線
      for (let i = -2; i <= 2; i++) { const yy = i * R * .32, len = R * (1.1 - Math.abs(i) * .15); g.beginPath(); g.moveTo(R * .55 - len, yy); g.lineTo(R * .55 - len * .3, yy); g.stroke(); }
      moon(R + 7, R * .46, QSPAN + .05, `rgba(${RED},${.35 * fl})`);   // 外圈光暈
      moon(R, R * .4, QSPAN, `rgb(${RED})`);                            // 紅色本體
      moon(R - 2, R * .22, QSPAN * .9, `rgba(255,255,255,${fl})`);      // 白色刀芯
      g.restore();
    } else if (h.type === 'iai') {
      if (h.warn > 0) {                                  // 紅線越來越粗、閃得越來越快
        const tot = h.tot || (h.tot = h.warn), q = 1 - h.warn / tot, a = .35 + .45 * Math.abs(Math.sin(timer * (8 + 30 * q)));
        g.fillStyle = `rgba(${RED},${a * .25})`; g.fillRect(0, h.y - 22, VW, 44);
        g.fillStyle = `rgba(${RED},${a})`; g.fillRect(0, h.y - 1 - 2 * q, VW, 2 + 4 * q);
      }
    } else if (h.type === 'rain') {
      if (h.warn > 0) { g.strokeStyle = `rgba(${RED},${.45 + .4 * Math.sin(timer * 30)})`; g.lineWidth = 3; g.beginPath(); g.ellipse(h.x, h.landY + 2, 22, 6, 0, 0, 7); g.stroke(); g.fillStyle = `rgba(${RED},.15)`; g.fillRect(h.x - 2, 0, 4, h.landY); continue; }
      const al = h.stuck ? 1 - h.stuck / .6 : 1;
      g.save(); g.translate(h.x, h.y); g.globalAlpha = al;
      if (!h.stuck) { g.fillStyle = `rgba(${RED},.35)`; g.fillRect(-2, -190, 4, 120); }
      g.fillStyle = '#eef2fa'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-4, -12); g.lineTo(-3.5, -66); g.lineTo(3.5, -66); g.lineTo(4, -12); g.closePath(); g.fill();
      g.fillStyle = `rgb(${RED})`; g.fillRect(-12, -70, 24, 4); g.fillStyle = '#2a1220'; g.fillRect(-2.5, -88, 5, 18);
      g.restore();
    } else if (h.type === 'telemark') {                 // 瞬移目的地：紅色菱形記號
      g.save(); g.translate(h.x, h.y); g.rotate(timer * 4); g.strokeStyle = `rgba(${RED},${k})`; g.lineWidth = 3;
      g.beginPath(); g.moveTo(0, -26); g.lineTo(20, 0); g.lineTo(0, 26); g.lineTo(-20, 0); g.closePath(); g.stroke(); g.restore();
    } else if (h.type === 'dashline') {                 // 疾風連突的路線預告
      const a = .35 + .5 * Math.abs(Math.sin(timer * 35));
      g.strokeStyle = `rgba(${RED},${a * k})`; g.lineWidth = 3; g.setLineDash([14, 10]); g.beginPath(); g.moveTo(h.x0, h.y0); g.lineTo(h.x1, h.y1); g.stroke(); g.setLineDash([]);
      g.fillStyle = `rgba(${RED},${a * k})`; g.beginPath(); g.arc(h.x1, h.y1, 9, 0, 7); g.fill();
    } else if (h.type === 'trail') {                    // 衝刺留下的刀痕（中間粗兩頭尖）＋速度線
      const ang = Math.atan2(h.y1 - h.y0, h.x1 - h.x0), L = Math.hypot(h.x1 - h.x0, h.y1 - h.y0), w = 10 * k + 1;
      g.save(); g.translate((h.x0 + h.x1) / 2, (h.y0 + h.y1) / 2); g.rotate(ang);
      g.fillStyle = `rgba(${RED},${k})`; g.beginPath(); g.moveTo(-L / 2 - 30, 0); g.lineTo(0, -w); g.lineTo(L / 2 + 30, 0); g.lineTo(0, w); g.closePath(); g.fill();
      g.fillStyle = `rgba(255,255,255,${k})`; g.beginPath(); g.moveTo(-L / 2, 0); g.lineTo(0, -w * .35); g.lineTo(L / 2, 0); g.lineTo(0, w * .35); g.closePath(); g.fill();
      g.strokeStyle = `rgba(255,255,255,${k * .5})`; g.lineWidth = 1.5;
      for (let i = 0; i < 6; i++) { const yy = (i - 2.5) * 12, x0 = -L / 2 + (i * 37 % 60); g.beginPath(); g.moveTo(x0, yy); g.lineTo(x0 + L * .5, yy); g.stroke(); }
      g.restore();
    } else if (h.type === 'ghost') {                    // 衝刺殘影
      drawFigure(h.x + boss.w / 2, h.y + boss.h, h.face, h.pose, `rgba(${RED},${k * .5})`, `rgba(${RED},${k * .3})`, 4.6, 1, false);
    } else if (h.type === 'crescent') {                 // 反擊的月牙刀光
      const head = Math.min(1, (h.max - h.life) / (h.max * .35)), d = h.a1 - h.a0;
      g.fillStyle = `rgba(255,255,255,${k})`; g.beginPath(); g.arc(h.x, h.y, h.r, h.a0, h.a0 + d * head, d < 0); g.arc(h.x, h.y, h.r * .6, h.a0 + d * head, h.a0, d >= 0); g.closePath(); g.fill();
      g.strokeStyle = `rgba(${RED},${k})`; g.lineWidth = 4; g.beginPath(); g.arc(h.x, h.y, h.r, h.a0, h.a0 + d * head, d < 0); g.stroke();
    } else if (h.type === 'iaiflash') {                 // 居合的全螢幕刀光
      const w = 26 * k + 2;
      g.fillStyle = `rgba(${RED},${k})`; g.fillRect(0, h.y - w, VW, w * 2);
      g.fillStyle = `rgba(255,255,255,${k})`; g.fillRect(0, h.y - w * .4, VW, w * .8);
    } else if (h.type === 'puff') {
      g.fillStyle = `rgba(255,220,225,${k * .3})`; g.beginPath(); g.arc(h.x, h.y, 6 + (1 - k) * 10, 0, 7); g.fill();
    }
  }
}

BOSSES['blade-demon'] = {
  name: '劍鬼・朧月', name2: '劍鬼・朧月・覺醒',
  create, update, updateHazards, draw, drawHazards, hzBox, onDamage, slashHazards, parry, qiHits,
  hint: b => b.phase === 2 ? '提示：居合會有兩條紅線，看清楚哪一條先亮；見切時千萬別出手' : '提示：劍氣可以用劍打掉；看到「見切」就先別攻擊，等它收招'
};
})();
