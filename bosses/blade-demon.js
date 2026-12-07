// =====================================================================
// Boss：劍鬼・朧月（blade-demon）
// 拿刀的劍士（血量 100）。很「多動」：招式一招接一招，而且頭上不會告訴你招式名稱，
// 也沒有紅線、紅圈這些輔助線 —— 要看它的「前搖動作」判斷接下來是哪一招
//
// 招式和前搖（出招前的準備動作）／後搖（出完招的破綻）：
//   瞬影・五連劍氣   前搖：刀舉過頭、紅霧往身上捲、身體開始閃爍 → 消失、瞬移、射出扇形五道劍氣
//                    後搖：單膝跪地、刀插在地上
//   疾風連突         前搖：壓低身體、刀往後拉、腳底冒火花 → 連續衝刺好幾段（每段停頓時看它面向哪裡）
//                    後搖：往前滑一段停下，彎腰喘氣、刀拖在身後
//   居合・一閃       前搖：蹲低、手握刀柄、完全不動，最後眼睛閃一下白光 → 在它身體的高度橫斬整個場地
//                    後搖：維持揮完的姿勢定住，然後慢慢收刀
//   見切             前搖：刀立在面前、身上發白光 → 這時打它會被彈開並反擊（要忍住不出手）
//                    後搖：把刀放低、放鬆
//   落櫻劍雨（二階）  前搖：刀指天空，天上一把一把劍浮現 → 劍往下插
//                    後搖：低頭、刀垂在身側
//
// 血量剩一半：進入「天斬」18 秒 —— 無敵、跳到空中，
//   瞬移到空中某處出招 → 後搖一結束立刻瞬移到別處再出招 → 第三次瞬移後發動居合・一閃 → 一直循環到 18 秒結束
//   空中的招式：兩道交錯劍氣、俯衝、地裂斬（刀舉過頭 → 往下劈，地上跑出一道高約 80 的大月牙衝向你 → 跳過去）
//   （天斬裡原本有劍雨，7 把劍隨機插在你附近，有時候完全沒地方躲 → 2026-12 換成地裂斬）
//   結束後它會力竭跪地好幾秒，這是最大的輸出機會；之後回到一般的第二階段打法
//
// 影分身（天斬開始之後）：不是能打的實體，而是本體出招時「一起出現」的紅色殘影，出完那一招就消失
//   天斬中每一招跟 1 隻、天斬結束後每一招跟 2 隻（一隻接著一隻，錯開一點時間）
//   瞬影劍氣 → 影子出現在別的位置、刀舉過頭刀尖發亮 → 射出一道大劍氣
//   疾風連突／天斬俯衝 → 影子出現在你的另一邊、壓低拉刀 → 朝你衝過去一次
//   居合 → 居合砍完之後，影子出現在你頭上、刀往下 → 往下俯衝
// =====================================================================
(() => {
const S = 2.5;                                   // 用主角的火柴人骨架放大 2.5 倍來畫
const RED = '255,70,90', WHITE = '255,255,255';
const SKY_TIME = 18;                             // 天斬持續秒數
const SHADE = { sky: 1, after: 2, wind: .55, gap: .28, spd: 2300 };   // 影分身：天斬中每招幾隻、天斬後每招幾隻、前搖秒數、第二隻晚多久、衝刺速度
// 前搖、後搖秒數（第二階段 ×0.85）
const WINDUP = { tele: .56, dash: .6, iai: .78, guard: .25, rain: .56, aqi: .34, adive: .34, awave: .45 };   // 加強：前搖縮短 20%
const RECOVER = { tele: .65, dash: .72, iai: .8, guard: .32, rain: .65, counter: .55 };   // 加強：後搖縮短 20%

// ---- 劍鬼的姿勢（角度規則和主角一樣：0 朝下、π/2 朝前、π 朝上） ----
const BP = {
  idle: pose({ t: PI - .18, aU: .7, aL: 1.25, sw: 1.75, bU: -.3, bL: .2, lT: .35, lS: .05, rT: -.3, rS: -.15 }),
  // 前搖
  teleA: pose({ hy: -23, t: PI - .25, aU: 2.9, aL: 3.1, sw: 3.35, bU: .9, bL: 1.4, lT: .7, lS: .15, rT: -.6, rS: -.7 }),
  aim: POSES.casta,
  dashA: POSES.n4a, dashB: POSES.n4b,
  iaiA: pose({ hx: -2, hy: -20, t: PI - .55, aU: .35, aL: -.55, sw: -2.3, bU: .5, bL: .1, lT: 1.0, lS: .15, rT: -.8, rS: -1.3 }),
  iaiB: POSES.n3c,
  guard: pose({ t: PI - .05, aU: 1.15, aL: 2.35, sw: 3.05, bU: 1.0, bL: 2.2, lT: .45, lS: .1, rT: -.35, rS: -.2 }),
  slash: POSES.n1b,
  rain: pose({ t: PI + .08, aU: 3.05, aL: 3.15, sw: 3.14, bU: -.5, bL: -.2, lT: .3, lS: 0, rT: -.3, rS: -.2 }),
  // 後搖（每一招都不一樣）
  recTele: pose({ hy: -17, t: PI - .45, aU: .9, aL: .5, sw: .08, bU: .3, bL: .9, lT: 1.4, lS: 0, rT: -.4, rS: -1.5 }),
  recDash: pose({ hy: -22, t: PI - .78, aU: -.9, aL: -.6, sw: -1.25, bU: .4, bL: .8, lT: .9, lS: .2, rT: -.7, rS: -.6 }),
  recIaiHold: POSES.n3c,
  recIaiSheath: pose({ hy: -24, t: PI - .3, aU: .3, aL: -.4, sw: -2.2, bU: .2, bL: .5, lT: .6, lS: .1, rT: -.5, rS: -.4 }),
  recGuard: pose({ t: PI - .1, aU: .4, aL: .9, sw: .9, bU: -.2, bL: .2, lT: .3, lS: .05, rT: -.25, rS: -.1 }),
  recRain: pose({ hy: -25, t: PI - .5, aU: .1, aL: .05, sw: .02, bU: .1, bL: .2, lT: .35, lS: .1, rT: -.25, rS: -.2 }),
  spent: pose({ hy: -14, t: PI - .6, aU: .7, aL: .35, sw: .05, bU: .2, bL: .6, lT: 1.55, lS: -.2, rT: -.2, rS: -1.65 }),
  dead: pose({ hy: -15, t: PI - .7, aU: .1, aL: 0, sw: .05, bU: .2, bL: .4, lT: 1.5, lS: -.1, rT: -.3, rS: -1.6 })
};
const REC_POSE = { tele: 'recTele', dash: 'recDash', guard: 'recGuard', rain: 'recRain', counter: 'recGuard' };

function create() { return base(); }
function base() {
  return { x: 1100, y: GROUND - 150, w: 60, h: 150, vx: 0, vy: 0, face: -1, hp: 100, maxHp: 100, phase: 1,
    st: 'intro', t: 1.2, tMax: 1.2, flash: 0, last: '', shakeX: 0, alpha: 1, pose: Object.assign({}, BP.idle), ph: 0, sky: null };
}
const P2 = () => boss.phase === 2;
const sp = () => P2() ? .8 : 1;
// 預判：瞄準主角「過一下子之後」會在的位置（依照主角現在的速度）
function lead(t) { return [clamp(pcx() + player.vx * t, 30, VW - 30), clamp(pcy() + (player.ground ? 0 : player.vy * t * .5), 60, GROUND - 20)]; }
const cx = () => boss.x + boss.w / 2, cy = () => boss.y + boss.h * .45;
const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2;
function faceP() { boss.face = pcx() > cx() ? 1 : -1; }
function moveTo(x, footY) { boss.x = clamp(x - boss.w / 2, 10, VW - 10 - boss.w); boss.y = Math.min(footY, GROUND) - boss.h; }
function pickAttack() {
  const list = (P2() ? ['tele', 'dash', 'iai', 'guard', 'rain', 'dash', 'tele'] : ['tele', 'dash', 'iai', 'guard', 'dash']).filter(a => a !== boss.last);
  const a = list[Math.floor(Math.random() * list.length)]; boss.last = a; return a;
}
function windup(a) { boss.next = a; boss.glint = false; setBoss('windup', WINDUP[a] * sp()); }
function recover(kind) { boss.rec = kind; setBoss('recover', RECOVER[kind] * sp()); }
const fx = o => hazards.push(Object.assign({ fx: true, life: o.max }, o));   // 只是特效、不會傷人的東西也放進 hazards 一起畫

// ---------------------------------------------------------------------
// 動作
// ---------------------------------------------------------------------
function update(dt) {
  const b = boss, p = player;
  b.flash -= dt; b.t -= dt; b.ph += dt; b.shakeX = 0;
  if (b.sky && b.st !== 'roar') b.sky.t -= dt;
  let target = BP.idle;

  switch (b.st) {
    case 'intro': target = BP.guard; if (b.t <= 0) setBoss('idle', .3); break;
    case 'idle': faceP(); if (b.t <= 0) setBoss('walk', rand(.25, .5)); break;
    case 'walk': {                                          // 很短的走位，馬上出下一招
      faceP(); const d = pcx() - cx();
      if (Math.abs(d) > 240) { b.x += Math.sign(d) * (P2() ? 210 : 170) * dt; target = runPose(b.ph * 10, .7); }
      if (b.t <= 0) windup(pickAttack());
      break;
    }
    // ---- 前搖：每一招的準備動作都不一樣（沒有文字、沒有輔助線） ----
    case 'windup': {
      const k = clamp(1 - b.t / b.tMax, 0, 1);
      faceP(); target = { tele: BP.teleA, dash: BP.dashA, iai: BP.iaiA, guard: BP.guard, rain: BP.rain }[b.next];
      windupFX(b.next, k);
      if (b.t <= 0) startAttack(b.next);
      break;
    }

    // ---- 瞬影・五連劍氣 ----
    case 'tele_out':                                        // 化成紅霧消失
      target = BP.teleA; b.alpha = Math.max(0, b.t / b.tMax);
      if (b.t <= 0) { pickSpot(); moveTo(b.tx, b.ty); faceP(); burst(cx(), cy(), 12); SFX.blink(); b.alpha = 1; setBoss('tele_aim', .4 * sp()); b.aimA = null; }
      break;
    case 'tele_aim':                                        // 出現後舉刀蓄力，刀身越來越亮
      faceP(); target = BP.aim;
      { const [lx, ly] = lead(.35); b.aimA = Math.atan2(ly - cy(), lx - cx()); }   // 一直追著主角預判的位置瞄準，射出那一刻才定下來
      if (b.t <= 0) { fireQi(b.aimA); b.left--; if (b.left > 0) setBoss('tele_out', .16); else recover('tele'); }
      break;

    // ---- 疾風連突 ----
    case 'dash_aim':                                        // 每段之間短暫停頓：轉向主角、往後拉刀（看它面向哪裡）
      target = BP.dashA; b.shakeX = Math.sin(b.ph * 80) * 2;
      if (Math.random() < dt * 30) spark(cx() - b.face * 20, b.y + b.h, 1, RED, 250, .6, -PI / 2);
      if (b.t <= 0) { setBoss('dash_go', 1); b.sx = cx(); b.sy = b.y + b.h; SFX.dash(); }
      break;
    case 'dash_go': {
      target = BP.dashB;
      const fx0 = cx(), fy0 = b.y + b.h, dx = b.dx - fx0, dy = b.dy - fy0, L = Math.hypot(dx, dy), v = (P2() ? 2500 : 2100) * dt;
      if ((b.ghT = (b.ghT || 0) - dt) <= 0) { b.ghT = .02; fx({ type: 'ghost', x: b.x, y: b.y, face: b.face, pose: Object.assign({}, BP.dashB), max: .25 }); }   // 殘影每 0.03 秒一個（以前每 1/120 秒，同時 20 幾個，手機會掉幀）
      if (L <= v) {
        moveTo(b.dx, b.dy);
        fx({ type: 'trail', x0: b.sx, y0: b.sy - 60, x1: b.dx, y1: b.dy - 60, max: .45 });
        spark(b.dx, b.dy - 60, 10, RED, 600, PI); flare(b.dx, b.dy - 60, 90, RED, .2); shake = Math.max(shake, 5);
        b.left--;
        if ((b.left <= 0 || b.sky) && b.shadeAfter !== undefined && b.shadeAfter !== null) { spawnShades('dash', b.shadeAfter); b.shadeAfter = null; }   // 最後一段衝完：影子出現
        if (b.sky) skyRecover();                            // 天斬中的俯衝：只有一段
        else if (b.left > 0) nextDash();
        else if (Math.random() < (P2() ? .6 : .4)) setBoss('dash_qi', .26 * sp());   // 連突的最後一段：有時候直接轉身補一發劍氣
        else { b.vx = b.face * 420; recover('dash'); }
      } else { b.x += dx / L * v; b.y += dy / L * v; }
      break;
    }

    // ---- 居合・一閃 ----
    case 'dash_qi':                                         // 衝刺停下 → 轉身舉刀 → 劍氣（刀舉過頭就是要射了）
      faceP(); target = BP.teleA;
      if (b.t <= 0) { const [lx, ly] = lead(.3); fireQi(Math.atan2(ly - cy(), lx - cx())); b.vx = 0; recover('dash'); }
      break;
    case 'iai_strike':
      target = BP.iaiB;
      if (b.t <= 0) {
        if (P2() && !b.iai2) {                              // 第二階段：居合是兩刀，第二刀砍在「主角現在的高度」
          b.iai2 = true; b.glint = false;
          const y2 = clamp(pcy(), 260, GROUND - 26), x2 = cx() < VW / 2 ? 90 : VW - 90;
          b.iaiY = y2; moveTo(x2, y2 + b.h * .55); faceP(); burst(cx(), cy(), 10); SFX.blink();
          setBoss('iai2_wind', .5);
        } else { b.iai2 = false; if (b.sky) skyRecover(); else recover('iai'); }
      }
      break;
    case 'iai2_wind':                                       // 第二刀的前搖：一樣蹲低不動、眼睛閃光
      target = BP.iaiA; faceP(); windupFX('iai', 1 - b.t / b.tMax);
      if (b.t <= 0) iaiStrike(b.iaiY);
      break;

    // ---- 見切 ----
    case 'guard': target = BP.guard; faceP(); if (Math.random() < dt * 8) glint(cx() + b.face * 10, b.y + rand(10, 60), WHITE, 0, -40, .3); if (b.t <= 0) recover('guard'); break;
    case 'counter_in':
      target = BP.dashA;
      if (b.t <= 0) { const side = player.face; moveTo(pcx() - side * 70, player.y + player.h); b.face = side; burst(cx(), cy(), 12); setBoss('counter_go', .16); b.hitDone = false; }
      break;
    case 'counter_go':
      target = BP.slash;
      if (!b.hitDone) {
        b.hitDone = true;
        const hb = { x: b.face > 0 ? b.x + b.w - 10 : b.x - 120, y: b.y + 20, w: 130, h: 120 };
        fx({ type: 'crescent', x: cx() + b.face * 30, y: b.y + 70, r: 110, a0: b.face > 0 ? -1.6 : PI + 1.6, a1: b.face > 0 ? 1.2 : PI - 1.2, max: .25 });
        if (overlap(player, hb)) hurtPlayer(2, cx());   // 被見切反擊：2 點
        SFX.slash();
      }
      if (b.t <= 0) recover('counter');
      break;

    // ---- 落櫻劍雨 ----
    case 'rain': target = BP.rain; if (b.t <= 0) recover('rain'); break;

    // ---- 後搖：依照剛剛的招式擺出不同的姿勢；身上冒白氣 ----
    case 'recover': {
      const k = 1 - b.t / b.tMax;
      target = b.rec === 'iai' ? (k < .6 ? BP.recIaiHold : BP.recIaiSheath) : BP[REC_POSE[b.rec]] || BP.idle;
      if (b.rec === 'iai' && k >= .6 && !b.sheathed) { b.sheathed = true; tone(2200, .05, 'square', .05); }   // 收刀的「喀」
      if (b.rec === 'dash') { b.x = clamp(b.x + b.vx * dt, 10, VW - 10 - b.w); b.vx *= Math.exp(-dt * 7); if (Math.abs(b.vx) > 60 && Math.random() < .5) dust(cx(), GROUND, 1); }
      if (Math.random() < dt * 9) hazards.push({ fx: true, type: 'puff', x: cx() + rand(-20, 20), y: b.y + 30, vy: -50, life: .8, max: .8 });
      if (b.t <= 0) {
        b.sheathed = false;
        if (Math.random() < (P2() ? .75 : .5)) windup(pickAttack());   // 很常直接接下一招
        else setBoss('idle', P2() ? .15 : .25);
      }
      break;
    }
    case 'stun': target = BP.recDash; if (b.t <= 0) setBoss('idle', .3); break;

    // ---- 分身：從紅霧裡浮現／被打倒後散掉 ----

    // ---- 半血：咆哮 → 天斬 ----
    case 'roar':
      target = BP.guard; b.shakeX = Math.sin(b.ph * 90) * 4; shake = Math.max(shake, 4);
      if (!b.sub) { b.sub = 1; for (let i = 0; i < 3; i++) ring(cx(), cy(), RED, i * .15); burst(cx(), cy(), 30); }
      if (b.t <= 0) skyNext();
      break;
    case 'sky_out':                                         // 消失
      target = b.pose; b.alpha = Math.max(0, b.t / b.tMax);
      if (b.t <= 0) { skyAppear(); }
      break;
    case 'sky_wind': {                                      // 天斬中的前搖（比較短）
      const k = clamp(1 - b.t / b.tMax, 0, 1);
      faceP(); target = { aqi: BP.teleA, adive: BP.dashA, awave: BP.rain, iai: BP.iaiA }[b.next];
      windupFX(b.next === 'aqi' ? 'tele' : b.next === 'adive' ? 'dash' : b.next === 'awave' ? 'rain' : 'iai', k);
      if (b.t <= 0) skyAttack(b.next);
      break;
    }
    case 'sky_rec':
      target = BP.recRain;
      if (b.volley) { b.volley.t -= dt; if (b.volley.t <= 0) { fireQi(b.volley.a); b.volley = null; b.t = Math.max(b.t, .25); } }   // 第二波劍氣（角度錯開半格，剛好補在第一波的空隙）
      if (b.t <= 0 && !b.volley) skyNext();
      break;   // 天斬中的後搖：很短，結束就立刻瞬移
    case 'spent':                                           // 天斬結束：力竭跪地（大破綻）
      target = BP.spent;
      if (Math.random() < dt * 14) hazards.push({ fx: true, type: 'puff', x: cx() + rand(-25, 25), y: b.y + 50, vy: -60, life: .9, max: .9 });
      if (b.t <= 0) setBoss('idle', .3);
      break;
    case 'dead': target = BP.dead; b.shakeX = Math.sin(b.ph * 60) * 2; break;
  }
  // 從空中落下（瞬移、衝刺結束後）
  const floating = ['tele_out', 'tele_aim', 'dash_aim', 'dash_go', 'counter_in', 'sky_out', 'sky_wind', 'sky_rec', 'roar', 'iai2_wind'].includes(b.st) || (b.st === 'iai_strike' && (b.sky || b.iai2));
  if (!floating && b.y + b.h < GROUND) { b.vy += 2600 * dt; b.y = Math.min(GROUND - b.h, b.y + b.vy * dt); if (b.y + b.h >= GROUND) { b.vy = 0; dust(cx(), GROUND, 8); } } else if (!floating) b.vy = 0;
  // 姿勢：衝刺、反擊直接套用（要俐落），其他時候平滑過渡
  b.pose = b.st === 'dash_go' || b.st === 'counter_go' || b.st === 'iai_strike' ? Object.assign({}, target) : lerpPose(b.pose, target, 1 - Math.exp(-dt * (b.st === 'windup' || b.st === 'sky_wind' ? 14 : 10)), true);
  // 身體碰撞：衝刺中碰到會受傷；平常碰到只會被推開
  const body = { x: b.x + 8, y: b.y + 20, w: b.w - 16, h: b.h - 20 };
  if (overlap(p, body)) {
    if (b.st === 'dash_go') hurtPlayer(1, cx());
    else if (!['dead', 'intro', 'tele_out', 'sky_out'].includes(b.st) && !b.sky && p.dashT <= 0 && b.alpha > .5) {
      if (pcx() < cx()) p.x = Math.min(p.x, body.x - p.w); else p.x = Math.max(p.x, body.x + body.w);
      p.x = clamp(p.x, 8, VW - 8 - p.w);
    }
  }
}

// 前搖特效：讓每一招「看得出來」
function windupFX(a, k) {
  const b = boss, x = cx(), y = cy();
  if (a === 'tele') {                                       // 紅霧往身上捲，最後身體閃爍
    if (Math.random() < .6) { const an = rand(0, TAU), r = rand(60, 100); parts.push({ x: x + Math.cos(an) * r, y: y + Math.sin(an) * r, vx: -Math.cos(an) * r * 3, vy: -Math.sin(an) * r * 3, life: .3, max: .3, c: RED, r: rand(2, 4) }); }
    b.alpha = k > .6 ? .55 + .45 * Math.abs(Math.sin(b.ph * 30)) : 1;
  } else if (a === 'dash') {                                // 腳底火花、身後速度線
    if (Math.random() < .5) spark(x - b.face * 10, b.y + b.h, 1, '255,200,120', 300, .5, -PI / 2 - b.face * .6);
    b.shakeX = Math.sin(b.ph * 70) * 1.5 * k;
  } else if (a === 'iai') {                                 // 完全靜止；最後 0.18 秒眼睛閃白光
    if (b.t < .18 && !b.glint) { b.glint = true; const [ex, ey] = eyePos(); flare(ex, ey, 70, WHITE, .22); tone(3200, .08, 'triangle', .06); }
  } else if (a === 'guard') {
    if (Math.random() < .4) glint(x + b.face * 10, b.y + rand(0, 60), WHITE, 0, -40, .3);
  } else if (a === 'rain') {                                // 刀指天空，刀尖冒紅光
    if (Math.random() < .5) { const [tx, ty] = tipPos(); spark(tx, ty, 1, RED, 300, .5, -PI / 2); }
  }
}
function eyePos() { const J = skeleton({ x: -15, y: -56, w: 30, h: 56, face: boss.face }, boss.pose); return [cx() + J.head[0] * S + boss.face * 6, boss.y + boss.h + J.head[1] * S - 2]; }
function tipPos() { const J = skeleton({ x: -15, y: -56, w: 30, h: 56, face: boss.face }, boss.pose); const ax = J.aH[0], ay = J.aH[1]; return [cx() + (ax + (J.tip[0] - ax) * 1.3) * S, boss.y + boss.h + (ay + (J.tip[1] - ay) * 1.3) * S]; }

function startAttack(a) {
  const b = boss; b.alpha = 1;
  if (a === 'tele') { b.left = P2() ? 4 : 3; setBoss('tele_out', .14); spawnShades('qi', .3); }
  else if (a === 'dash') { b.left = P2() ? 5 : 4; nextDash(true); b.shadeAfter = 0; }   // 影子在連突最後一段衝完才出現（不然你閃本體的同時影子也衝過來，躲不掉）
  else if (a === 'iai') { iaiStrike(b.y + b.h > GROUND - 5 ? GROUND - 26 : cy()); spawnShades('dive', .25); }   // 在它身體的高度橫斬；影子在居合之後從頭上俯衝
  else if (a === 'guard') setBoss('guard', 1.2 * sp());
  else if (a === 'rain') { swordRain(P2() ? 11 : 8, .55); setBoss('rain', .45); }
}
function pickSpot(airOnly) {                              // 找一個離主角 300～420 的位置
  const b = boss;
  for (let k = 0; k < 30; k++) {
    const a = rand(-PI, 0), d = rand(300, 420), x = clamp(pcx() + Math.cos(a) * d, 60, VW - 60);
    const y = airOnly ? rand(230, 470) : clamp(pcy() + Math.sin(a) * d * .6 + 60, 280, GROUND);
    if (Math.abs(x - cx()) > 150) { b.tx = x; b.ty = y; return; }
  }
  b.tx = pcx() > VW / 2 ? 200 : VW - 200; b.ty = airOnly ? 350 : GROUND;
}
function nextDash(first) {                                // 下一段衝刺的目標：主角現在的位置（再往前多衝一點）
  const b = boss, fx0 = cx(), fy0 = b.y + b.h;
  let [tx, ty] = lead(.18); ty += player.h / 2;          // 預判主角的位置
  const dx = tx - fx0, dy = ty - fy0, L = Math.hypot(dx, dy) || 1;
  tx = clamp(tx + dx / L * 140, 40, VW - 40); ty = clamp(ty + dy / L * 60, 300, GROUND);
  b.dx = tx; b.dy = ty; b.face = tx > fx0 ? 1 : -1;
  // 第一段：前搖（windup）已經蓄過力了 → 直接衝。以前還會再進 dash_aim（也算前搖，被拉到 0.5 秒）＝連續蓄力兩次
  if (first) { setBoss('dash_go', 1); b.sx = fx0; b.sy = fy0; SFX.dash(); return; }
  setBoss('dash_aim', P2() ? .18 : .24);
}
function fireQi(base) {                                   // 扇形五道劍氣
  const spd = P2() ? 460 : 380;
  for (let i = 0; i < 5; i++) {
    const a = base + (i - 2) * .38;
    hazards.push({ type: 'qi', x: cx(), y: cy(), vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, ang: a, life: 3, age: 0 });
  }
  flare(cx(), cy(), 100, RED, .2); SFX.slash(); shake = Math.max(shake, 3);
}
function iaiStrike(y) {                                   // 一刀橫斬整個場地，劍鬼瞬間到另一邊
  const b = boss, toRight = cx() < VW / 2, x0 = cx();
  hazards.push({ type: 'iai', y, act: .14 });
  fx({ type: 'iaiflash', y, max: .35 });
  for (let i = 0; i < 4; i++) parts.push({ spike: true, x: VW / 2 + rand(-300, 300), y: y + rand(-14, 14), ang: rand(-.02, .02), len: rand(600, 1200), w: rand(2, 4), life: .22, max: .22 });
  const nx = toRight ? VW - 90 : 90;
  fx({ type: 'trail', x0, y0: y, x1: nx, y1: y, max: .4 });
  b.x = clamp(nx - b.w / 2, 10, VW - 10 - b.w); b.face = toRight ? -1 : 1;
  if (b.y + b.h >= GROUND - 5) b.y = GROUND - b.h;
  shake = Math.max(shake, 14); hitstop = Math.max(hitstop, .06);
  tone(90, .4, 'sawtooth', .2, .4); noiseBurst(.3, .3, 2500);
  setBoss('iai_strike', .2);
}
function swordRain(n, warn) {                             // 劍先浮現在空中（看得到），再往下插
  const xs = [pcx()]; for (let i = 1; i < n; i++) xs.push(clamp(pcx() + rand(-420, 420), 50, VW - 50));
  xs.forEach((x, i) => hazards.push({ type: 'rain', x, y: rand(110, 170), vy: 0, warn: warn + i * .08, wt: warn + i * .08, landY: surfaceY(x), stuck: 0 }));
}
function burst(x, y, n) { spark(x, y, n, RED, 500, PI); for (let i = 0; i < n / 2; i++) glint(x + rand(-25, 25), y + rand(-40, 40), RED, rand(-60, 60), rand(-80, 0), .4); }

// ---------------------------------------------------------------------
// 天斬（半血後 18 秒）：無敵、在空中瞬移出招，每第三次瞬移發動居合
// ---------------------------------------------------------------------
function skyNext() {
  const b = boss;
  if (b.sky.t <= 0) { endSky(); return; }
  b.sky.n++;
  setBoss('sky_out', .14);
}
function skyAppear() {
  const b = boss, iai = b.sky.n % 3 === 0;
  if (iai) {                                              // 第三次：落到場地邊緣的地面，準備居合
    moveTo(pcx() > VW / 2 ? 110 : VW - 110, GROUND); b.next = 'iai';
  } else {
    pickSpot(true); moveTo(b.tx, b.ty);
    const opts = ['aqi', 'adive', 'awave'].filter(a => a !== b.sky.last);
    b.next = opts[Math.floor(Math.random() * opts.length)]; b.sky.last = b.next;
  }
  faceP(); b.alpha = 1; b.glint = false; burst(cx(), cy(), 14); SFX.blink();
  setBoss('sky_wind', WINDUP[b.next === 'iai' ? 'iai' : b.next] * (b.next === 'iai' ? .85 : 1));
}
function skyAttack(a) {
  const b = boss;
  if (a === 'aqi') { const [lx, ly] = lead(.35), an = Math.atan2(ly - cy(), lx - cx()); fireQi(an); b.volley = { t: .22, a: an + .19 }; skyRecover(); spawnShades('qi', -.2); }   // 兩波交錯的劍氣
  else if (a === 'adive') {                               // 俯衝到主角的位置
    b.left = 1; b.dx = lead(.2)[0]; b.dy = Math.min(GROUND, player.y + player.h + 20); b.face = b.dx > cx() ? 1 : -1;
    b.sx = cx(); b.sy = b.y + b.h; setBoss('dash_go', 1); SFX.dash(); b.shadeAfter = -.2;   // 影子在俯衝結束後才出現（前搖一樣是原本的 0.35 秒）
  }
  else if (a === 'awave') {                               // 地裂斬：刀從頭上往下一劈，地上跑出一道大月牙衝向主角（跳過去）
    // 以前這裡是「劍雨」：7 把劍隨機插在你附近，有時候剛好把能站的地方都蓋滿、閃避又在冷卻 → 完全躲不掉，所以換掉
    // 地裂斬只有一道、高度約 80（跳得過），而且至少從你 240 遠的地方出發 → 一定來得及反應
    const dir = pcx() >= cx() ? 1 : -1; let x0 = cx();
    if (Math.abs(pcx() - x0) < 240) x0 = clamp(pcx() - dir * 240, 20, VW - 20);
    hazards.push({ type: 'qi', x: x0, y: GROUND - 38, vx: dir * 650, vy: 0, ang: dir > 0 ? 0 : PI, life: 3, age: .3, ground: true });
    flare(x0, GROUND - 20, 120, RED, .2); spark(x0, GROUND - 6, 16, RED, 420, PI); shake = Math.max(shake, 7); SFX.slash(); tone(110, .25, 'sawtooth', .15, .5);
    skyRecover();
  }
  else if (a === 'iai') iaiStrike(GROUND - 26);
}
function skyRecover() { setBoss('sky_rec', .34); }
function endSky() {
  const b = boss; b.sky = null; b.alpha = 1;
  flare(cx(), cy(), 160, WHITE, .3);
  setBoss('spent', 2.4);                                  // 力竭：跪地 2.4 秒，可以盡情打
  b.skyDone = true;                                      // 天斬結束：之後每一招都跟 2 隻影分身
}

// ---------------------------------------------------------------------
// 影分身：本體出招時一起出現，出完那一招就消失（打不到、也沒有血量）
// ---------------------------------------------------------------------
function shadeCount() { const b = boss; return b.st === 'dead' ? 0 : b.sky ? SHADE.sky : b.skyDone ? SHADE.after : 0; }
// 會衝過來的影子（衝刺、俯衝）：本體衝完才出現；如果這時候出現，前搖做完衝過來時你的閃避還在冷卻（剛閃完）→ 先不出現，
// 等到你來得及再閃避（再多 0.25 秒反應時間）才出現；最多晚 1 秒。影子出現之後的前搖長度跟原本一樣，不會一直蓄力
const SHADE_REACT = .25;
function spawnShades(kind, delay = 0) {
  if (kind !== 'qi' && shadeCount() > 0) { hazards.push({ type: 'shadeQ', kind, delay, wait: 0 }); return; }
  spawnShadesNow(kind, delay);
}
// 影子的前搖＝本體同一招的前搖（一樣長，含所有 Boss 共用的「拉長 15%、最少 0.5 秒」）
function shadeWind(kind) {
  const b = boss, base = kind === 'qi' ? (b.sky ? WINDUP.aqi : WINDUP.tele * sp()) : (b.sky ? WINDUP.adive : WINDUP.dash * sp());
  return Math.max(TELE_MIN, base * TELE_STRETCH);
}
function shadeFair(h) { return player.dashCd + SHADE_REACT <= shadeWind(h.kind) + Math.max(0, h.delay) || h.wait >= 1; }   // 前搖做完時你可以閃避了嗎
function spawnShadesNow(kind, delay = 0) {
  const n = shadeCount(), b = boss;
  for (let i = 0; i < n; i++) {
    let x, y;
    if (kind === 'qi') {                                     // 劍氣：在空中別的位置（離你 320～420，不要跟本體疊在一起）
      for (let k = 0; k < 20; k++) { const a = rand(-PI + .3, -.3), d = rand(320, 420); x = clamp(pcx() + Math.cos(a) * d, 70, VW - 70); y = clamp(pcy() + Math.sin(a) * d * .7 + 75, 300, GROUND); if (Math.abs(x - cx()) > 200) break; }
    } else if (kind === 'dash') {                            // 衝刺：在你的另一邊（本體在左邊就從右邊來）
      const side = cx() < pcx() ? 1 : -1; x = clamp(pcx() + side * (330 + i * 130), 60, VW - 60); y = i ? Math.max(380, pcy() - 120) + 75 : GROUND;
    } else { x = clamp(pcx() + (i ? 1 : -1) * 70, 60, VW - 60); y = 380; }   // 俯衝：在你頭上
    const w = shadeWind(kind) + Math.max(0, delay) + i * SHADE.gap;   // 前搖跟本體一樣長（第二隻再晚一點）
    const sh = { type: 'shade', kind, x, y: Math.min(y, GROUND), face: pcx() > x ? 1 : -1, t: w, tMax: w, ph: 'wind', pose: Object.assign({}, kind === 'qi' ? BP.teleA : BP.dashA), alpha: 0, life: 9 };
    hazards.push(sh);
    burst(x, sh.y - 70, 10); tone(140, .3, 'sawtooth', .07, .5);
  }
}
function updateShade(h, dt) {
  h.t -= dt; h.ph2 = (h.ph2 || 0) + dt;
  if (h.ph === 'wind') {
    h.alpha = Math.min(.85, h.alpha + dt * 4); h.face = pcx() > h.x ? 1 : -1;
    if (h.kind === 'qi') { const [lx, ly] = lead(.3); h.aim = Math.atan2(ly - (h.y - 70), lx - h.x); }
    if (h.t <= 0) {
      if (h.kind === 'qi') {                                  // 一道大劍氣
        const v = 430; hazards.push({ type: 'qi', big: true, x: h.x, y: h.y - 70, vx: Math.cos(h.aim) * v, vy: Math.sin(h.aim) * v, ang: h.aim, life: 3, age: 0 });
        flare(h.x, h.y - 70, 110, RED, .2); SFX.slash(); h.pose = Object.assign({}, BP.slash); h.ph = 'out'; h.t = .3;
      } else {                                                 // 衝刺／俯衝：目標是你現在的位置（再往前多衝一點）
        let [tx, ty] = lead(.15); ty += player.h / 2;
        if (h.kind === 'dive') { tx = pcx(); ty = GROUND; }
        const dx = tx - h.x, dy = ty - h.y, L = Math.hypot(dx, dy) || 1;
        h.dx = clamp(tx + dx / L * 160, 40, VW - 40); h.dy = clamp(ty + dy / L * 60, 300, GROUND); h.face = h.dx > h.x ? 1 : -1;
        h.sx = h.x; h.sy = h.y; h.pose = Object.assign({}, BP.dashB); h.ph = 'go'; SFX.dash();
      }
    }
  } else if (h.ph === 'go') {
    const dx = h.dx - h.x, dy = h.dy - h.y, L = Math.hypot(dx, dy), v = SHADE.spd * dt;
    if ((h.ghT = (h.ghT || 0) - dt) <= 0) { h.ghT = .035; fx({ type: 'ghost', x: h.x - boss.w / 2, y: h.y - boss.h, face: h.face, pose: Object.assign({}, BP.dashB), max: .2 }); }
    if (L <= v) { h.x = h.dx; h.y = h.dy; fx({ type: 'trail', x0: h.sx, y0: h.sy - 60, x1: h.dx, y1: h.dy - 60, max: .4 }); spark(h.dx, h.dy - 60, 10, RED, 600, PI); h.ph = 'out'; h.t = .3; }
    else { h.x += dx / L * v; h.y += dy / L * v; }
    if (overlap(player, { x: h.x - 22, y: h.y - 135, w: 44, h: 130 })) hurtPlayer(1, h.x);
  } else { h.alpha = Math.max(0, h.alpha - dt * 3); if (h.t <= 0) { h.dead = true; burst(h.x, h.y - 70, 8); } }   // 出完招：散成紅霧
}

// 擋格（見切）
function parry(b, dmg, hb) {
  if (b.st !== 'guard') return false;
  const x = clamp(hb.x + hb.w / 2, b.x, b.x + b.w), y = hb.y + hb.h / 2;
  flare(x, y, 140, WHITE, .25); spark(x, y, 20, '255,230,160', 800, PI); tone(1800, .18, 'square', .08, .5); tone(2400, .12, 'triangle', .06);
  hitstop = .12; shake = 8;
  player.vx = -player.face * 380; player.atk = null;
  setBoss('counter_in', .14);
  return true;
}
function onDamage(b) {                                    // 半血 → 天斬
  if (b.hp <= b.maxHp / 2 && b.phase === 1) {
    b.phase = 2; b.alpha = 1; b.sky = { t: SKY_TIME, n: 0, last: '' }; b.shadeAfter = null;
    hazards = hazards.filter(h => h.fx); setBoss('roar', 1.2); SFX.roar();
  }
}
const immune = b => !!b.sky;
const status = b => b.sky ? `無敵・天斬 ${Math.max(0, b.sky.t).toFixed(1)}s` : b.st === 'spent' ? '力竭！' : '';

// ---------------------------------------------------------------------
// 攻擊物
// ---------------------------------------------------------------------
// 劍氣的形狀：一個跟飛行方向垂直的大月牙（中間厚、兩端尖），半徑 QR
const QR = 50, QSPAN = 1.05;
function qiScale(h) { return (.45 + .55 * EASE.out(Math.min(1, h.age / .14))) * (h.small ? .55 : h.big ? 1.45 : 1); }   // 剛射出時從小變大；分身的劍氣比較小   // 剛射出時從小變大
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
  if (h.type === 'iai') return h.act > 0 ? { x: 0, y: h.y - 22, w: VW, h: 44 } : null;
  if (h.type === 'rain') return h.warn <= 0 && !h.stuck ? { x: h.x - 8, y: h.y - 70, w: 16, h: 70 } : null;
  return null;
}
function updateHazards(dt) {
  for (const h of hazards) {
    if (h.fx) { h.life -= dt; if (h.type === 'puff') h.y += h.vy * dt; if (h.life <= 0) h.dead = true; continue; }
    if (h.type === 'shade') { updateShade(h, dt); continue; }
    if (h.type === 'shadeQ') { h.wait += dt; if (shadeFair(h)) { h.dead = true; spawnShadesNow(h.kind, h.delay); } continue; }   // 等著出現的影子（看不到）
    if (h.type === 'qi') {
      h.x += h.vx * dt; h.y += h.vy * dt; h.life -= dt; h.age += dt;
      if (Math.random() < dt * 40) { const [px, py] = qiPoints(h)[Math.floor(rand(0, 7))]; parts.push({ spark: true, x: px, y: py, vx: -h.vx * .25 + rand(-40, 40), vy: -h.vy * .25 + rand(-40, 40), drag: 5, gv: 0, life: .25, max: .25, c: RED, w: 1.4 }); }
      if (h.x < -60 || h.x > VW + 60 || h.y < -60 || h.y > GROUND + 10 || h.life <= 0) h.dead = true;
      if (PLATS.some(pl => h.x > pl.x && h.x < pl.x + pl.w && h.y > pl.y && h.y < pl.y + 16)) { h.dead = true; spark(h.x, h.y, 6, RED, 300, PI); }
    } else if (h.type === 'iai') {
      h.act -= dt; if (h.act <= -.1) h.dead = true;
    } else if (h.type === 'rain') {
      if (h.warn > 0) { h.warn -= dt; continue; }               // 浮在空中（看得到），時間到才往下插
      if (h.stuck) { h.stuck += dt; if (h.stuck > .6) h.dead = true; continue; }
      h.vy += 4200 * dt; h.y += h.vy * dt;
      if (h.y >= h.landY) { h.y = h.landY; h.stuck = .001; spark(h.x, h.landY, 8, RED, 450, .8, -PI / 2); dust(h.x, h.landY, 4); shake = Math.max(shake, 3); }
    }
    const box = hzBox(h);
    if (box && (h.type === 'qi' ? qiHits(h, player) : overlap(player, box))) { hurtPlayer(h.type === 'iai' ? 2 : 1, h.x ?? cx()); if (h.type === 'qi') h.dead = true; }   // 居合 2 點
  }
  hazards = hazards.filter(h => !h.dead);
}
function slashHazards(hb) {                               // 主角揮劍可以把劍氣打掉（拼刀）
  for (const h of hazards) if (h.type === 'qi' && !h.dead && qiHits(h, hb)) { h.dead = true; spark(h.x, h.y, 10, '255,230,160', 500, PI); flare(h.x, h.y, 60, WHITE, .15); tone(1500, .08, 'square', .05, .6); }
}

// ---------------------------------------------------------------------
// 畫
// ---------------------------------------------------------------------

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
  const b = boss; let fade = b.st === 'dead' ? Math.max(0, b.t / 3) : 1;
  const x = b.x + b.w / 2 + b.shakeX, y = b.y + b.h;
  const wind = b.st === 'windup' || b.st === 'sky_wind' || b.st === 'iai2_wind' || b.st === 'dash_qi', kind = b.st === 'iai2_wind' ? 'iai' : b.st === 'dash_qi' ? 'tele' : wind ? (b.next === 'aqi' ? 'tele' : b.next === 'adive' ? 'dash' : b.next === 'awave' ? 'rain' : b.next) : null;
  // 氣場：每一招前搖的顏色、形狀都不一樣（沒有文字）
  const aura = (c, a, r) => { const ag = g.createRadialGradient(x, y - 75, 8, x, y - 75, r); ag.addColorStop(0, `rgba(${c},${a})`); ag.addColorStop(1, `rgba(${c},0)`); g.fillStyle = ag; g.fillRect(x - r, y - 75 - r, r * 2, r * 2); };
  if (wind) {
    const k = clamp(1 - b.t / b.tMax, 0, 1);
    if (kind === 'tele') aura(RED, .2 + .3 * k, 120);                              // 紅霧
    else if (kind === 'dash') { g.strokeStyle = `rgba(${RED},${.3 + .4 * k})`; g.lineWidth = 2;   // 身後的速度線
      for (let i = 0; i < 6; i++) { const yy = y - 20 - i * 22, x0 = x - b.face * (30 + (i * 23 % 40)); g.beginPath(); g.moveTo(x0, yy); g.lineTo(x0 - b.face * (60 + 40 * k), yy); g.stroke(); } }
    else if (kind === 'iai') aura('40,10,40', .35 + .25 * Math.sin(b.ph * 4), 130);       // 暗紫色、緩慢脈動
    else if (kind === 'guard') aura('220,235,255', .3 + .3 * k, 120);                     // 白光
    else if (kind === 'rain') { aura(RED, .15 + .2 * k, 110); }
  }
  if (b.st === 'guard') aura('220,235,255', .45, 125);
  if (b.sky) {                                            // 天斬（無敵）：白金色的外光，一閃一閃
    aura('255,240,200', .18 + .12 * Math.sin(b.ph * 12), 130);
  } else if (b.phase === 2 && !wind) aura(RED, .12, 110);
  if (b.y + b.h < GROUND - 4) { g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(x, GROUND + 2, 30, 6, 0, 0, 7); g.fill(); }
  const white = b.flash > 0;
  drawFigure(x, y, b.face, b.pose, white ? '#ffffff' : '#14080e', white ? '#ffffff' : '#2a1220', 4.6, b.alpha * fade,
    wind || b.phase === 2 || b.st.startsWith('dash') || b.st === 'tele_aim');
  // 瞬影蓄力：刀身越來越亮
  if (b.st === 'tele_aim') { const [tx, ty] = tipPos(), k = clamp(1 - b.t / b.tMax, 0, 1), gr = g.createRadialGradient(tx, ty, 0, tx, ty, 14 + 26 * k); gr.addColorStop(0, `rgba(255,255,255,${k})`); gr.addColorStop(.4, `rgba(${RED},${.8 * k})`); gr.addColorStop(1, `rgba(${RED},0)`); g.fillStyle = gr; g.fillRect(tx - 45, ty - 45, 90, 90); }
}
function drawHazards() {
  for (const h of hazards) {
    const k = h.life !== undefined && h.max ? clamp(h.life / h.max, 0, 1) : 1;
    if (h.type === 'qi') {                              // 劍氣：跟飛行方向垂直的大月牙，後面拖著殘影和速度線
      const R = QR * qiScale(h), fl = .85 + .15 * Math.sin(timer * 50 + h.x);
      g.save(); g.translate(h.x - Math.cos(h.ang) * R * .7, h.y - Math.sin(h.ang) * R * .7); g.rotate(h.ang);
      const moon = (r, back, span, col) => { g.fillStyle = col; g.beginPath(); g.arc(0, 0, r, -span, span); g.arc(-back, 0, r * .92, span * .93, -span * .93, true); g.closePath(); g.fill(); };
      for (let j = 3; j >= 1; j--) { g.save(); g.translate(-j * 16, 0); moon(R, R * .34, QSPAN, `rgba(${RED},${.16 / j * fl})`); g.restore(); }
      g.strokeStyle = `rgba(255,255,255,${.35 * fl})`; g.lineWidth = 1.5;
      for (let i = -2; i <= 2; i++) { const yy = i * R * .32, len = R * (1.1 - Math.abs(i) * .15); g.beginPath(); g.moveTo(R * .55 - len, yy); g.lineTo(R * .55 - len * .3, yy); g.stroke(); }
      moon(R + 7, R * .46, QSPAN + .05, `rgba(${RED},${.35 * fl})`);
      moon(R, R * .4, QSPAN, `rgb(${RED})`);
      moon(R - 2, R * .22, QSPAN * .9, `rgba(255,255,255,${fl})`);
      g.restore();
    } else if (h.type === 'rain') {                     // 劍：先在空中浮現、微微顫動，再插下來
      const appear = h.warn > 0 ? clamp(1 - h.warn / h.wt, 0, 1) : 1, al = h.stuck ? 1 - h.stuck / .6 : Math.min(1, appear * 2);
      const jit = h.warn > 0 ? Math.sin(timer * 60 + h.x) * 1.5 * appear : 0;
      g.save(); g.translate(h.x + jit, h.y); g.globalAlpha = al;
      if (h.warn <= 0 && !h.stuck) { g.fillStyle = `rgba(${RED},.35)`; g.fillRect(-2, -190, 4, 120); }
      g.fillStyle = '#eef2fa'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-4, -12); g.lineTo(-3.5, -66); g.lineTo(3.5, -66); g.lineTo(4, -12); g.closePath(); g.fill();
      g.fillStyle = `rgb(${RED})`; g.fillRect(-12, -70, 24, 4); g.fillStyle = '#2a1220'; g.fillRect(-2.5, -88, 5, 18);
      g.restore();
    } else if (h.type === 'trail') {                    // 衝刺留下的刀痕（中間粗兩頭尖）＋速度線
      const ang = Math.atan2(h.y1 - h.y0, h.x1 - h.x0), L = Math.hypot(h.x1 - h.x0, h.y1 - h.y0), w = 10 * k + 1;
      g.save(); g.translate((h.x0 + h.x1) / 2, (h.y0 + h.y1) / 2); g.rotate(ang);
      g.fillStyle = `rgba(${RED},${k})`; g.beginPath(); g.moveTo(-L / 2 - 30, 0); g.lineTo(0, -w); g.lineTo(L / 2 + 30, 0); g.lineTo(0, w); g.closePath(); g.fill();
      g.fillStyle = `rgba(255,255,255,${k})`; g.beginPath(); g.moveTo(-L / 2, 0); g.lineTo(0, -w * .35); g.lineTo(L / 2, 0); g.lineTo(0, w * .35); g.closePath(); g.fill();
      g.strokeStyle = `rgba(255,255,255,${k * .5})`; g.lineWidth = 1.5;
      for (let i = 0; i < 6; i++) { const yy = (i - 2.5) * 12, x0 = -L / 2 + (i * 37 % 60); g.beginPath(); g.moveTo(x0, yy); g.lineTo(x0 + L * .5, yy); g.stroke(); }
      g.restore();
    } else if (h.type === 'shade') {                    // 影分身：錯開、閃爍的紅色殘影；前搖時身上紅霧越來越濃
      const j = Math.sin(h.ph2 * 23) * 4 + Math.sin(h.ph2 * 7) * 2;
      if (h.ph === 'wind') {                            // 前搖：跟本體一樣明顯 —— 紅光越來越濃、一圈往內縮、快出手時白光一閃
        const q = clamp(1 - h.t / h.tMax, 0, 1), ag = g.createRadialGradient(h.x, h.y - 75, 8, h.x, h.y - 75, 120); ag.addColorStop(0, `rgba(${RED},${.2 + .45 * q})`); ag.addColorStop(1, `rgba(${RED},0)`); g.fillStyle = ag; g.fillRect(h.x - 120, h.y - 195, 240, 240);
        const R = 130 - 90 * q; g.strokeStyle = `rgba(255,${200 - 120 * q},${180 - 140 * q},${.35 + .55 * q})`; g.lineWidth = 2 + 3 * q; g.beginPath(); g.arc(h.x, h.y - 70, R, 0, TAU); g.stroke();
        if (q > .78) { const f = (q - .78) / .22; g.fillStyle = `rgba(255,255,255,${.5 * f})`; g.beginPath(); g.arc(h.x, h.y - 70, 18 + 22 * f, 0, TAU); g.fill(); }
      }
      drawFigure(h.x + j, h.y, h.face, h.pose, `rgba(${RED},.55)`, `rgba(${RED},.35)`, 6, h.alpha, false);
      drawFigure(h.x, h.y, h.face, h.pose, '#2a0a14', '#3a1020', 4.6, h.alpha * .8, true);
      if (h.ph === 'wind' && h.kind === 'qi') { const L = 60, tx = h.x + Math.cos(h.aim || 0) * L, ty = h.y - 70 + Math.sin(h.aim || 0) * L, q = clamp(1 - h.t / h.tMax, 0, 1), gr = g.createRadialGradient(tx, ty, 0, tx, ty, 14 + 26 * q); gr.addColorStop(0, `rgba(255,255,255,${q})`); gr.addColorStop(.4, `rgba(${RED},${.8 * q})`); gr.addColorStop(1, `rgba(${RED},0)`); g.fillStyle = gr; g.fillRect(tx - 45, ty - 45, 90, 90); }
    } else if (h.type === 'ghost') {
      drawFigure(h.x + boss.w / 2, h.y + boss.h, h.face, h.pose, `rgba(${RED},${k * .5})`, `rgba(${RED},${k * .3})`, 4.6, 1, false);
    } else if (h.type === 'crescent') {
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
  create, update, updateHazards, draw, drawHazards, hzBox, onDamage, slashHazards, parry, immune, status, qiHits,
  hint: b => b.phase === 2 ? '提示：天斬時本體無敵；紅色影分身會跟著本體一起出招（劍氣、衝刺、俯衝），出完就消失；第三次瞬移後一定是居合（蹲低、眼睛閃光就跳）' : '提示：看動作判斷招式 —— 刀舉過頭是劍氣、壓低拉刀是連突、蹲低不動是居合、刀立在面前是見切（別出手）'
};
})();
