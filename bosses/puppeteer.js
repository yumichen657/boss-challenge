// =====================================================================
// Boss：懸絲傀儡師（第 7 關）
// 戴白色面具的傀儡師浮在舞台上空，用絲線操控兩隻木偶跟你打。前搖全部用動作表現：
//   劍偶：手臂被絲線往上一扯、劍舉高 → 往前衝刺斬（第二階段：轉著圈追過來）
//   炮偶：炮管手臂抬起、炮口越來越亮 → 射出三顆砲彈（拋物線）；第二階段五顆
//   傀儡師・絲線切割：雙手張開、手指一彈 → 舞台上浮現幾條細細的絲線（一直抖、越來越亮）→ 猛然拉緊（碰到就受傷）
//   傀儡師・牽絲（第二階段）：手往後一拉 → 射出一條絲線，被纏到會被拉到半空中
// 木偶被打倒會散掉，過一陣子傀儡師會把它重新拉起來；兩隻都倒下時傀儡師會慌張地掉下來（大破綻）
// 絲線反噬：木偶被打倒時，連著它的絲線會發亮，一顆光珠順著絲線衝回傀儡師 → 扣傀儡師 15 點血
//   （傀儡師飄在高處不好打，打木偶也能削它的血）
// 傀儡師本體一直都打得到，但飄在高處：要從平台跳上去，或趁它掉下來的時候打
// 所有狀態都存在 boss（木偶在 boss.pups 裡）和 hazards 裡（錄影工具才能存檔／讀檔）
// =====================================================================
(() => {
const HP = 170, PUP_HP = 18, HOVER = 365, SNAP_DMG = 15, SNAP_T = .35;   // 打倒一隻木偶扣傀儡師 15 點（光珠 0.35 秒飛到）
const SILK = '226,232,255', CRIM = '190,40,70', GOLD = '240,200,120', WOOD = '#b98a5a', WOOD2 = '#8a5f3a';
const P2 = () => boss.phase === 2, K = () => P2() ? .82 : 1;
const cx = () => boss.x + boss.w / 2, cy = () => boss.y + boss.h / 2;
const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2;
function pup(kind, x) { return { kind, x, y: GROUND - 84, w: 40, h: 84, face: -1, hp: PUP_HP, maxHp: PUP_HP, st: 'rise', t: .8, tMax: .8, flash: 0, vx: 0, down: 0, arm: 0, spin: 0 }; }

function create() {
  return { x: 900, y: HOVER - 45, w: 60, h: 90, face: -1, hp: HP, maxHp: HP, phase: 1,
    st: 'intro', t: 1.4, tMax: 1.4, flash: 0, ph: 0, hand: 0, pull: 0, fall: 0, atkT: 2.5, last: '',
    pups: [pup('sword', 700), pup('cannon', 1180)], snaps: [] };
}
const alive = q => q.st !== 'down' && q.st !== 'rise';
function setP(q, st, t) { t = teleTime(st, t, q); q.st = st; q.t = t; q.tMax = t; }   // 木偶的前搖也拉長（js/telegraph.js）
function faceTo(q) { q.face = pcx() > q.x + q.w / 2 ? 1 : -1; }

// ---------------------------------------------------------------------
// 傀儡師
// ---------------------------------------------------------------------
function update(dt) {
  const b = boss, p = player;
  b.flash -= dt; b.t -= dt; b.ph += dt;
  // 絲線反噬：光珠飛到傀儡師 → 扣血（damageBoss：一樣會換階段、打倒就贏）
  for (let i = b.snaps.length - 1; i >= 0; i--) {
    const sn = b.snaps[i]; sn.t -= dt;
    if (sn.t > 0) continue;
    b.snaps.splice(i, 1);
    if (b.st === 'dead' || state !== 'play') continue;
    const [hx, hy] = handPos(sn.i);
    damageBoss(SNAP_DMG, { x: hx - 10, y: hy - 10, w: 20, h: 20 }, true);
    for (let j = 0; j < 10; j++) parts.push({ spark: true, x: hx, y: hy, vx: Math.cos(j / 10 * TAU) * 420, vy: Math.sin(j / 10 * TAU) * 420, drag: 6, gv: 300, life: .35, max: .35, c: CRIM, w: 2 });
    tone(220, .25, 'sawtooth', .07, -.4);
    if (b.st === 'dead') return;
  }
  const k = b.tMax ? clamp(1 - b.t / b.tMax, 0, 1) : 1;
  let hand = 0, pull = 0;
  const hoverY = HOVER - 45 + Math.sin(b.ph * 1.6) * 10;
  const drift = (sp) => { const tx = clamp(VW - pcx(), 340, VW - 340) - b.w / 2;   // 傀儡師會躲你：飄到你的另一邊
    b.x += clamp(tx - b.x, -sp * dt, sp * dt); b.face = pcx() > cx() ? 1 : -1; };

  switch (b.st) {
    case 'intro': b.y = hoverY - 60 * (1 - k); if (b.t <= 0) setBoss('idle', .5); break;
    case 'idle': {
      drift(P2() ? 110 : 80); b.y += (hoverY - b.y) * Math.min(1, dt * 4);
      if (!b.pups.some(alive) && b.t <= 0) { b.chain = 0; setBoss('fall', .5); tone(500, .4, 'sine', .08, .3); break; }   // 兩隻木偶都倒了：慌張地掉下來
      b.atkT -= dt;
      if (b.atkT <= 0 && b.t <= 0) {
        let a = P2() && Math.random() < .4 ? 'yank' : 'threads'; if (a === 'yank' && b.last === 'yank') a = 'threads';
        b.last = a; setBoss('tele_' + a, (a === 'threads' ? .55 : .6) * K());
      }
      break;
    }
    // ---- 絲線切割 ----
    case 'tele_threads':
      hand = k; b.y += (hoverY - b.y) * Math.min(1, dt * 4);
      if (b.t <= 0) {
        const n = P2() ? 6 : 4;
        for (let i = 0; i < n; i++) {
          const ox = pcx() + rand(-90, 90), oy = pcy() + rand(-70, 50), a = (Math.random() < .5 ? 0 : PI / 2) + rand(-.75, .75);
          hazards.push({ type: 'thread', x: ox, y: oy, a, warn: (P2() ? .75 : .9) + i * .12, act: .16, life: 2 });
        }
        tone(1800, .1, 'triangle', .05, .7); setBoss('cast', .5);
      }
      break;
    case 'cast': hand = 1; if (b.t <= 0) { b.atkT = rand(1.3, 1.9) * K(); setBoss('idle', 0); } break;
    // ---- 牽絲（第二階段）----
    case 'tele_yank': pull = k; drift(30); if (b.t <= 0) { fireYank(); setBoss('cast', .4); } break;

    // ---- 慌張掉下來（大破綻）----
    case 'fall': b.fall = k; b.y += ((GROUND - 140) - b.y) * Math.min(1, dt * 6); if (b.t <= 0) { shake = 6; dust(cx(), GROUND, 10); setBoss('exposed', 2.8 * (P2() ? .85 : 1)); } break;
    case 'exposed':
      b.fall = 1; b.y = GROUND - 140 + Math.sin(b.ph * 8) * 2;
      if (Math.random() < dt * 6) glint(cx() + rand(-30, 30), b.y + rand(0, 40), SILK, 0, -40, .5);
      if (b.t <= 0) { setBoss('rise', .7); for (const q of b.pups) if (!alive(q)) revive(q); }
      break;
    case 'rise': b.fall = 1 - k; b.y += (hoverY - b.y) * Math.min(1, dt * 5); if (b.t <= 0) { b.atkT = 1.2; setBoss('idle', .3); } break;

    case 'roar':                                           // 第二階段：大笑，兩隻木偶一起被拉起來
      hand = 1; b.y += (hoverY - 30 - b.y) * Math.min(1, dt * 4);
      if (b.t < 1.2 && !b.sub) { b.sub = 1; for (const q of b.pups) revive(q); for (let i = 0; i < 3; i++) ring(cx(), cy(), CRIM, i * .15); }
      if (b.t <= 0) { b.atkT = 1.5; setBoss('idle', .3); }
      break;
    case 'dead':
      b.y = Math.min(GROUND - b.h, b.y + 200 * dt); for (const q of b.pups) if (alive(q)) { setP(q, 'down', 99); q.down = 99; }
      if (Math.random() < dt * 20) glint(cx() + rand(-40, 40), b.y + rand(0, 80), SILK, rand(-60, 60), rand(-80, 0), .6);
      break;
  }
  const s = 1 - Math.exp(-dt * 12);
  b.hand += (hand - b.hand) * s; b.pull += (pull - b.pull) * s;
  if (b.st !== 'fall' && b.st !== 'exposed' && b.st !== 'rise') b.fall += (0 - b.fall) * s;
  for (const q of b.pups) updatePup(q, dt);
}
function revive(q) { q.hp = q.maxHp; setP(q, 'rise', .8); q.down = 0; tone(700, .3, 'sine', .05, 1.8); }
function fireYank() {
  const b = boss, x0 = cx() - b.face * 26, y0 = cy() - 10, a = Math.atan2(pcy() - y0, pcx() - x0);
  hazards.push({ type: 'yank', x: x0, y: y0, vx: Math.cos(a) * 760, vy: Math.sin(a) * 760, life: 1.3 });
  SFX.slash(); tone(1300, .2, 'triangle', .05, .5);
}

// ---------------------------------------------------------------------
// 木偶
// ---------------------------------------------------------------------
function updatePup(q, dt) {
  const p = player, b = boss;
  q.flash -= dt; q.t -= dt;
  const k = q.tMax ? clamp(1 - q.t / q.tMax, 0, 1) : 1, qc = q.x + q.w / 2, d = pcx() - qc;
  let arm = 0;
  switch (q.st) {
    case 'rise': if (q.t <= 0) setP(q, 'idle', .5); break;
    case 'down': q.down -= dt; if (q.down <= 0 && b.st !== 'dead' && b.st !== 'fall' && b.st !== 'exposed') revive(q); break;
    case 'idle': faceTo(q); if (q.t <= 0) setP(q, 'walk', rand(.3, .6) * K()); break;
    case 'walk': {
      faceTo(q);
      if (q.kind === 'sword') { if (Math.abs(d) > 150) q.x += Math.sign(d) * (P2() ? 150 : 120) * dt; }
      else { const want = Math.abs(d) < 380 ? -Math.sign(d) : Math.abs(d) > 620 ? Math.sign(d) : 0; q.x += want * 100 * dt; }   // 炮偶保持距離
      q.x = clamp(q.x, 20, VW - 20 - q.w);
      if (q.t <= 0) {
        if (q.kind === 'sword') setP(q, P2() && Math.random() < .45 ? 'tele_spin' : 'tele_lunge', .55 * K());
        else setP(q, 'tele_fire', .7 * K());
      }
      break;
    }
    // 劍偶：衝刺斬
    case 'tele_lunge': faceTo(q); arm = k; if (q.t <= 0) { q.vx = q.face * 900; SFX.dash(); setP(q, 'lunge', .34); } break;
    case 'lunge': {
      arm = -1; q.x += q.vx * dt; q.vx *= Math.exp(-dt * 2.5); q.x = clamp(q.x, 20, VW - 20 - q.w);
      const hb = { x: q.face > 0 ? q.x + q.w - 6 : q.x - 70, y: q.y + 10, w: 76, h: 60 };
      if (hitBox(p, hb)) hurtPlayer(1, qc);
      if (q.t <= 0) setP(q, 'recover', .8 * K());
      break;
    }
    // 劍偶（第二階段）：轉著圈追過來
    case 'tele_spin': arm = 1; q.spin += dt * 10 * k; if (q.t <= 0) { setP(q, 'spin', 1.3); tone(600, .3, 'sawtooth', .05, 1.5); } break;
    case 'spin': {
      arm = .3; q.spin += dt * 26; q.x += Math.sign(d) * 330 * dt; q.x = clamp(q.x, 20, VW - 20 - q.w);
      if (hitBox(p, { x: q.x - 40, y: q.y + 10, w: q.w + 80, h: 60 })) hurtPlayer(1, qc);
      if (Math.random() < .5) spark(qc + rand(-50, 50), q.y + 40, 1, SILK, 300, PI);
      if (q.t <= 0) setP(q, 'recover', .9);
      break;
    }
    // 炮偶：拋物線砲彈
    case 'tele_fire': faceTo(q); arm = k; if (Math.random() < dt * 25 * k) spark(qc + q.face * 40, q.y + 28, 1, GOLD, 120, PI); if (q.t <= 0) { fireCannon(q); setP(q, 'recover', .8 * K()); } break;
    case 'recover': if (q.t <= 0) setP(q, 'idle', rand(.2, .5)); break;
  }
  q.arm += (arm - q.arm) * (1 - Math.exp(-dt * 14));
}
function fireCannon(q) {
  const n = P2() ? 5 : 3, x0 = q.x + q.w / 2 + q.face * 40, y0 = q.y + 26;
  for (let i = 0; i < n; i++) {
    const tx = clamp(pcx() + (i - (n - 1) / 2) * 110, 30, VW - 30), T = .85 + Math.abs(i - (n - 1) / 2) * .08;
    hazards.push({ type: 'ball', x: x0, y: y0, vx: (tx - x0) / T, vy: (GROUND - 10 - y0 - .5 * 1500 * T * T) / T });
  }
  flare(x0, y0, 90, GOLD, .18); SFX.slam(); noiseBurst(.2, .15, 500);
}

// ---------------------------------------------------------------------
// 攻擊物
// ---------------------------------------------------------------------
function threadEnds(h) { const L = 2200, dx = Math.cos(h.a) * L, dy = Math.sin(h.a) * L; return [h.x - dx, h.y - dy, h.x + dx, h.y + dy]; }
function segDist(px, py, x0, y0, x1, y1) { const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1, t = clamp(((px - x0) * dx + (py - y0) * dy) / L2, 0, 1); return Math.hypot(px - (x0 + dx * t), py - (y0 + dy * t)); }
function hzBox(h) {
  if (h.type === 'ball') return { x: h.x - 13, y: h.y - 13, w: 26, h: 26 };
  if (h.type === 'yank') return { x: h.x - 12, y: h.y - 12, w: 24, h: 24 };
  return null;
}
function updateHazards(dt) {
  const p = player;
  for (const h of hazards) {
    if (h.type === 'thread') {
      if (h.warn > 0) { h.warn -= dt; if (h.warn <= 0) { tone(2400, .08, 'square', .04, .3); noiseBurst(.06, .08, 4000); } continue; }
      h.act -= dt; if (h.act <= 0) { h.dead = true; continue; }
      const [x0, y0, x1, y1] = threadEnds(h);
      if (nearD(Math.min(...[[pcx(), p.y + 6], [pcx(), pcy()], [pcx(), p.y + p.h - 6]].map(([qx, qy]) => segDist(qx, qy, x0, y0, x1, y1))), 9 + 10)) hurtPlayer(1, h.x);
    } else if (h.type === 'ball') {
      h.vy += 1500 * dt; h.x += h.vx * dt; h.y += h.vy * dt;
      const sy = h.y >= GROUND ? GROUND : PLATS.some(pl => h.x > pl.x && h.x < pl.x + pl.w && h.y >= pl.y && h.y - h.vy * dt <= pl.y) ? h.y : null;
      if (sy !== null) { h.dead = true; spark(h.x, sy, 10, GOLD, 400, .9, -PI / 2); dust(h.x, sy, 6); noiseBurst(.1, .1, 700); }
    } else if (h.type === 'yank') {
      h.life -= dt; h.x += h.vx * dt; h.y += h.vy * dt; if (h.life <= 0 || h.y > GROUND || h.x < -40 || h.x > VW + 40) h.dead = true;
    }
    const box = hzBox(h);
    if (box && !h.dead && overlap(p, box)) {
      if (h.type === 'yank') {                              // 被纏住：拉到傀儡師下面的半空中
        if (p.dodgeT <= 0 && p.inv <= 0) { const dx = cx() - pcx(); p.vx = clamp(dx * 2.4, -900, 900); p.vy = -720; p.ground = false; }
        hurtPlayer(1, h.x); h.dead = true;
      } else { hurtPlayer(1, h.x); h.dead = true; }
    }
  }
  hazards = hazards.filter(h => !h.dead);
}
function slashHazards(hb) {                                // 砲彈、牽絲可以用武器打掉
  for (const h of hazards) if ((h.type === 'ball' || h.type === 'yank') && !h.dead && overlap(hb, hzBox(h))) { h.dead = true; spark(h.x, h.y, 8, h.type === 'ball' ? GOLD : SILK, 400, PI); SFX.shatter(); }
}
function onDamage(b) {
  if (b.phase === 1 && b.hp <= HP / 2) { b.phase = 2; hazards = []; setBoss('roar', 1.6); SFX.roar(); }
}
const targets = () => boss.pups.filter(alive);
function targetDown(q) {                                   // 木偶被打倒：散掉，過一陣子再被拉起來；絲線反噬傀儡師
  q.hp = 0; setP(q, 'down', 99); q.down = P2() ? 4.5 : 6;
  boss.snaps.push({ i: boss.pups.indexOf(q), x: q.x + q.w / 2, y: q.y + 20, t: SNAP_T });
  tone(1400, .12, 'triangle', .06, -.6);
  for (let i = 0; i < 14; i++) parts.push({ x: q.x + rand(0, q.w), y: q.y + rand(0, q.h), vx: rand(-200, 200), vy: rand(-400, -100), life: .8, max: .8, c: '185,138,90', r: rand(2, 4), grav: 1 });
  SFX.shatter(); tone(300, .3, 'triangle', .07, .5); shake = Math.max(shake, 5);
}

// ---------------------------------------------------------------------
// 畫
// ---------------------------------------------------------------------
function handPos(side) { const b = boss, s = side ? 1 : -1; return [cx() + s * (30 + b.hand * 26), b.y + 40 - b.hand * 26 + b.pull * 10 * s]; }
function drawPup(q) {
  const white = q.flash > 0, f = q.face, down = q.st === 'down', rise = q.st === 'rise' ? clamp(1 - q.t / q.tMax, 0, 1) : 1;
  const x = q.x + q.w / 2, base = GROUND, slump = down ? 1 : 1 - rise;
  g.save(); g.translate(x, base);
  if (q.st === 'spin' || q.st === 'tele_spin') g.scale(Math.cos(q.spin), 1);
  const bob = Math.sin(timer * 6 + q.x) * 2 * (1 - slump), headY = -74 + slump * 54 + bob, hipY = -36 + slump * 30;
  const wood = white ? '#fff' : WOOD, wood2 = white ? '#fff' : WOOD2;
  g.strokeStyle = wood2; g.lineWidth = 6; g.lineCap = 'round';
  // 腿（關節是小圓球）
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 5, hipY); g.lineTo(s * 9 + (down ? s * 16 : 0), -16 + slump * 10); g.lineTo(s * 8 + (down ? s * 26 : 0), 0); g.stroke(); g.fillStyle = wood; g.beginPath(); g.arc(s * 9 + (down ? s * 16 : 0), -16 + slump * 10, 3.5, 0, TAU); g.fill(); }
  // 身體
  g.fillStyle = wood; g.beginPath(); g.ellipse(0, (hipY + headY) / 2 + 4, 13, (hipY - headY) / 2 - 2, slump * f * .8, 0, TAU); g.fill();
  g.fillStyle = q.kind === 'sword' ? `rgba(${CRIM},.85)` : 'rgba(60,80,140,.85)'; g.fillRect(-12, (hipY + headY) / 2 - 6, 24, 12);   // 小背心（分辨兩隻）
  // 頭：圓圓的木頭臉，畫上去的眼睛
  g.fillStyle = white ? '#fff' : '#e9cfa8'; g.beginPath(); g.arc(down ? f * 18 : 0, headY, 12, 0, TAU); g.fill();
  if (!white) { g.fillStyle = '#2a1a12'; g.fillRect((down ? f * 18 : 0) + f * 3, headY - 3, 3, 3); g.fillRect((down ? f * 18 : 0) + f * 8, headY - 3, 3, 3); g.strokeStyle = '#b2453a'; g.lineWidth = 1.5; g.beginPath(); g.arc((down ? f * 18 : 0) + f * 6, headY + 3, 3, .2, PI - .2); g.stroke(); }
  // 手：劍或炮管（arm＞0 舉高，＜0 揮出去）
  const shY = headY + 18, a = q.kind === 'sword' ? (q.arm > 0 ? -2.6 * q.arm : .9 * (1 + q.arm) + .1) : (-.6 - q.arm * .9), ax = f * Math.sin(PI / 2 + a) * 26, ay = shY - Math.cos(PI / 2 + a) * 26;
  if (!down) {
    g.strokeStyle = wood2; g.lineWidth = 5; g.beginPath(); g.moveTo(f * 8, shY); g.lineTo(f * 8 + ax * .8, ay); g.stroke();
    if (q.kind === 'sword') {
      const dx = f * Math.sin(PI / 2 + a), dy = -Math.cos(PI / 2 + a);
      g.strokeStyle = white ? '#fff' : '#e8eefc'; g.lineWidth = 4; g.beginPath(); g.moveTo(f * 8 + ax * .8, ay); g.lineTo(f * 8 + ax * .8 + dx * 44, ay + dy * 44); g.stroke();
    } else {
      g.save(); g.translate(f * 8 + ax * .6, ay); g.rotate(f > 0 ? a + PI / 2 - PI / 2 : PI - a); g.fillStyle = white ? '#fff' : '#3c3f4a'; g.fillRect(0, -7, 34, 14); g.fillStyle = white ? '#fff' : `rgb(${GOLD})`; g.fillRect(30, -8, 6, 16); g.restore();
    }
  }
  g.restore();
}
function drawStrings() {                                    // 傀儡師手上的絲線連到木偶（裝飾，不是攻擊）
  const b = boss;
  b.pups.forEach((q, i) => {
    if (q.st === 'down' && b.st !== 'dead') return;
    const [hx, hy] = handPos(i), x = q.x + q.w / 2, rise = q.st === 'rise' ? clamp(1 - q.t / q.tMax, 0, 1) : 1;
    g.strokeStyle = `rgba(${SILK},${.28 * rise})`; g.lineWidth = 1;
    g.beginPath(); for (const [ox, oy] of [[0, -74], [-12, -50], [14, -50]]) { g.moveTo(hx, hy); g.lineTo(x + ox * q.face, GROUND + oy); } g.stroke();
  });
}
function drawSnaps() {                                      // 絲線反噬：一條發亮的線從木偶連到傀儡師的手，光珠順著線衝上去
  const b = boss;
  for (const sn of b.snaps) {
    const [hx, hy] = handPos(sn.i), k = 1 - sn.t / SNAP_T, e = k * k;
    const bx = sn.x + (hx - sn.x) * e, by = sn.y + (hy - sn.y) * e;
    g.save(); g.globalCompositeOperation = 'lighter';
    g.strokeStyle = `rgba(${CRIM},${.5 + .4 * Math.sin(k * 30)})`; g.lineWidth = 4;
    g.beginPath(); g.moveTo(sn.x, sn.y); g.lineTo(hx, hy); g.stroke();
    g.strokeStyle = `rgba(255,230,235,.9)`; g.lineWidth = 1.5; g.beginPath(); g.moveTo(sn.x, sn.y); g.lineTo(hx, hy); g.stroke();
    const gr = g.createRadialGradient(bx, by, 0, bx, by, 22);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.4, `rgba(${CRIM},.9)`); gr.addColorStop(1, `rgba(${CRIM},0)`);
    g.fillStyle = gr; g.beginPath(); g.arc(bx, by, 22, 0, TAU); g.fill();
    g.restore();
  }
}
function draw() {
  const b = boss, white = b.flash > 0, x = cx(), y = b.y, f = b.face;
  for (const q of b.pups) drawPup(q);
  drawStrings(); drawSnaps();
  g.save(); if (b.st === 'dead') g.globalAlpha = clamp(b.t / 2, 0, 1);
  const tilt = b.fall * .5 * Math.sin(b.ph * 10);
  g.translate(x, y + 45); g.rotate(tilt); g.translate(-x, -(y + 45));
  // 長外套（下擺像布幕一樣飄）
  const gr = g.createLinearGradient(0, y + 10, 0, y + 100); gr.addColorStop(0, white ? '#fff' : '#5a1428'); gr.addColorStop(1, white ? '#fff' : '#230812');
  g.fillStyle = gr; g.beginPath(); g.moveTo(x - 14, y + 14); g.lineTo(x + 14, y + 14);
  for (let i = 0; i <= 6; i++) g.lineTo(x + 26 - i * 52 / 6, y + 96 + Math.sin(b.ph * 3 + i) * 5 + (i % 2) * 6);
  g.closePath(); g.fill();
  if (!white) { g.strokeStyle = `rgba(${GOLD},.8)`; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y + 18); g.lineTo(x, y + 90); g.stroke(); }
  // 手臂和手上的十字操縱桿
  for (const side of [0, 1]) {
    const [hx, hy] = handPos(side), sx = x + (side ? 12 : -12);
    g.strokeStyle = white ? '#fff' : '#3d0f1d'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(sx, y + 22); g.lineTo(hx, hy); g.stroke();
    g.strokeStyle = white ? '#fff' : '#d9b77a'; g.lineWidth = 3; g.beginPath(); g.moveTo(hx - 12, hy - 4); g.lineTo(hx + 12, hy - 4); g.moveTo(hx, hy - 14); g.lineTo(hx, hy + 6); g.stroke();
  }
  // 頭：白色面具（一邊笑、一邊哭）、高高的禮帽
  g.fillStyle = white ? '#fff' : '#f3efe8'; g.beginPath(); g.ellipse(x, y + 2, 14, 17, 0, 0, TAU); g.fill();
  if (!white) {
    g.fillStyle = '#1a0a10'; g.beginPath(); g.ellipse(x - 5, y - 1, 2.5, 4, .3, 0, TAU); g.ellipse(x + 5, y - 1, 2.5, 4, -.3, 0, TAU); g.fill();
    g.strokeStyle = '#1a0a10'; g.lineWidth = 1.6; g.beginPath(); g.arc(x - 3, y + 8, 5, .3, PI - .5); g.stroke();
    g.fillStyle = `rgb(${CRIM})`; g.beginPath(); g.moveTo(x + 5, y + 3); g.lineTo(x + 7, y + 10); g.lineTo(x + 3, y + 10); g.fill();   // 面具上的紅色淚痕
  }
  g.fillStyle = white ? '#fff' : '#14060b'; g.fillRect(x - 20, y - 16, 40, 5); g.fillRect(x - 12, y - 44, 24, 30);
  if (!white) { g.fillStyle = `rgb(${CRIM})`; g.fillRect(x - 12, y - 22, 24, 5); }
  g.restore();
}
function drawHazards() {
  for (const h of hazards) {
    if (h.type === 'thread') {
      const [x0, y0, x1, y1] = threadEnds(h), warn = h.warn > 0;
      g.save();
      if (warn) {                                          // 浮現：細細的、一直抖、越來越亮
        const k = clamp(1 - h.warn / 1.2, 0, 1), j = Math.sin(timer * 60 + h.x) * 2 * (1 - k);
        g.strokeStyle = `rgba(${SILK},${.12 + .45 * k})`; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, y0 + j); g.lineTo(h.x, h.y - j); g.lineTo(x1, y1 + j); g.stroke();
      } else {                                             // 拉緊：一道亮白色的線
        g.strokeStyle = `rgba(${CRIM},.6)`; g.lineWidth = 9; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 2.5; g.stroke();
      }
      g.restore();
    } else if (h.type === 'ball') {
      g.fillStyle = '#2b2d36'; g.beginPath(); g.arc(h.x, h.y, 13, 0, TAU); g.fill();
      g.fillStyle = `rgba(${GOLD},.8)`; g.beginPath(); g.arc(h.x - 4, h.y - 4, 4, 0, TAU); g.fill();
    } else if (h.type === 'yank') {
      g.strokeStyle = `rgba(${SILK},.7)`; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx(), cy() - 10); g.lineTo(h.x, h.y); g.stroke();
      g.fillStyle = `rgba(${SILK},1)`; g.beginPath(); g.arc(h.x, h.y, 7, 0, TAU); g.fill();
      g.strokeStyle = `rgba(${CRIM},.9)`; g.lineWidth = 2; g.beginPath(); g.arc(h.x, h.y, 11, 0, TAU); g.stroke();
    }
  }
}

