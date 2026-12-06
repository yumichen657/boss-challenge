// =====================================================================
// Boss：齒輪機兵（第 6 關）
// 工廠裡的蒸汽巨型機器人。前搖全部用動作表現（沒有文字、沒有輔助線）：
//   火箭拳：手臂往後拉、拳頭冒白煙 → 兩隻拳頭一前一後飛出去（高度＝你所在的那一層），飛到底停一下再飛回來（來回都會打到）
//   眼雷射：頭往下低、獨眼越來越亮 → 雷射打在遠處地上，往牠自己這邊掃過來再掃回去（像跳繩，掃到腳邊時跳起來）
//   跳壓：整台蹲低、腳下噴蒸氣 → 跳起來追著你，砸下來往左右送出兩道震波
//   飛彈：肩膀的艙門打開 → 飛彈往上飛出畫面 → 一顆一顆掉下來（地上的影子越來越大＝快到了）
//   蒸氣爆發：沒有破綻的時候一直砍牠 → 全身閥門噴白氣、抖 → 身體周圍炸開一圈蒸氣（要退開）
//   第二階段（剩一半）「過載」：眼睛變紅、全身冒蒸氣；多一招蒸汽衝刺（身體前傾、背上噴火 → 衝到牆邊撞上去），
//   拳頭間隔更短、雷射來回三趟（還會一邊丟飛彈）、飛彈變多；但是每出三招會「過熱」：胸口打開、冒煙癱一下（大破綻）
// 所有狀態都存在 boss 和 hazards 裡（錄影工具才能存檔／讀檔）
// =====================================================================
(() => {
const HP = 270;
const IRON = '#454b58', IRON2 = '#5d6575', DARK = '#2a2e38', BRASS = '#c8973c', BRASS2 = '#f0c46a';
const STEAM = '230,235,245', FIRE = '255,150,60', EYE1 = '255,170,70', EYE2 = '255,60,60';
const W1 = { rocket: .64, laser: .7, stomp: .6, missile: .62, charge: .56, vent: .36 };   // 前搖（難度以劍鬼為標準）
const P2 = () => boss.phase === 2, K = () => P2() ? .8 : 1;
const cx = () => boss.x + boss.w / 2;
const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2;

function create() {
  return { x: 1080, y: GROUND - 220, w: 150, h: 220, vx: 0, vy: 0, face: -1, hp: HP, maxHp: HP, phase: 1,
    st: 'intro', t: 1.2, tMax: 1.2, flash: 0, last: '', walkPh: 0, crouch: 0, lean: 0, armBack: [0, 0], fistOut: [false, false],
    eye: .3, head: 0, hatch: 0, thrust: 0, chest: 0, chain: 0, heatN: 0, gx: 0, gdir: 0, sweeps: 0, shakeX: 0 };
}
function faceP() { boss.face = pcx() > cx() ? 1 : -1; }
function puff(x, y, n = 1, vy = -60) { for (let i = 0; i < n; i++) parts.push({ x: x + rand(-8, 8), y, vx: rand(-30, 30), vy: vy + rand(-30, 20), life: .9, max: .9, c: STEAM, r: rand(6, 12), puff: 1 }); }
function pickAttack() {
  const list = (P2() ? ['rocket', 'laser', 'stomp', 'missile', 'charge', 'charge'] : ['rocket', 'laser', 'stomp', 'missile']).filter(a => a !== boss.last);
  const a = list[Math.floor(rand(0, list.length))]; boss.last = a; return a;
}
function startAttack() { const a = pickAttack(); boss.move = a; faceP(); setBoss('tele_' + a, W1[a] * K()); }
function endAttack(rec) {                                    // 一招結束：第二階段每三招過熱一次
  const b = boss;
  if (P2() && ++b.heatN >= 4) { b.heatN = 0; b.chain = 0; setBoss('overheat_in', .35); return; }
  setBoss('recover', rec * .65 * K());   // 後搖縮短到跟劍鬼差不多
}
function shoulder(side, b = boss) { return [cx() + b.face * (side ? -40 : 46), b.y + 62 + b.crouch * 40]; }   // side 0＝前面那隻手，1＝後面那隻
function eyePos(b = boss) { return [cx() + b.face * 22, b.y + 8 + b.crouch * 40 + b.head * 12]; }

// ---------------------------------------------------------------------
// 更新
// ---------------------------------------------------------------------
function update(dt) {
  const b = boss, p = player;
  b.flash -= dt; b.t -= dt; b.shakeX = 0; b.hitN = Math.max(0, (b.hitN || 0) - dt * .8);
  const k = b.tMax ? clamp(1 - b.t / b.tMax, 0, 1) : 1;
  let crouch = 0, lean = 0, eye = P2() ? .6 : .3, head = 0, hatch = 0, thrust = 0, chest = 0, ab0 = 0, ab1 = 0;
  if (P2() && Math.random() < dt * 6) puff(cx() + rand(-50, 50), b.y + rand(20, 120), 1, -80);      // 過載：全身冒蒸氣
  if (Math.random() < dt * 3) puff(cx() - b.face * 52, b.y - 30, 1, -90);                         // 背上的煙囪

  switch (b.st) {
    case 'intro': eye = k; if (b.t <= 0) { SFX.slam(); setBoss('idle', .4); } break;
    case 'idle': faceP(); if (b.t <= 0) setBoss('walk', rand(.2, .4) * K()); break;
    case 'walk': {
      faceP(); if (Math.abs(pcx() - cx()) > 200) { b.x += b.face * (P2() ? 95 : 75) * dt; b.walkPh += dt * 6; if (Math.sin(b.walkPh) > .97) { shake = Math.max(shake, 2); } }
      b.x = clamp(b.x, 20, VW - 20 - b.w);
      if (b.t <= 0) { b.chain = P2() ? 3 : 1 + (Math.random() < .8 ? 1 : 0); startAttack(); }
      break;
    }
    // ---- 火箭拳 ----
    case 'tele_rocket':
      faceP(); ab0 = k; lean = -.3 * k; ab1 = k * (P2() ? 1 : .6);
      if (Math.random() < dt * 25) { const [sx, sy] = shoulder(0); puff(sx - b.face * 40, sy + 20, 1, -40); }
      if (b.t <= 0) { launchFist(0); b.fist2 = P2() ? .25 : .4; setBoss('rocket_wait', 4); }
      break;
    case 'rocket_wait':
      lean = .2; ab1 = P2() && b.fist2 > 0 ? 1 : 0;
      if (b.fist2 > 0) { b.fist2 -= dt; if (b.fist2 <= 0) launchFist(1); }
      if (!b.fistOut[0] && !b.fistOut[1] && !(b.fist2 > 0)) endAttack(.8);
      if (b.t <= 0) { b.fistOut = [false, false]; hazards = hazards.filter(h => h.type !== 'fist'); endAttack(.8); }
      break;

    // ---- 眼雷射 ----
    case 'tele_laser':
      faceP(); head = k; eye = .4 + .6 * k; crouch = .1 * k;
      if (Math.random() < dt * 20 * k) { const [ex, ey] = eyePos(); spark(ex, ey, 1, P2() ? EYE2 : EYE1, 200, PI); }
      if (b.t <= 0) {
        b.gdir = -b.face; b.gx = b.face > 0 ? VW - 20 : 20; b.sweeps = P2() ? 3 : 2;
        if (P2()) for (let i = 0; i < 3; i++) { const [sx, sy] = shoulder(i % 2); hazards.push({ type: 'missile', x: sx, y: sy - 30, vy: -800, vx: rand(-60, 60) }, { type: 'drop', x: 0, y: -80, vy: 0, delay: 1.0 + i * .5, off: rand(-300, 300) }); }   // 過載：一邊掃雷射一邊丟飛彈
        tone(900, .6, 'sawtooth', .06, .5); setBoss('laser', 3);
      }
      break;
    case 'laser': {
      head = 1; eye = 1.2; crouch = .1;
      const near = cx() + b.face * 110, far = b.face > 0 ? VW - 20 : 20, spd = P2() ? 920 : 830;
      b.gx += b.gdir * spd * dt;
      if (Math.random() < .7) spark(b.gx, GROUND - 2, 1, P2() ? EYE2 : EYE1, 300, .8, -PI / 2);
      const [ex, ey] = eyePos();
      for (const [qx, qy] of [[pcx(), p.y + 6], [pcx(), pcy()], [pcx(), p.y + p.h - 4]]) if (segDist(qx, qy, ex, ey, b.gx, GROUND) < 16 && qx * b.face <= Math.max(b.gx, ex) * b.face && qx * b.face >= Math.min(b.gx, ex) * b.face) { hurtPlayer(1, b.gx); break; }
      const reached = b.gdir === -b.face ? (b.gx - near) * b.face <= 0 : (b.gx - far) * b.face >= 0;
      if (reached) { b.sweeps--; if (b.sweeps > 0) { b.gdir = -b.gdir; tone(700, .4, 'sawtooth', .05, 1.5); } else endAttack(.8); }
      break;
    }

    // ---- 跳壓 ----
    case 'tele_stomp':
      faceP(); crouch = k; b.shakeX = Math.sin(b.t * 70) * 2 * k;
      if (Math.random() < dt * 30) { puff(b.x + 20, GROUND - 6, 1, -30); puff(b.x + b.w - 20, GROUND - 6, 1, -30); }
      if (b.t <= 0) { b.vy = -1350; SFX.jump(); noiseBurst(.3, .2, 500); setBoss('stomp_up', .5); }
      break;
    case 'stomp_up':
      crouch = -.2; b.y += b.vy * dt; b.vy = Math.min(0, b.vy + 2600 * dt);
      { const d = pcx() - cx(); b.x += Math.sign(d) * Math.min(Math.abs(d), 560 * dt); b.x = clamp(b.x, 20, VW - 20 - b.w); }
      if (b.t <= 0) setBoss('stomp_hang', .3 * K());
      break;
    case 'stomp_hang': crouch = .3; if (b.t <= 0) { b.vy = 1600; setBoss('stomp_down', 2); } break;
    case 'stomp_down':
      crouch = -.1; b.y += b.vy * dt;
      if (b.y + b.h >= GROUND) {
        b.y = GROUND - b.h; shake = 16; SFX.slam(); dust(cx(), GROUND, 24); puff(cx() - 60, GROUND - 10, 4, -50); puff(cx() + 60, GROUND - 10, 4, -50);
        const sp = P2() ? 420 : 360; hazards.push({ type: 'wave', x: cx(), dir: -1, sp, h: 34 }, { type: 'wave', x: cx(), dir: 1, sp, h: 34 });
        endAttack(.9);
      }
      break;

    // ---- 飛彈 ----
    case 'tele_missile':
      faceP(); hatch = k; lean = -.15 * k;
      if (b.t <= 0) {
        const n = P2() ? 9 : 7;
        for (let i = 0; i < n; i++) {
          const [sx, sy] = shoulder(i % 2); hazards.push({ type: 'missile', x: sx + rand(-10, 10), y: sy - 30, vy: -700 - i * 40, vx: rand(-60, 60) });
          hazards.push({ type: 'drop', x: 0, y: -80, vy: 0, delay: .8 + i * (P2() ? .16 : .19), off: i === 0 ? 0 : rand(-380, 380) });
        }
        noiseBurst(.4, .2, 1200); tone(400, .5, 'sawtooth', .07, 2.5); setBoss('missile_hold', .4);
      }
      break;
    case 'missile_hold': hatch = 1; if (b.t <= 0) endAttack(.7); break;

    // ---- 蒸汽衝刺（第二階段）----
    case 'tele_charge':
      faceP(); lean = .45 * k; thrust = k; crouch = .25 * k; b.shakeX = Math.sin(b.t * 80) * 2;
      if (Math.random() < dt * 30) spark(cx() - b.face * 60, b.y + 90, 1, FIRE, 300, .6, b.face > 0 ? PI : 0);
      if (b.t <= 0) { b.vx = b.face * 1150; SFX.dash(); noiseBurst(.4, .2, 600); setBoss('charge', 3); }
      break;
    case 'charge':
      lean = .45; thrust = 1; b.x += b.vx * dt; if (Math.random() < .8) puff(cx() - b.face * 70, b.y + 110, 1, -20);
      if (b.x < 20 || b.x + b.w > VW - 20) {
        b.x = clamp(b.x, 20, VW - 20 - b.w); shake = 14; SFX.slam(); spark(b.face > 0 ? b.x + b.w : b.x, b.y + 100, 20, FIRE, 600, PI);
        b.chain = 0; setBoss('stun', .85);
      }
      break;
    case 'stun': lean = -.2; head = .6; eye = .1 + Math.random() * .3; if (b.t <= 0) { b.heatN++; setBoss('idle', .3); } break;

    // ---- 過熱（第二階段每三招）：胸口打開、癱一下 ----
    case 'overheat_in': chest = k; crouch = .5 * k; if (b.t <= 0) { tone(1500, .8, 'sine', .05, .4); setBoss('overheat', 1.8); } break;
    case 'overheat':
      chest = 1; crouch = .5; head = .8; eye = .15;
      if (Math.random() < dt * 25) puff(cx() + rand(-40, 40), b.y + 90, 1, -110);
      if (b.t <= 0) setBoss('recover', .4);
      break;

    // ---- 蒸氣爆發：沒破綻時一直被打 → 全身的閥門噴白氣、抖 → 身體周圍炸出一圈蒸氣 ----
    case 'tele_vent':
      crouch = .2; b.shakeX = Math.sin(b.t * 100) * 3;
      if (Math.random() < dt * 60) { const q = rand(0, TAU); puff(cx() + Math.cos(q) * 60, b.y + 110 + Math.sin(q) * 80, 1, -30); }
      if (b.t <= 0) { noiseBurst(.5, .3, 900); tone(200, .4, 'sawtooth', .1, .5); for (let i = 0; i < 24; i++) { const q = i / 24 * TAU; parts.push({ x: cx(), y: b.y + 120, vx: Math.cos(q) * 420, vy: Math.sin(q) * 300, life: .5, max: .5, c: STEAM, r: rand(10, 16), puff: 1 }); } setBoss('vent', .22); }
      break;
    case 'vent':
      crouch = -.1;
      if (overlap(p, { x: cx() - 165, y: b.y - 20, w: 330, h: b.h + 20 })) hurtPlayer(1, cx());
      if (b.t <= 0) setBoss('recover', .5);
      break;
    case 'recover':
      if (b.t <= 0) { if (b.chain > 0) { b.chain--; startAttack(); } else setBoss('idle', P2() ? .12 : .22); }
      break;
    case 'roar':                                           // 過載：蒸氣笛長鳴，把你震開
      eye = 1.3; chest = .3; b.shakeX = Math.sin(b.t * 90) * 4; shake = Math.max(shake, 5);
      if (b.t < 1.3 && !b.sub) { b.sub = 1; p.vx = (pcx() > cx() ? 1 : -1) * 520; p.vy = -320; p.ground = false; for (let i = 0; i < 3; i++) ring(cx(), b.y + 80, EYE2, i * .15); }
      if (Math.random() < dt * 40) puff(cx() + rand(-70, 70), b.y + rand(0, 100), 1, -120);
      if (b.t <= 0) setBoss('idle', .3);
      break;
    case 'dead':
      eye = 0; crouch = Math.min(1, 1 - b.t / 3); if (Math.random() < dt * 20) { spark(cx() + rand(-60, 60), b.y + rand(20, 200), 3, FIRE, 400, PI); puff(cx() + rand(-50, 50), b.y + rand(0, 100)); }
      break;
  }
  const s = 1 - Math.exp(-dt * 12);
  b.crouch += (crouch - b.crouch) * s; b.lean += (lean - b.lean) * s; b.eye += (eye - b.eye) * s; b.head += (head - b.head) * s;
  b.hatch += (hatch - b.hatch) * s; b.thrust += (thrust - b.thrust) * s; b.chest += (chest - b.chest) * s;
  b.armBack[0] += (ab0 - b.armBack[0]) * s; b.armBack[1] += (ab1 - b.armBack[1]) * s;

  // 身體碰撞：衝刺、砸下來時撞到會受傷；平常只會被推開
  if (!['dead', 'intro'].includes(b.st)) {
    const body = { x: b.x + 18, y: b.y + 20, w: b.w - 36, h: b.h - 20 };
    if (overlap(p, body)) {
      if (b.st === 'charge' || b.st === 'stomp_down') hurtPlayer(1, cx());
      else if (p.dashT <= 0 && p.y + p.h > body.y + 30) { if (pcx() < cx()) p.x = Math.min(p.x, body.x - p.w); else p.x = Math.max(p.x, body.x + body.w); p.x = clamp(p.x, 8, VW - 8 - p.w); }
    }
  }
}
function launchFist(side) {                                 // 拳頭飛出去：高度對準你所在的那一層
  const b = boss, [sx, sy] = shoulder(side), feet = player.ground ? player.y + player.h : surfaceY(pcx());
  const y = clamp(feet - 34, 300, GROUND - 34);
  b.fistOut[side] = true;
  hazards.push({ type: 'fist', side, x: sx + b.face * 60, y: sy + 30, ty: y, vx: b.face * 1080, ph: 'out', t: 0, dir: b.face, rot: 0 });
  SFX.dash(); noiseBurst(.25, .2, 700); puff(sx, sy + 30, 4, -20);
}
function segDist(px, py, x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1, t = clamp(((px - x0) * dx + (py - y0) * dy) / L2, 0, 1);
  return Math.hypot(px - (x0 + dx * t), py - (y0 + dy * t));
}

// ---------------------------------------------------------------------
// 攻擊物
// ---------------------------------------------------------------------
function hzBox(h) {
  if (h.type === 'fist') return { x: h.x - 30, y: h.y - 24, w: 60, h: 48 };
  if (h.type === 'wave') return { x: h.x - 16, y: GROUND - h.h, w: 32, h: h.h };
  if (h.type === 'drop') return h.delay > 0 ? null : { x: h.x - 12, y: h.y - 26, w: 24, h: 36 };
  if (h.type === 'boom') return h.t > .14 ? { x: h.x - 62, y: h.y - 70, w: 124, h: 76 } : null;
  return null;
}
function updateHazards(dt) {
  const b = boss;
  for (const h of hazards) {
    if (h.type === 'fist') {
      h.rot += dt * 30;
      if (h.ph === 'out') {
        h.x += h.vx * dt; h.y += (h.ty - h.y) * Math.min(1, dt * 10);
        if (Math.random() < .3) puff(h.x - h.dir * 40, h.y, 1, -10);
        if (h.x < 40 || h.x > VW - 40 || Math.abs(h.x - cx()) > 1150) { h.ph = 'hold'; h.t = .3; spark(h.x, h.y, 8, FIRE, 400, PI); }
      } else if (h.ph === 'hold') { h.t -= dt; if (h.t <= 0) h.ph = 'back'; }
      else {
        const [sx, sy] = shoulder(h.side), dx = sx + b.face * 40 - h.x, dy = sy + 30 - h.y, L = Math.hypot(dx, dy);
        const v = 1300 * dt; if (L < v + 4) { h.dead = true; b.fistOut[h.side] = false; tone(300, .1, 'square', .06); }
        else { h.x += dx / L * v; h.y += dy / L * v; }
      }
    } else if (h.type === 'wave') {
      h.x += h.dir * h.sp * dt; if (Math.random() < .5) puff(h.x, GROUND - 10, 1, -40);
      if (h.x < -30 || h.x > VW + 30) h.dead = true;
    } else if (h.type === 'missile') {
      h.y += h.vy * dt; h.x += h.vx * dt; if (Math.random() < .7) parts.push({ x: h.x, y: h.y + 20, vx: 0, vy: 30, life: .6, max: .6, c: '180,180,190', r: rand(4, 8), puff: 1 });
      if (h.y < -120) h.dead = true;
    } else if (h.type === 'drop') {
      if (h.delay > 0) { h.delay -= dt; if (h.delay <= 0) { h.x = clamp(pcx() + h.off, 40, VW - 40); h.landY = surfaceY(h.x); h.vy = 950; tone(1800, .7, 'sine', .03, .4); } continue; }
      h.y += h.vy * dt;
      if (h.y >= h.landY) {
        h.dead = true; hazards.push({ type: 'boom', x: h.x, y: h.landY, t: .4 });
        shake = Math.max(shake, 6); SFX.slam(); spark(h.x, h.landY - 10, 14, FIRE, 600, PI, -PI / 2); dust(h.x, h.landY, 8);
      }
    } else if (h.type === 'boom') { h.t -= dt; if (h.t <= 0) h.dead = true; }
    const box = hzBox(h);
    if (box && !h.dead && overlap(player, box)) { hurtPlayer(1, h.x); if (h.type === 'drop') { h.dead = true; hazards.push({ type: 'boom', x: h.x, y: h.y, t: .4 }); } }
  }
  hazards = hazards.filter(h => !h.dead);
}
function slashHazards(hb) {                                // 飛彈掉下來時可以用武器打爆（在空中爆，比較安全）
  for (const h of hazards) if (h.type === 'drop' && h.delay <= 0 && !h.dead && overlap(hb, hzBox(h))) { h.dead = true; spark(h.x, h.y, 14, FIRE, 500, PI); flare(h.x, h.y, 90, FIRE, .2); SFX.shatter(); }
}
function onDamage(b) {
  if (['idle', 'walk', 'rocket_wait', 'missile_hold'].includes(b.st) || (b.st.startsWith('tele_') && b.st !== 'tele_vent')) {
    b.hitN = (b.hitN || 0) + 1;
    if (b.hitN >= 3) { b.hitN = 0; b.chain = 0; setBoss('tele_vent', W1.vent); }
  }
  if (b.phase === 1 && b.hp <= HP / 2) {
    b.phase = 2; b.chain = 0; b.heatN = 0; hazards = hazards.filter(h => h.type === 'wave'); b.fistOut = [false, false]; b.fist2 = 0;
    if (b.y + b.h < GROUND) b.y = GROUND - b.h;
    setBoss('roar', 1.6); SFX.roar(); tone(1200, 1.4, 'sine', .06, .9);
  }
}

// ---------------------------------------------------------------------
// 畫：機兵
// ---------------------------------------------------------------------
function rivets(x, y, w, n) { g.fillStyle = BRASS2; for (let i = 0; i < n; i++) { g.beginPath(); g.arc(x + (i + .5) * w / n, y, 2.2, 0, TAU); g.fill(); } }
function drawArm(side, white) {                             // 手臂：肩膀 → 手肘 → 拳頭（拳頭飛出去時只剩發射管）
  const b = boss, back = b.armBack[side], [sx, sy] = shoulder(side), f = b.face;
  const ex = sx - f * (10 + back * 30), ey = sy + 52 - back * 10, hx = ex + f * (22 - back * 46), hy = ey + 40 - back * 16;
  g.strokeStyle = white ? '#fff' : side ? DARK : IRON2; g.lineWidth = 22; g.lineCap = 'round';
  g.beginPath(); g.moveTo(sx, sy); g.lineTo(ex, ey); g.lineTo(hx, hy); g.stroke();
  g.fillStyle = white ? '#fff' : BRASS; g.beginPath(); g.arc(sx, sy, 16, 0, TAU); g.fill(); g.beginPath(); g.arc(ex, ey, 9, 0, TAU); g.fill();
  if (!b.fistOut[side]) drawFist(hx, hy + 6, f, 0, white, side);
  else { g.fillStyle = '#1a1c22'; g.beginPath(); g.arc(hx, hy, 9, 0, TAU); g.fill(); }
}
function drawFist(x, y, f, rot, white, side) {
  g.save(); g.translate(x, y); g.scale(f, 1);
  g.fillStyle = white ? '#fff' : side ? '#3a3f4b' : IRON; g.beginPath(); g.roundRect ? g.roundRect(-20, -20, 44, 40, 8) : g.rect(-20, -20, 44, 40); g.fill();
  g.fillStyle = white ? '#fff' : BRASS; for (let i = 0; i < 4; i++) g.fillRect(12, -18 + i * 10, 12, 7);
  g.restore();
}
function draw() {
  const b = boss, white = b.flash > 0, f = b.face, x0 = cx() + b.shakeX, top = b.y + b.crouch * 40;
  if (b.st.startsWith('stomp_')) {                         // 跳起來時地上的影子
    const kk = clamp(1 - (GROUND - b.h - b.y) / 500, .2, 1);
    g.fillStyle = `rgba(0,0,0,${.2 + .3 * kk})`; g.beginPath(); g.ellipse(cx(), GROUND + 3, 90 * kk + 20, 8, 0, 0, TAU); g.fill();
  }
  g.save(); if (b.st === 'dead') g.globalAlpha = clamp(b.t / 1.5, .25, 1);
  drawArm(1, white);
  // 腿：兩根粗的活塞腿
  for (const s of [-1, 1]) {
    const lx = x0 + s * 32 + Math.sin(b.walkPh + (s > 0 ? PI : 0)) * 8, kneeY = b.y + b.h - 60 + b.crouch * 20;
    g.strokeStyle = white ? '#fff' : DARK; g.lineWidth = 28; g.lineCap = 'butt';
    g.beginPath(); g.moveTo(x0 + s * 26, top + 150); g.lineTo(lx + f * b.crouch * 18, kneeY); g.lineTo(lx, b.y + b.h - 12); g.stroke();
    g.fillStyle = white ? '#fff' : IRON; g.fillRect(lx - 26, b.y + b.h - 16, 52, 16);
    g.fillStyle = white ? '#fff' : BRASS; g.beginPath(); g.arc(lx + f * b.crouch * 18, kneeY, 10, 0, TAU); g.fill();
  }
  // 身體：往前傾（lean）、蹲低（crouch）
  g.save(); g.translate(x0, top + 150); g.rotate(f * b.lean * .35); g.translate(-x0, -(top + 150));
  // 背上的煙囪＋推進器
  g.fillStyle = white ? '#fff' : DARK; g.fillRect(x0 - f * 60 - 10, top - 34, 20, 60);
  g.fillStyle = white ? '#fff' : BRASS; g.fillRect(x0 - f * 60 - 13, top - 38, 26, 8);
  if (b.thrust > .05) {
    const tx = x0 - f * 72, ty = top + 90, L = 40 + 60 * b.thrust + Math.random() * 20;
    const gr = g.createLinearGradient(tx, ty, tx - f * L, ty); gr.addColorStop(0, `rgba(255,240,180,${b.thrust})`); gr.addColorStop(1, `rgba(${FIRE},0)`);
    g.fillStyle = gr; g.beginPath(); g.moveTo(tx, ty - 16); g.lineTo(tx - f * L, ty); g.lineTo(tx, ty + 16); g.fill();
  }
  // 軀幹
  const gr = g.createLinearGradient(0, top, 0, top + 160); gr.addColorStop(0, white ? '#fff' : IRON2); gr.addColorStop(1, white ? '#fff' : IRON);
  g.fillStyle = gr; g.beginPath(); g.moveTo(x0 - 62, top + 40); g.lineTo(x0 + 62, top + 40); g.lineTo(x0 + 50, top + 150); g.lineTo(x0 - 50, top + 150); g.closePath(); g.fill();
  if (!white) {
    g.strokeStyle = BRASS; g.lineWidth = 3; g.strokeRect(x0 - 44, top + 56, 88, 70); rivets(x0 - 56, top + 46, 112, 8);
    // 胸口的爐心：過熱時艙門打開
    const open = b.chest, cy0 = top + 92, glow = P2() ? 1 : .55;
    const cg = g.createRadialGradient(x0, cy0, 0, x0, cy0, 30 + open * 20); cg.addColorStop(0, `rgba(255,230,150,${glow})`); cg.addColorStop(1, `rgba(${FIRE},0)`);
    g.fillStyle = cg; g.beginPath(); g.arc(x0, cy0, 30 + open * 20, 0, TAU); g.fill();
    g.fillStyle = DARK; g.fillRect(x0 - 30 - open * 26, cy0 - 26, 30, 52); g.fillRect(x0 + open * 26, cy0 - 26, 30, 52);
    g.fillStyle = BRASS; g.fillRect(x0 - 3 - open * 26, cy0 - 26, 3, 52); g.fillRect(x0 + open * 26, cy0 - 26, 3, 52);
  }
  // 肩膀的飛彈艙
  for (const s of [-1, 1]) {
    const hx = x0 + s * 50, hy = top + 34;
    g.fillStyle = white ? '#fff' : DARK; g.fillRect(hx - 18, hy - 14, 36, 18);
    g.save(); g.translate(hx - 18, hy - 14); g.rotate(-b.hatch * 1.2); g.fillStyle = white ? '#fff' : BRASS; g.fillRect(0, -4, 36, 6); g.restore();
    if (b.hatch > .3 && !white) { g.fillStyle = '#e8e8ee'; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(hx - 12 + i * 12, hy - 14 - 10 * b.hatch); g.lineTo(hx - 16 + i * 12, hy - 6); g.lineTo(hx - 8 + i * 12, hy - 6); g.fill(); } }
  }
  // 頭：圓頂＋獨眼（往下低＝要發射雷射）
  const [ex, ey] = eyePos(), hy0 = ey - 6;
  g.fillStyle = white ? '#fff' : DARK; g.fillRect(x0 - 14, hy0 + 14, 28, 22);   // 脖子
  g.fillStyle = white ? '#fff' : IRON2; g.beginPath(); g.roundRect ? g.roundRect(x0 - 34, hy0 - 26, 68, 46, 16) : g.rect(x0 - 34, hy0 - 26, 68, 46); g.fill();
  if (!white) { g.fillStyle = BRASS; g.fillRect(x0 - 34, hy0 + 8, 68, 5); g.fillRect(x0 - 3, hy0 - 34, 6, 10); }
  const ec = P2() || b.st === 'laser' ? EYE2 : EYE1, er = 8 + b.eye * 14;
  const eg = g.createRadialGradient(ex, ey, 0, ex, ey, er * 2.2); eg.addColorStop(0, `rgba(255,255,230,${Math.min(1, b.eye)})`); eg.addColorStop(.35, `rgba(${ec},${Math.min(1, b.eye)})`); eg.addColorStop(1, `rgba(${ec},0)`);
  g.fillStyle = eg; g.beginPath(); g.arc(ex, ey, er * 2.2, 0, TAU); g.fill();
  g.restore();
  drawArm(0, white);
  g.restore();
}
function drawHazards() {
  const b = boss;
  if (b.st === 'laser') {                                  // 雷射：從獨眼打到地上的一條紅光
    const [ex, ey] = eyePos(), c = P2() ? EYE2 : EYE1;
    g.save(); g.lineCap = 'round';
    g.strokeStyle = `rgba(${c},.35)`; g.lineWidth = 26; g.beginPath(); g.moveTo(ex, ey); g.lineTo(b.gx, GROUND); g.stroke();
    g.strokeStyle = 'rgba(255,250,230,.95)'; g.lineWidth = 7; g.beginPath(); g.moveTo(ex, ey); g.lineTo(b.gx, GROUND); g.stroke();
    const gr = g.createRadialGradient(b.gx, GROUND, 0, b.gx, GROUND, 50); gr.addColorStop(0, 'rgba(255,240,200,.9)'); gr.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = gr; g.beginPath(); g.arc(b.gx, GROUND, 50, PI, TAU); g.fill();
    g.restore();
  }
  for (const h of hazards) {
    if (h.type === 'fist') {
      drawFist(h.x, h.y, h.dir, 0, false, h.side);
      const gr = g.createRadialGradient(h.x - h.dir * 30, h.y, 0, h.x - h.dir * 30, h.y, 30); gr.addColorStop(0, 'rgba(255,230,160,.9)'); gr.addColorStop(1, `rgba(${FIRE},0)`);
      if (h.ph === 'out' || h.ph === 'back') { g.fillStyle = gr; g.beginPath(); g.arc(h.x - h.dir * 30, h.y, 30, 0, TAU); g.fill(); }
    } else if (h.type === 'wave') {
      const gr = g.createLinearGradient(0, GROUND - h.h, 0, GROUND); gr.addColorStop(0, 'rgba(240,240,250,.9)'); gr.addColorStop(1, 'rgba(160,170,190,.6)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(h.x - 24, GROUND); g.quadraticCurveTo(h.x - 10, GROUND - h.h * 1.2, h.x, GROUND - h.h); g.quadraticCurveTo(h.x + 10, GROUND - h.h * 1.2, h.x + 24, GROUND); g.fill();
    } else if (h.type === 'missile' || (h.type === 'drop' && h.delay <= 0)) {
      const down = h.type === 'drop';
      g.save(); g.translate(h.x, h.y); if (down) g.rotate(PI);
      g.fillStyle = '#d8d8e0'; g.beginPath(); g.moveTo(0, -24); g.lineTo(8, -12); g.lineTo(8, 14); g.lineTo(-8, 14); g.lineTo(-8, -12); g.closePath(); g.fill();
      g.fillStyle = '#c0392b'; g.beginPath(); g.moveTo(0, -24); g.lineTo(8, -12); g.lineTo(-8, -12); g.fill();
      g.fillStyle = `rgba(${FIRE},.9)`; g.beginPath(); g.moveTo(-6, 14); g.lineTo(0, 30 + Math.random() * 10); g.lineTo(6, 14); g.fill();
      g.restore();
      if (down) {                                          // 地上的影子：越接近越大越黑
        const kk = clamp(1 - (h.landY - h.y) / 800, 0, 1);
        g.fillStyle = `rgba(0,0,0,${.15 + .4 * kk})`; g.beginPath(); g.ellipse(h.x, h.landY + 2, 14 + 40 * kk, 5, 0, 0, TAU); g.fill();
      }
    } else if (h.type === 'boom') {
      const kk = 1 - h.t / .4, r = 30 + kk * 60;
      const gr = g.createRadialGradient(h.x, h.y - 20, 0, h.x, h.y - 20, r); gr.addColorStop(0, `rgba(255,240,200,${1 - kk})`); gr.addColorStop(.5, `rgba(${FIRE},${.8 * (1 - kk)})`); gr.addColorStop(1, `rgba(${FIRE},0)`);
      g.fillStyle = gr; g.beginPath(); g.arc(h.x, h.y - 20, r, 0, TAU); g.fill();
    }
  }
}

// ---------------------------------------------------------------------
// 場景：蒸汽工廠
// ---------------------------------------------------------------------
function gear(c, x, y, r, teeth, a, col) {
  c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = col; c.beginPath();
  for (let i = 0; i < teeth * 2; i++) { const q = i / (teeth * 2) * TAU, rr = i % 2 ? r : r * 1.14; c.lineTo(Math.cos(q) * rr, Math.sin(q) * rr); }
  c.closePath(); c.fill(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(0, 0, r * .35, 0, TAU); c.fill(); c.restore();
}
function paintBG(c) {
  let gr = c.createLinearGradient(0, 0, 0, VH); gr.addColorStop(0, '#11161d'); gr.addColorStop(.6, '#1f2a33'); gr.addColorStop(1, '#2c3740');
  c.fillStyle = gr; c.fillRect(0, 0, VW, VH);
  // 遠方的大窗戶（透出一點光）
  for (let i = 0; i < 5; i++) { const x = 120 + i * 270; c.fillStyle = 'rgba(120,160,170,.08)'; c.fillRect(x, 80, 160, 300); c.strokeStyle = 'rgba(30,40,48,.9)'; c.lineWidth = 6; c.strokeRect(x, 80, 160, 300); c.beginPath(); c.moveTo(x + 80, 80); c.lineTo(x + 80, 380); c.moveTo(x, 230); c.lineTo(x + 160, 230); c.stroke(); }
  // 管線
  c.strokeStyle = '#2a333c'; c.lineWidth = 18; c.beginPath(); c.moveTo(0, 440); c.lineTo(400, 440); c.lineTo(400, 120); c.lineTo(1100, 120); c.lineTo(1100, 470); c.lineTo(VW, 470); c.stroke();
  c.strokeStyle = 'rgba(200,151,60,.35)'; c.lineWidth = 3; c.stroke();
  // 地面：鐵板＋鉚釘
  gr = c.createLinearGradient(0, GROUND, 0, VH); gr.addColorStop(0, '#4a525c'); gr.addColorStop(1, '#22282e');
  c.fillStyle = gr; c.fillRect(0, GROUND, VW, VH - GROUND);
  c.fillStyle = 'rgba(240,196,106,.6)'; c.fillRect(0, GROUND, VW, 2);
  for (let x = 0; x < VW; x += 120) { c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x, GROUND, 2, VH - GROUND); c.fillStyle = 'rgba(240,196,106,.5)'; c.beginPath(); c.arc(x + 12, GROUND + 12, 2.5, 0, TAU); c.arc(x + 108, GROUND + 12, 2.5, 0, TAU); c.fill(); }
}
function drawBack() {                                       // 會轉的大齒輪（背景）
  gear(g, 230, 300, 120, 14, timer * .2, 'rgba(40,50,60,.85)');
  gear(g, 395, 175, 70, 10, -timer * .34 + .1, 'rgba(50,60,70,.85)');
  gear(g, 1220, 260, 150, 18, -timer * .15, 'rgba(36,45,54,.85)');
}
function drawPlat(pl) {                                     // 鐵格子走道
  g.fillStyle = '#3a424c'; g.fillRect(pl.x, pl.y, pl.w, 12);
  g.fillStyle = BRASS; g.fillRect(pl.x, pl.y, pl.w, 3);
  g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 2; g.beginPath(); for (let x = pl.x + 10; x < pl.x + pl.w; x += 14) { g.moveTo(x, pl.y + 4); g.lineTo(x - 6, pl.y + 12); } g.stroke();
  g.fillStyle = '#2a3038'; g.fillRect(pl.x + 16, pl.y + 12, 8, 26); g.fillRect(pl.x + pl.w - 24, pl.y + 12, 8, 26);
}

BOSSES['steam-golem'] = {
  name: '齒輪機兵', name2: '齒輪機兵・過載',
  create, update, updateHazards, draw, drawHazards, hzBox, onDamage, slashHazards,
  status: b => b.st === 'overheat' ? '過熱！' : '',
  paintBG, drawBack, drawPlat, noSnow: true, band: ['#3a424c', '#1a1e24'],
  debug: { go: a => { boss.chain = 0; boss.move = a; faceP(); setBoss('tele_' + a, W1[a]); } },
  hint: b => b.phase === 2 ? '提示：每出三招會過熱、胸口打開，是大破綻；身體前傾背上噴火＝要衝刺了，站上平台或衝刺穿過去' : '提示：雷射掃到腳邊時跳起來；火箭拳飛出去後還會飛回來，不要站在回程的路上'
};
})();