// ---------------------------------------------------------------------
// 場景：劇場的舞台
// ---------------------------------------------------------------------
function paintBG(c) {
  let gr = c.createLinearGradient(0, 0, 0, VH); gr.addColorStop(0, '#0c0609'); gr.addColorStop(.6, '#1e0d14'); gr.addColorStop(1, '#2c121c');
  c.fillStyle = gr; c.fillRect(0, 0, VW, VH);
  // 背幕上的月亮與星星（畫的佈景）
  c.fillStyle = 'rgba(240,220,180,.12)'; c.beginPath(); c.arc(720, 260, 150, 0, TAU); c.fill();
  c.fillStyle = 'rgba(240,220,180,.18)'; c.beginPath(); c.arc(720, 260, 110, 0, TAU); c.fill();
  for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(240,220,180,${rand(.1, .35)})`; c.fillRect(rand(180, VW - 180), rand(40, 460), 2, 2); }
  // 兩邊和上面的紅色布幕
  for (const side of [0, 1]) {
    const x0 = side ? VW - 170 : 0;
    gr = c.createLinearGradient(x0, 0, x0 + 170, 0); gr.addColorStop(0, '#5e0f22'); gr.addColorStop(.5, '#8c1b33'); gr.addColorStop(1, '#4a0b1a');
    c.fillStyle = gr; c.fillRect(x0, 0, 170, GROUND);
    c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 3; for (let x = x0 + 20; x < x0 + 170; x += 28) { c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x + 8, GROUND / 2, x, GROUND); c.stroke(); }
  }
  c.fillStyle = '#6e1428'; c.beginPath(); c.moveTo(0, 0); c.lineTo(VW, 0); c.lineTo(VW, 60);
  for (let x = VW; x >= 0; x -= 80) c.quadraticCurveTo(x - 40, 110, x - 80, 60);
  c.closePath(); c.fill();
  c.fillStyle = `rgba(${GOLD},.8)`; c.fillRect(0, 56, VW, 4);
  // 舞台地板
  gr = c.createLinearGradient(0, GROUND, 0, VH); gr.addColorStop(0, '#5a3a24'); gr.addColorStop(1, '#2a180e');
  c.fillStyle = gr; c.fillRect(0, GROUND, VW, VH - GROUND);
  c.fillStyle = `rgba(${GOLD},.7)`; c.fillRect(0, GROUND, VW, 2);
  c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 1.5; for (let x = 0; x < VW; x += 90) { c.beginPath(); c.moveTo(x, GROUND); c.lineTo(x - 30, VH); c.stroke(); }
}
function drawBack() {                                       // 兩道慢慢移動的聚光燈
  for (let i = 0; i < 2; i++) {
    const x = VW / 2 + Math.sin(timer * .35 + i * 2.2) * 420, gr = g.createLinearGradient(0, 60, 0, GROUND);
    gr.addColorStop(0, 'rgba(255,240,200,.0)'); gr.addColorStop(1, 'rgba(255,240,200,.07)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(x - 20, 60); g.lineTo(x + 20, 60); g.lineTo(x + 140, GROUND); g.lineTo(x - 140, GROUND); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,240,200,.06)'; g.beginPath(); g.ellipse(x, GROUND, 140, 12, 0, 0, TAU); g.fill();
  }
}
function drawPlat(pl) {                                     // 用繩子吊著的木板
  g.strokeStyle = 'rgba(200,180,150,.35)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(pl.x + 12, pl.y); g.lineTo(pl.x + 12, 60); g.moveTo(pl.x + pl.w - 12, pl.y); g.lineTo(pl.x + pl.w - 12, 60); g.stroke();
  g.fillStyle = '#6b4428'; g.fillRect(pl.x, pl.y, pl.w, 14);
  g.fillStyle = `rgba(${GOLD},.7)`; g.fillRect(pl.x, pl.y, pl.w, 2);
  g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 1; g.beginPath(); for (let x = pl.x + 40; x < pl.x + pl.w; x += 40) { g.moveTo(x, pl.y + 2); g.lineTo(x, pl.y + 14); } g.stroke();
}

BOSSES.puppeteer = {
  deflect: {                                                      // 黃光彈刀（js/deflect.js）：木偶的突刺 → 彈掉的木偶直接倒下
    tele: b => b.pups.find(q => alive(q) && q.st === 'tele_lunge') || null,
    atk: b => b.pups.find(q => alive(q) && q.st === 'lunge') || null,
    rest: (b, q) => { if (q && q !== b) { q.vx = 0; targetDown(q); } }
  },
  name: '懸絲傀儡師', name2: '懸絲傀儡師・終幕',
  create, update, updateHazards, draw, drawHazards, hzBox, onDamage, slashHazards, targets, targetDown,
  status: b => b.st === 'exposed' ? '破綻！' : '',
  paintBG, drawBack, drawPlat, noSnow: true, band: ['#5a3a24', '#1e100a'],
  debug: { go: a => { if (a === 'threads' || a === 'yank') setBoss('tele_' + a, .55); else if (a === 'fall') { for (const q of boss.pups) targetDown(q); } else { const q = boss.pups.find(q => q.kind === (a === 'fire' ? 'cannon' : 'sword')); if (q && alive(q)) setP(q, 'tele_' + a, .6); } } },
  hint: b => b.phase === 2 ? '提示：打倒木偶也會扣傀儡師的血。手往後一拉＝要射絲線把你拉上去，可以用武器砍斷；劍偶轉圈時往反方向跑' : '提示：打倒木偶也會扣傀儡師的血。絲線浮現後會猛然拉緊，趁還在抖的時候離開那條線；把兩隻木偶都打倒，傀儡師會掉下來'
};
})();
