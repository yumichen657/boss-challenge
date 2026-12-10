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
//   空中的招式：兩道交錯劍氣、俯衝、地裂斬（刀舉過頭 → 往下劈，地上跑出六道緊緊排在一起的小刀氣衝向你 → 跳過去）
//   （天斬裡原本有劍雨，7 把劍隨機插在你附近，有時候完全沒地方躲 → 2026-12 換成地裂斬）
//   結束後它會力竭跪地好幾秒，這是最大的輸出機會；之後回到一般的第二階段打法
//
// 極難・全力版（2026-12-07，使用者：「每個階段的每個攻擊都加強，不要留手」）：
//   前搖／後搖再縮短、出完招 70%／90% 直接接下一招；第一階段就有 1 隻影分身、天斬 2 隻、天斬 20 秒、力竭 1.8 秒
//   瞬影 4／5 次（第二階段每次兩波錯開的五連劍氣）；連突 5／6 段、更快、最後幾乎一定補劍氣；居合 2／3 連斬
//   見切沒被打 → 「見切・返」X 字斬；劍雨 → 換成血月（大弧線＋沿弧掃過的血月）
//   血線（參考《忍者必須死》影片）：斬擊是沿線衝過去的一疊「＞＞＞」斬浪（寬 ±30），閃避的無敵幀擋不掉，只能走位；新增星爆、網格
//   血線：雙十字、天地三斬、10 條放射（第二階段兩邊角落同時）、雙柵欄、格子斬、追跡 9 段、千刃 28 條；天斬加「血傘」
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
const SKY_TIME = 22;                             // 天斬持續秒數
const SHADE = { p1: 1, sky: 2, after: 2, wind: .55, gap: .3, spd: 2300 };   // 影分身：天斬中每招幾隻、天斬後每招幾隻、前搖秒數、第二隻晚多久、衝刺速度
// 前搖、後搖秒數（第二階段 ×0.85）
const WINDUP = { tele: .44, dash: .46, iai: .6, guard: .2, rain: .46, aqi: .28, adive: .28, awave: .36, aumb: .36, lines: .38, moon: .44 };   // 加強：前搖縮短 20%
const RECOVER = { tele: .46, dash: .5, iai: .56, guard: .22, rain: .46, counter: .38, lines: .48 };   // 加強：後搖縮短 20%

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
const REC_POSE = { tele: 'recTele', dash: 'recDash', guard: 'recGuard', rain: 'recRain', counter: 'recGuard', lines: 'recRain' };

function create() { return base(); }
function base() {
  return { x: 1100, y: GROUND - 150, w: 60, h: 150, vx: 0, vy: 0, face: -1, hp: 150, maxHp: 150, phase: 1,   // 極難：血量 240
   
    st: 'intro', t: 1.2, tMax: 1.2, flash: 0, last: '', shakeX: 0, alpha: 1, pose: Object.assign({}, BP.idle), ph: 0, sky: null };
}
const P2 = () => boss.phase === 2;
// 受傷：第二階段（含天斬、狂暴）每一下多扣 1 點（一般 2 點、居合和見切反擊 3 點）
const hurt = (d, x) => hurtPlayer(d + (boss && boss.phase === 2 ? 1 : 0), x);
// 血線（斬浪、血月）：閃避的無敵幀擋不掉（技能、奧義的無敵還是有用）→ 只能靠走位躲
function hurtLine(d, x) { const P = player, d0 = P.dodgeT; if (P.dodgeSrc === 'dash') P.dodgeT = 0; const h0 = hitsTaken; hurt(d, x); if (hitsTaken === h0) P.dodgeT = d0; return hitsTaken !== h0; }
// 擦刃：刀光從身邊很近的地方掃過（比會痛的範圍再外面 45 以內）、這條線又沒斬到你 → 這條線斬完時通知角色（玄燕：算一次完美閃避）
const GRAZE = 45;
function grazeEnd(h) { if (h.gz && !h.hitP && !h.gzDone) { h.gzDone = true; const C = TH(); if (C.onGraze && state === 'play') C.onGraze(); } }
const sp = () => P2() ? .8 : 1;
// 預判：瞄準主角「過一下子之後」會在的位置（依照主角現在的速度）
function lead(t) { return [clamp(pcx() + player.vx * t, 30, VW - 30), clamp(pcy() + (player.ground ? 0 : player.vy * t * .5), 60, GROUND - 20)]; }
const cx = () => boss.x + boss.w / 2, cy = () => boss.y + boss.h * .45;
const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2;
function faceP() { boss.face = pcx() > cx() ? 1 : -1; }
function moveTo(x, footY) { boss.x = clamp(x - boss.w / 2, 10, VW - 10 - boss.w); boss.y = Math.min(footY, GROUND) - boss.h; }
function pickAttack() {
  const list = (P2() ? ['tele', 'dash', 'iai', 'guard', 'moon', 'dash', 'tele', 'lines', 'lines', 'lines'] : ['tele', 'dash', 'iai', 'guard', 'moon', 'dash', 'lines', 'lines']).filter(a => a !== boss.last);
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
  if (b.volley2) { b.volley2.t -= dt; if (b.volley2.t <= 0) { const a = b.volley2.a; b.volley2 = null; if (b.alpha > .3) fireQi(a); } }   // 第二階段瞬影：半格錯開的第二波（補在第一波的空隙）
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
      faceP(); target = { tele: BP.teleA, dash: BP.dashA, iai: BP.iaiA, guard: BP.guard, rain: BP.rain, lines: BP.rain, moon: BP.teleA }[b.next];
      windupFX(b.next === 'lines' || b.next === 'moon' ? 'rain' : b.next, k);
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
      if (b.t <= 0) { fireQi(b.aimA); b.volley2 = { t: .2, a: b.aimA + .19 }; b.left--; if (b.left > 0) setBoss('tele_out', .24); else recover('tele'); }
      break;

    // ---- 疾風連突 ----
    case 'dash_aim':                                        // 每段之間短暫停頓：轉向主角、往後拉刀（看它面向哪裡）
      target = BP.dashA; b.shakeX = Math.sin(b.ph * 80) * 2;
      if (Math.random() < dt * 30) spark(cx() - b.face * 20, b.y + b.h, 1, RED, 250, .6, -PI / 2);
      if (b.t <= 0) { setBoss('dash_go', 1); b.sx = cx(); b.sy = b.y + b.h; SFX.dash(); }
      break;
    case 'dash_go': {
      target = BP.dashB;
      const fx0 = cx(), fy0 = b.y + b.h, dx = b.dx - fx0, dy = b.dy - fy0, L = Math.hypot(dx, dy), v = (P2() ? 3000 : 2600) * dt;
      if ((b.ghT = (b.ghT || 0) - dt) <= 0) { b.ghT = .02; fx({ type: 'ghost', x: b.x, y: b.y, face: b.face, pose: Object.assign({}, BP.dashB), max: .25 }); }   // 殘影每 0.03 秒一個（以前每 1/120 秒，同時 20 幾個，手機會掉幀）
      if (L <= v) {
        moveTo(b.dx, b.dy);
        fx({ type: 'trail', x0: b.sx, y0: b.sy - 60, x1: b.dx, y1: b.dy - 60, max: .45 });
        spark(b.dx, b.dy - 60, 10, RED, 600, PI); flare(b.dx, b.dy - 60, 90, RED, .2); shake = Math.max(shake, 5);
        b.left--;
        if ((b.left <= 0 || b.sky) && b.shadeAfter !== undefined && b.shadeAfter !== null) { spawnShades('dash', b.shadeAfter); b.shadeAfter = null; }   // 最後一段衝完：影子出現
        if (b.sky) skyRecover();                            // 天斬中的俯衝：只有一段
        else if (b.left > 0) nextDash();
        else if (Math.random() < (P2() ? 1 : .85)) setBoss('dash_qi', .24 * sp());   // 連突的最後一段：有時候直接轉身補一發劍氣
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
        b.iaiN = (b.iaiN || 1);
        if (b.iaiN < (P2() ? 3 : 2)) {       // 居合連斬：第一階段兩刀、第二階段三刀（天斬中兩刀），之後每一刀都砍在「主角現在的高度」
          b.iaiN++; b.iai2 = true; b.glint = false;
          const y2 = clamp(pcy(), 260, GROUND - 26), x2 = cx() < VW / 2 ? 90 : VW - 90;
          b.iaiY = y2; moveTo(x2, y2 + b.h * .55); faceP(); burst(cx(), cy(), 10); SFX.blink();
          setBoss('iai2_wind', .42);
        } else { b.iai2 = false; b.iaiN = 1; if (b.sky) skyRecover(); else recover('iai'); }
      }
      break;
    case 'iai2_wind':                                       // 第二刀的前搖：一樣蹲低不動、眼睛閃光
      target = BP.iaiA; faceP(); windupFX('iai', 1 - b.t / b.tMax);
      if (b.t <= 0) iaiStrike(b.iaiY);
      break;

    // ---- 見切 ----
    case 'guard': target = BP.guard; faceP(); if (Math.random() < dt * 8) glint(cx() + b.face * 10, b.y + rand(10, 60), WHITE, 0, -40, .3); if (b.t <= 0) startLines('xq'); break;   // 沒被打：接「見切・返」（X 字穿過你）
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
        if (overlap(player, hb)) hurt(2, cx());   // 被見切反擊：2 點
        SFX.slash();
      }
      if (b.t <= 0) recover('counter');
      break;

    // ---- 血線斬：照劇本畫線、斬線、配其他招（劇本見下面 LINE_EV） ----
    case 'lines':
      target = b.lpose ? BP[b.lpose] : BP.rain; if (b.lface) b.face = b.lface;
      runScript(dt);
      if (b.scr.done && !hazards.some(h => h.type === 'bline' || h.type === 'orb' || h.type === 'moon')) { b.lpose = null; b.lface = 0; recover('lines'); }
      break;
    // ---- 狂暴（血量歸 0 之後 25 秒，劇本固定） ----
    case 'rage':
      target = b.lpose ? BP[b.lpose] : BP.guard; if (b.lface) b.face = b.lface;
      b.rage.t += dt; runScript(dt);
      if (b.rage.t >= RAGE_TIME) rageEnd();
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
        if (Math.random() < (P2() ? .95 : .8)) windup(pickAttack());   // 很常直接接下一招
        else setBoss('idle', P2() ? .1 : .18);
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
      faceP(); target = { aqi: BP.teleA, adive: BP.dashA, awave: BP.rain, aumb: BP.rain, iai: BP.iaiA }[b.next];
      windupFX(b.next === 'aqi' ? 'tele' : b.next === 'adive' ? 'dash' : b.next === 'awave' || b.next === 'aumb' ? 'rain' : 'iai', k);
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
  const floating = ['tele_out', 'tele_aim', 'dash_aim', 'dash_go', 'counter_in', 'sky_out', 'sky_wind', 'sky_rec', 'roar', 'iai2_wind', 'lines', 'rage'].includes(b.st) || (b.st === 'iai_strike' && (b.sky || b.iai2));
  if (!floating && b.y + b.h < GROUND) { b.vy += 2600 * dt; b.y = Math.min(GROUND - b.h, b.y + b.vy * dt); if (b.y + b.h >= GROUND) { b.vy = 0; dust(cx(), GROUND, 8); } } else if (!floating) b.vy = 0;
  // 姿勢：衝刺、反擊直接套用（要俐落），其他時候平滑過渡
  b.pose = b.st === 'dash_go' || b.st === 'counter_go' || b.st === 'iai_strike' ? Object.assign({}, target) : lerpPose(b.pose, target, 1 - Math.exp(-dt * (b.st === 'windup' || b.st === 'sky_wind' ? 14 : 10)), true);
  // 身體碰撞：衝刺中碰到會受傷；平常碰到只會被推開
  const body = { x: b.x + 8, y: b.y + 20, w: b.w - 16, h: b.h - 20 };
  if (overlap(p, body)) {
    if (b.st === 'dash_go') hurt(1, cx());
    else if (!['dead', 'intro', 'tele_out', 'sky_out', 'lines', 'rage'].includes(b.st) && !b.sky && p.dashT <= 0 && b.alpha > .5) {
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
  if (a === 'tele') { b.left = P2() ? 6 : 5; setBoss('tele_out', .14); spawnShades('qi', .3); }
  else if (a === 'dash') { b.left = P2() ? 7 : 6; nextDash(true); b.shadeAfter = 0; }   // 影子在連突最後一段衝完才出現（不然你閃本體的同時影子也衝過來，躲不掉）
  else if (a === 'iai') { iaiStrike(b.y + b.h > GROUND - 5 ? GROUND - 26 : cy()); spawnShades('dive', .25); }   // 在它身體的高度橫斬；影子在居合之後從頭上俯衝
  else if (a === 'guard') setBoss('guard', 1.0 * sp());
  else if (a === 'rain') { const g1 = swordWall(pcx(), 1.0), g2 = swordWall(g1, 2.4); if (P2()) swordWall(g2, 3.8); setBoss('rain', P2() ? 4.3 : 2.9); }
  else if (a === 'lines') startLines();
  else if (a === 'moon') startLines('moon');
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
  setBoss('dash_aim', P2() ? .14 : .17);
}
function fireQi(base, spd0) {
  const spd = spd0 || (P2() ? 560 : 470);
  for (let i = 0; i < 5; i++) {
    const a = base + (i - 2) * .38;
    hazards.push({ type: 'qi', x: cx(), y: cy(), vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, ang: a, life: 3, age: 0 });
  }
  flare(cx(), cy(), 100, RED, .2); SFX.slash(); shake = Math.max(shake, 3);
}
function iaiStrike(y) { iaiHit(y); setBoss('iai_strike', .2); }
function iaiHit(y) {                                      // 一刀橫斬整個場地，劍鬼瞬間到另一邊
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
}
function swordRain(n, warn) {                             // 劍先浮現在空中（看得到），再往下插
  const xs = [pcx()]; for (let i = 1; i < n; i++) xs.push(clamp(pcx() + rand(-420, 420), 50, VW - 50));
  xs.forEach((x, i) => hazards.push({ type: 'rain', x, y: rand(110, 170), vy: 0, warn: warn + i * .08, wt: warn + i * .08, landY: surfaceY(x), stuck: 0 }));
}
// 全頻劍雨：整個場地每 62 一把劍，只留一個寬約 200 的缺口（在你旁邊 260，往場地中間那邊）→ 跑進缺口
//   從 from 算缺口；warn＝第一把劍多久後插下來（從左到右每把晚 0.02 秒）；回傳缺口位置（第二波從這裡再算）
function swordWall(from, warn) {
  const side = from < VW / 2 ? 1 : -1, gx = clamp(from + side * 260, 130, VW - 130);
  let i = 0;
  for (let x = 40; x < VW; x += 62) if (Math.abs(x - gx) > 100) { const w = warn + (i++) * .02; hazards.push({ type: 'rain', x, y: rand(110, 150), vy: 0, warn: w, wt: w, landY: surfaceY(x), stuck: 0 }); }
  return gx;
}
// 地裂斬本體：劍鬼（不在那裡的話先瞬移過去）站在 x 的地上往 dir 斬一刀，六道小刀氣從它腳邊排成一列衝出去（高約 64，一起跳過）
function groundWave(x, dir) {
  const b = boss;
  if (Math.abs(cx() - x) > 30 || b.y + b.h < GROUND - 4) { burst(cx(), cy(), 10); moveTo(x, GROUND); burst(cx(), cy(), 14); SFX.blink(); }
  b.face = dir; b.alpha = 1;
  const x0 = cx() + dir * 30;
  for (let i = 0; i < 6; i++) hazards.push({ type: 'qi', mini: true, x: x0 - dir * i * 30, y: GROUND - 33, vx: dir * 650, vy: 0, ang: dir > 0 ? 0 : PI, life: 3.5, age: .3, ground: true });
  flare(x0, GROUND - 20, 120, RED, .2); spark(x0, GROUND - 6, 16, RED, 420, PI); shake = Math.max(shake, 7); SFX.slash(); tone(110, .25, 'sawtooth', .15, .5);
}
function burst(x, y, n) { spark(x, y, n, RED, 500, PI); for (let i = 0; i < n / 2; i++) glint(x + rand(-25, 25), y + rand(-40, 40), RED, rand(-60, 60), rand(-80, 0), .4); }

// ---------------------------------------------------------------------
// 血線斬（參考《忍者必須死》）：紅線一條一條「畫出來」（還不會痛）→ 照畫出來的順序沿著線斬過去（刀鋒經過的地方會痛）
//   線畫完到開斬至少隔 BL.react 秒；每一種血線都有固定搭配的招（劇本），保證有地方躲
// ---------------------------------------------------------------------
const BL = { hw: 30, act: 150, react: .3 };                 // 斬浪：寬 ±30（「＞＞＞」一疊）、刀鋒後面 150 都會痛；線畫完到開斬至少 0.3 秒                 // 斬擊粗細、刀鋒後面還有傷害的長度、線畫完到開斬至少隔幾秒
// 一條血線：(x0,y0)→(x1,y1)；tA 開始畫、dd 畫多久；tS 開始斬、sd 斬多久（都從現在算）
function bline(x0, y0, x1, y1, tA, dd, tS, sd, lite) {
  const len = Math.hypot(x1 - x0, y1 - y0) || 1;
  hazards.push({ type: 'bline', x0, y0, x1, y1, len, c: 0, tA, dd, tS: Math.max(tS, tA + dd + BL.react), sd, ticked: false, cut: false, lite: !!lite });
}
// 從 (x,y) 往角度 a（0＝往右、正＝往下）射出去，一直到碰到畫面邊或地面
function rayEnd(x, y, a) {
  const dx = Math.cos(a), dy = Math.sin(a); let t = 3000;
  if (dx > 1e-6) t = Math.min(t, (VW + 40 - x) / dx); if (dx < -1e-6) t = Math.min(t, (-40 - x) / dx);
  if (dy > 1e-6) t = Math.min(t, (GROUND - y) / dy); if (dy < -1e-6) t = Math.min(t, (-40 - y) / dy);
  return [x + dx * t, y + dy * t];
}
// 穿過 (px,py)、角度 a 的線，兩頭延伸到畫面邊或地面
function lineThrough(px, py, a) { const [x1, y1] = rayEnd(px, py, a), [x0, y0] = rayEnd(px, py, a + PI); return [x0, y0, x1, y1]; }
function updateBline(h, dt) {
  h.c += dt;
  if (!h.ticked && h.c >= h.tA) { h.ticked = true; tone(900 + Math.random() * 300, .04, 'triangle', .03); }
  if (!h.cut && h.c >= h.tS) {
    h.cut = true; SFX.slash();
    if (h.lite) { boss.kick = timer; boss.kickDir = -(boss.kickDir || 1); shake = Math.max(shake, 4); }
    if (h.lite) for (let i = 0; i < 3; i++) { const u = Math.random(); shatter(h.x0 + (h.x1 - h.x0) * u, h.y0 + (h.y1 - h.y0) * u, 2, '255,60,80'); }   // 千刃：斬過去會噴出紅色碎片
  }
  if (h.c > h.tS + h.sd + .4) { h.dead = true; return; }
  if (h.c > h.tS + h.sd + .02) { grazeEnd(h); return; }
  if (h.c < h.tS) return;
  // 刀鋒的位置 head（沿線的距離），head 後面 BL.act 這一段會痛
  const u = clamp((h.c - h.tS) / h.sd, 0, 1), head = u * h.len, from = Math.max(0, head - BL.act);
  const dx = (h.x1 - h.x0) / h.len, dy = (h.y1 - h.y0) / h.len, r = BL.hw, P = player;
  const gr = r - 4 + GRAZE;
  for (let d = from; d <= head; d += 10) {
    const x = h.x0 + dx * d, y = h.y0 + dy * d;
    if (x > P.x - r + 4 && x < P.x + P.w + r - 4 && y > P.y - r + 4 && y < P.y + P.h + r - 4) { if (hurtLine(1, x)) h.hitP = true; break; }
    if (!h.gz && x > P.x - gr && x < P.x + P.w + gr && y > P.y - gr && y < P.y + P.h + gr) h.gz = true;
  }
  if (Math.random() < dt * 60) { const x = h.x0 + dx * head, y = h.y0 + dy * head; parts.push({ spark: true, x, y, vx: rand(-200, 200), vy: rand(-200, 200), drag: 5, gv: 0, life: .2, max: .2, c: RED, w: 1.6 }); }
}
function drawBline(h) {
  if (h.c < h.tA) return;
  const dx = (h.x1 - h.x0) / h.len, dy = (h.y1 - h.y0) / h.len;
  const drawn = clamp((h.c - h.tA) / h.dd, 0, 1) * h.len;
  const fade = h.c > h.tS + h.sd ? clamp(1 - (h.c - h.tS - h.sd) / .4, 0, 1) : 1;
  g.lineCap = 'round';
  // 預告的線（細、一閃一閃，越接近開斬越亮）
  if (h.c < h.tS + h.sd) {
    const near = clamp(1 - (h.tS - h.c) / .6, 0, 1), pulse = .55 + .45 * Math.sin(timer * (14 + 26 * near));
    g.strokeStyle = `rgba(${RED},${.18 + .2 * near})`; g.lineWidth = 9;
    g.beginPath(); g.moveTo(h.x0, h.y0); g.lineTo(h.x0 + dx * drawn, h.y0 + dy * drawn); g.stroke();
    g.strokeStyle = h.lite ? `rgba(255,${190 + 50 * near * pulse | 0},${200 + 40 * near * pulse | 0},${.8 + .2 * pulse})`   // 千刃（紅色背景上）：用淡粉白色的線才看得清楚
      : `rgba(255,${60 + 80 * near * pulse | 0},${70 + 60 * near * pulse | 0},${.75 + .25 * pulse})`; g.lineWidth = (h.lite ? 1.6 : 2.2) + 1.5 * near;
    g.beginPath(); g.moveTo(h.x0, h.y0); g.lineTo(h.x0 + dx * drawn, h.y0 + dy * drawn); g.stroke();
    if (drawn < h.len) glowDot(h.x0 + dx * drawn, h.y0 + dy * drawn, 14, [[0, '255,255,255', 1], [.4, RED, .8], [1, RED, 0]]);   // 正在畫的筆尖
  }
  // 斬過去：線變亮（刀痕），刀鋒是一道往前衝的刀光（斬浪），寬 ±BL.hw
  if (h.c >= h.tS) {
    const head = clamp((h.c - h.tS) / h.sd, 0, 1) * h.len, hx = h.x0 + dx * head, hy = h.y0 + dy * head;
    g.strokeStyle = `rgba(${RED},${.7 * fade})`; g.lineWidth = 7;
    g.beginPath(); g.moveTo(h.x0, h.y0); g.lineTo(hx, hy); g.stroke();
    g.strokeStyle = `rgba(255,225,230,${fade})`; g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(h.x0, h.y0); g.lineTo(hx, hy); g.stroke();
    if (h.c <= h.tS + h.sd + .06) drawStreak(hx, hy, dx, dy, Math.min(head, BL.act));
  }
}
// 千刃的線很多（狂暴最後同時 70 條）：同一種樣子的線合成一條路徑一次畫完（以前每條線各畫 2～4 次）
function drawLiteBatch() {
  // 所有的血線一起畫：同一種樣子的線合成一條路徑一次畫完（順序版一招就有 20～40 條線，以前每條各畫 2～4 次）
  //   一般的線：暗紅寬底＋紅色細線，快斬的那幾條變亮、一閃一閃；千刃的線：淡粉白
  let any = false;
  for (const h of hazards) if (h.type === 'bline') { any = true; break; }
  if (!any) return;
  const pulse = .55 + .45 * Math.sin(timer * 30);
  const P = { far: new Path2D(), near: new Path2D(), lfar: new Path2D(), lnear: new Path2D(), cut: new Path2D(), lcut: new Path2D() }, waves = [], tips = [];
  for (const h of hazards) {
    if (h.type !== 'bline' || h.c < h.tA) continue;
    const dx = (h.x1 - h.x0) / h.len, dy = (h.y1 - h.y0) / h.len;
    if (h.c < h.tS + h.sd) {
      const k = clamp((h.c - h.tA) / h.dd, 0, 1), drawn = k * h.len, nr = h.tS - h.c < .45, Q = h.lite ? (nr ? P.lnear : P.lfar) : (nr ? P.near : P.far);
      Q.moveTo(h.x0, h.y0); Q.lineTo(h.x0 + dx * drawn, h.y0 + dy * drawn);
      if (k < 1) tips.push([h.x0 + dx * drawn, h.y0 + dy * drawn]);
    }
    if (h.c >= h.tS && h.c < h.tS + h.sd + .25) {
      const head = clamp((h.c - h.tS) / h.sd, 0, 1) * h.len, Q = h.lite ? P.lcut : P.cut;
      Q.moveTo(h.x0, h.y0); Q.lineTo(h.x0 + dx * head, h.y0 + dy * head);
      if (h.c <= h.tS + h.sd + .06) waves.push([h.x0 + dx * head, h.y0 + dy * head, dx, dy, Math.min(head, BL.act)]);
    }
  }
  g.lineCap = 'butt';
  g.strokeStyle = `rgba(${RED},.25)`; g.lineWidth = 8; g.stroke(P.near);   // 寬的暗紅底只畫快要斬的那幾條（寬線很耗）
  g.strokeStyle = 'rgba(255,70,85,.8)'; g.lineWidth = 2.2; g.stroke(P.far);
  g.strokeStyle = `rgba(255,${120 + 100 * pulse | 0},${130 + 90 * pulse | 0},${.8 + .2 * pulse})`; g.lineWidth = 3.4; g.stroke(P.near);
  g.strokeStyle = 'rgba(255,190,200,.6)'; g.lineWidth = 1.5; g.stroke(P.lfar);
  g.strokeStyle = `rgba(255,${235 + 20 * pulse | 0},${240 + 15 * pulse | 0},${.75 + .25 * pulse})`; g.lineWidth = 3; g.stroke(P.lnear);
  g.strokeStyle = 'rgba(255,225,230,.85)'; g.lineWidth = 3; g.stroke(P.lcut);
  g.strokeStyle = `rgba(${RED},.75)`; g.lineWidth = 6; g.stroke(P.cut); g.strokeStyle = 'rgba(255,225,230,.95)'; g.lineWidth = 2.4; g.stroke(P.cut);
  g.lineCap = 'round';
  for (const [x, y] of tips) glowDot(x, y, 14, [[0, '255,255,255', 1], [.4, RED, .8], [1, RED, 0]]);
  for (const w of waves) drawStreak(...w);
}
// 刀鋒：一段跟傷害一樣寬（±BL.hw）的刀光，前粗後細（以前是一疊「＞」箭頭，使用者要拿掉）
function drawStreak(hx, hy, dx, dy, back) {
  const tx = hx - dx * back, ty = hy - dy * back;
  g.lineCap = 'round';
  g.strokeStyle = 'rgba(120,0,16,.55)'; g.lineWidth = BL.hw * 2; g.beginPath(); g.moveTo(tx + dx * back * .5, ty + dy * back * .5); g.lineTo(hx, hy); g.stroke();
  g.strokeStyle = `rgba(${RED},.75)`; g.lineWidth = BL.hw * 1.1; g.beginPath(); g.moveTo(tx, ty); g.lineTo(hx, hy); g.stroke();
  g.strokeStyle = 'rgba(255,240,245,.95)'; g.lineWidth = 5; g.beginPath(); g.moveTo(tx, ty); g.lineTo(hx, hy); g.stroke();
  glowDot(hx, hy, 40, [[0, '255,255,255', 1], [.35, RED, .8], [1, RED, 0]]);
}
// 斬浪：在 (x,y) 往 a 方向衝的一疊「＞」（已經不用了），len＝後面拖多長（剛出發時比較短）
function drawWave(x, y, a, len) {
  // 斬浪（使用者說「＞＞＞」像箭頭 → 拿掉）：改成一道沿線衝過去的刀光，寬 ±BL.hw（跟判定一樣寬），前面亮、後面淡
  const W = BL.hw, L = Math.max(40, len);
  g.translate(x, y); g.rotate(a);
  g.fillStyle = 'rgba(150,0,20,.55)'; g.beginPath(); g.ellipse(-L / 2, 0, L / 2 + 6, W, 0, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255,70,95,.85)'; g.beginPath(); g.ellipse(-L * .4, 0, L * .4 + 4, W * .55, 0, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255,235,240,.95)'; g.beginPath(); g.ellipse(-L * .3, 0, L * .3 + 2, W * .2, 0, 0, TAU); g.fill();
  glowDot(0, 0, 30, [[0, '255,255,255', 1], [.35, RED, .8], [1, RED, 0]]);
  g.rotate(-a); g.translate(-x, -y);
}
// ---- 千刃（參考影片：黑幕一個 X 字閃光 → 畫面變紅、整個畫面被細線織成牢籠 → 亮白的刀一刀一刀沿線斬過 → 黑幕一條地平線 → 一刀斬過、黑白反轉的衝擊畫面）----
//   牢籠的線全部「避開」一個口袋：一般戰鬥是你開始時站的位置（站著別動）、狂暴是畫面正中間
//   最後地平線那一刀貼地 → 跳
function srng(seed) { let s = seed | 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const POCKET = { hw: 28, h: 60, m: 40 };                 // 口袋（使用者：中央的空隙要填滿 → 縮小到剛好站得下一個人）：寬 ±28、高 60；線要離口袋再遠 40（刀光寬 ±30＋一點餘裕）→ 站在中心左右 27 以內、不要跳
function cageLines(px, seed, n) {
  const R = srng(seed), out = [];
  const x0 = px - POCKET.hw - POCKET.m, x1 = px + POCKET.hw + POCKET.m, y0 = GROUND - POCKET.h - POCKET.m;
  for (let tries = 0; out.length < n && tries < 600; tries++) {
    const near = R() < .65, a = R() * PI;                   // 大部分的線貼著口袋旁邊過（把中央填滿，像把你關在裡面）
    const qx = near ? px + (R() - .5) * 400 : R() * VW, qy = near ? GROUND - R() * 320 : 40 + R() * (GROUND - 60);
    const L = lineThrough(qx, qy, a), dx = L[2] - L[0], dy = L[3] - L[1], len = Math.hypot(dx, dy);
    if (len < 300) continue;
    let ok = true;
    for (let d = 0; d <= len; d += 6) { const x = L[0] + dx * d / len, y = L[1] + dy * d / len; if (x > x0 && x < x1 && y > y0) { ok = false; break; } }
    if (ok) out.push(L);
  }
  return out;
}
// 劇本動作：畫面背景（黑幕／紅幕）、X 字閃光、黑白反轉衝擊、劍鬼消失／出現
const CX = {
  bg(k, dur) { return () => { boss.cine = { k, until: timer + dur }; }; },
  xflash(x, y) { return () => {
    hazards.push({ type: 'xflash', fx: true, x, y, life: .75, max: .75 });
    spark(x, y, 26, RED, 900, PI); shatter(x, y, 10, '255,60,80'); shake = Math.max(shake, 10); burst3(x, y, 40, 600); boss.fin0 = timer;
    SFX.slash(); tone(160, .5, 'sawtooth', .16, .3); noiseBurst(.35, .3, 3000);
  }; },
  hide() { return () => { boss.alpha = 0; }; },
  cage(px, seed, n, slashAt, step = .055) { return () => {
    cageLines(px, seed, n).forEach((L, i) => bline(...L, i * .035, .1, slashAt + i * step, .12, true));
    tone(1400, .5, 'triangle', .05, 2);
  }; },
  slit() { return () => bline(-20, GROUND - 26, VW + 20, GROUND - 26, 0, .2, .6, .08, true); },
  impact() { return () => {
    boss.impact = timer + .2; boss.wflash = timer + .6; burst3(VW / 2, GROUND - 26, 70, 900);
    flare(VW / 2, GROUND - 26, 420, WHITE, .4); spark(VW / 2, GROUND - 26, 40, RED, 1300, PI);
    for (let i = 0; i < 6; i++) shatter(rand(200, VW - 200), GROUND - rand(10, 200), 3, '255,60,80');
    shake = 18; tone(70, .7, 'sawtooth', .22, .3); noiseBurst(.5, .4, 2000);
  }; }
};
// 彈幕用的血珠：直線飛、半徑 r
function orb(x, y, vx, vy, delay, r = 15) { hazards.push({ type: 'orb', x, y, vx, vy, r, wait: delay, age: 0 }); }

// ---- 劇本：在 t 秒做某件事 ----
//   boss.scr 只存「劇本名字＋參數＋走到第幾個」（不存函式），事件清單要用的時候再依參數重建
//   → Boss 的狀態可以整個複製（存檔／讀檔、TAS 用 structuredClone），重建出來的清單每次都一樣
const EVC = new WeakMap();
function evOf(S0) {
  let ev = EVC.get(S0);
  if (!ev) { ev = (S0.name === 'rage' ? rageScript() : LINE_EV[S0.name](S0.a)).sort((a, c) => a[0] - c[0]); EVC.set(S0, ev); }
  return ev;
}
function runScript(dt) {
  const S0 = boss.scr; if (!S0) return;
  const ev = evOf(S0); S0.c += dt;
  while (S0.i < ev.length && ev[S0.i][0] <= S0.c) ev[S0.i++][1]();
  if (S0.i >= ev.length && S0.c >= S0.end) S0.done = true;
}
function script(name, a, end) { boss.scr = { c: 0, i: 0, name, a, end, done: false }; }
// 劇本裡用的動作
const BX = {
  to(x, footY, pose) { return () => { moveTo(x, footY); boss.alpha = 1; boss.lpose = pose; boss.lface = pcx() > x ? 1 : -1; burst(cx(), cy(), 12); SFX.blink(); }; },
  toSide(footY, pose) { return () => BX.to(pcx() > VW / 2 ? 110 : VW - 110, footY, pose)(); },   // 落到離你遠的那一邊
  pose(pose) { return () => { boss.lpose = pose; }; },
  eye() { return () => { const [ex, ey] = eyePos(); flare(ex, ey, 70, WHITE, .22); tone(3200, .08, 'triangle', .06); }; },
  iai(y) { return () => { iaiHit(y); boss.lpose = 'iaiB'; }; },
  qiFan(spd, off = 0) { return () => { const [lx, ly] = lead(.3); fireQi(Math.atan2(ly - cy(), lx - cx()) + off, spd); boss.lpose = 'slash'; }; },
  trainFar() { return () => BX.train(true, pcx() > VW / 2 ? 20 : VW - 20)(); },   // 從離你遠的那一邊場地邊緣衝過來
  train(dirToPlayer, x0) { return () => {                 // 地裂：劍鬼落到那裡、一刀斬在地上 → 六道小刀氣從它腳邊排成一列沿地面衝過去
    const x = x0 ?? cx(), dir = dirToPlayer ? (pcx() >= x ? 1 : -1) : (x < VW / 2 ? 1 : -1);
    groundWave(x, dir); boss.lpose = 'slash'; boss.lface = dir;
  }; }
};

// ---- 血線的五種劇本（線怎麼畫 ＋ 固定搭配哪一招）----
// LINE_ARGS：開始時記下需要的參數（例如你當時的位置）；LINE_EV：依參數排出事件；LINE_END：劇本多長
// =====================================================================
// 血線・跳躍版（使用者：「線幾乎都躲不掉、影片是用微調；示範影片是用跳來規避，不是高難度抽獎」）
//   線都是橫的或斜得很平的，刀光沿著線跑過去；看「線在你腳邊有多高」決定怎麼躲，不用左右微調：
//     貼地（約 24）→ 輕點跳；胸口（約 72）→ 按住跳（跳高）；頭頂（約 130）→ 站著別跳（跳起來會撞到）
//     第二關有平台：兩邊的平台（高 140）會被「頭頂」那條斬到 → 在平台上要跳；中間的平台（高 275）另外有一條「台上」的線（約 300，地上跳不到那麼高）→ 在中間平台上要跳
//     → 不管站在地上還是平台上，站著不動一定會被斬到
//   線一條一條照順序斬，同一個位置兩條線之間至少隔 0.8 秒（跳起來落地來得及）→ 照節奏「跳、站、跳高、站」
// =====================================================================
const range = (a, b, s) => { const r = []; if (a <= b) for (let x = a; x <= b + .01; x += s) r.push(x); else for (let x = a; x >= b - .01; x -= s) r.push(x); return r; };
const HT = { L: 24, C: 72, H: 130, P: 300 };              // 四種高度：貼地、胸口、頭頂、中間平台上（線中心離地多高）
const SDH = .5;                                          // 一條橫線從頭斬到尾 0.5 秒（約每秒 2900，看得到刀光跑過來）
// 橫線：fromL＝從左邊斬過來；h0 → h1＝線在起點、終點的高度（不一樣就是斜線）
function hl(fromL, h0, h1, tA, slash, o = {}) {
  const xa = fromL ? -20 : VW + 20, xb = fromL ? VW + 20 : -20;
  bline(xa, GROUND - h0, xb, GROUND - (h1 ?? h0), tA, o.dd ?? .3, slash, o.sd ?? SDH, o.lite);
}
// 一串橫線：seq＝[[高度, 從左?, 終點高度, 加台上線?], ...]，每條間隔 gap（換方向的時候自動多 0.5 秒，讓每個位置的間隔都 ≥ 0.8）
//   加台上線：同一刀再多一條「中間平台上」高度的線（只配貼地、胸口的線：兩邊平台上的人這一刀不用跳，不會被台上線卡住）
function hlSeq(ev, t0, seq, lead, gap, o = {}) {
  let t = lead, prev = null;
  seq.forEach(([h, fromL, h1, pp], i) => {
    if (prev !== null && prev !== fromL) t += (o.sd ?? SDH);
    const T = t, ta = Math.max(0, T - 1.0);
    ev.push([t0 + ta, () => { hl(fromL, h, h1, 0, T - ta, o); if (pp) hl(fromL, HT.P, HT.P, 0, T - ta, o); }]);
    t += gap; prev = fromL;
  });
  return t0 + t - gap;                                     // 最後一條開始斬的時間
}
// 低扇：從場邊地上 (ox) 射出幾條很平的線（0～10 度），刀光往外跑；最低的先斬 → 每個位置看線的高度決定跳不跳
function lowFanEv(ev, t0, ox, lead, gap, degs) {
  const dir = ox < VW / 2 ? 1 : -1;
  degs.forEach((dg, i) => { const a = dir > 0 ? -dg * PI / 180 : PI + dg * PI / 180, [x1, y1] = rayEnd(ox, GROUND - 20, a); ev.push([t0, () => bline(ox, GROUND - 20, x1, y1, i * .06, .2, lead + i * gap, .5)]); });
}
// 連環低斬：地上一段低線（中心 c、左右各 175，四段剛好接滿整個場地），刀光從中心往兩邊跑
function lowStar(c, h, slash) { bline(c, GROUND - h, c - 175, GROUND - h, 0, .2, slash, .2); bline(c, GROUND - h, c + 175, GROUND - h, 0, .2, slash, .2); flare(c, GROUND - h, 80, RED, .2); }
// 月輪：一個很大的圓弧、最低點貼著地面（在 xc），刀光沿著弧掃過去 → 最低點附近要跳、旁邊一點要跳高、再遠就在頭頂（別跳）
function lowArc(xc, R, fromL, tA, slash, sd = .6) {
  const cy = GROUND - HT.L - R, span = Math.asin(Math.min(.99, 600 / R));   // 左右各 600 寬：弧很平，兩端也只到約 190 高
  moonArc(xc, cy, R, fromL ? PI / 2 + span : PI / 2 - span, fromL ? PI / 2 - span : PI / 2 + span, tA, .3, slash, sd, { hw: 30, tail: .2 });
}
// 千刃（使用者 2026-12-10：要滿畫面交叉斜線的樣子，斜線也會痛，但要能站在原地用跳躲）
//   50 條斜線（角度 6～32 度）照時間順序一條一條斬，每條斬之前 1.4 秒先畫出來；最後地平線一刀
//   線是用 /home/claude/gen/gen_finale.js 產生的：每丟一條線，就檢查每個位置（每 20 像素）「站著不左右移動、只用輕點／中跳／跳高」
//   還躲不躲得過整段（按跳早或晚 0.03 秒也要躲得過；從地面、從兩邊平台開始都要）→ 躲得過才收下；而且每個位置站著不跳都至少會被斬 2 次（沒有安全死角）
//   斜線在你身邊的高度：貼地 → 輕點跳；比腰低 → 跳高；頭頂 → 站著別跳（跟其他血線一樣看高度）。中間平台上躲不過 → 下來
//   每條：[起點 x, 起點 y, 終點 x, 終點 y, 開斬時間（從千刃開始算）, 斬完要幾秒]；刀光從起點往終點跑
const FINALE = [
  [754, 20, -20, 352, 0.88, 0.29],
  [-20, 461, 1460, 140, 0.98, 0.52],
  [215, 740, 1460, 127, 1.03, 0.48],
  [-20, 163, 1460, 667, 1.08, 0.54],
  [-20, 639, 495, 740, 1.19, 0.25],
  [1460, 440, -20, 720, 1.32, 0.52],
  [-20, 361, 1460, 154, 1.38, 0.52],
  [-20, 140, 1460, 355, 1.39, 0.52],
  [1460, 123, -20, 320, 1.44, 0.51],
  [1201, 20, -20, 255, 1.48, 0.43],
  [1131, 20, -20, 310, 1.56, 0.41],
  [-20, 191, 1405, 740, 1.66, 0.53],
  [-20, 248, 1380, 740, 1.78, 0.51],
  [-20, 497, 1460, 112, 1.82, 0.53],
  [1460, 416, -20, 242, 1.9, 0.51],
  [1460, 137, -20, 724, 1.99, 0.55],
  [1460, 414, -20, 219, 2.05, 0.51],
  [1228, 20, -20, 506, 2.13, 0.46],
  [-20, 433, 1145, 20, 2.18, 0.43],
  [-20, 423, 1131, 20, 2.23, 0.42],
  [1311, 20, -20, 400, 2.24, 0.48],
  [1460, 442, 670, 20, 2.31, 0.31],
  [-20, 444, 693, 20, 2.4, 0.29],
  [-20, 298, 529, 20, 2.4, 0.25],
  [-20, 525, 1409, 20, 2.62, 0.52],
  [1460, 371, 372, 20, 2.62, 0.39],
  [857, 740, -20, 507, 2.64, 0.31],
  [1397, 740, -20, 112, 2.73, 0.53],
  [-20, 182, 1460, 341, 2.86, 0.51],
  [1460, 402, -20, 140, 2.88, 0.52],
  [1460, 352, 260, 20, 2.99, 0.43],
  [1368, 20, -20, 429, 3.04, 0.5],
  [1460, 600, 258, 20, 3.35, 0.46],
  [484, 740, -20, 533, 3.42, 0.25],
  [378, 20, 1460, 435, 3.46, 0.4],
  [1460, 613, 474, 740, 3.5, 0.34],
  [1460, 350, 583, 20, 3.62, 0.32],
  [1460, 343, 724, 20, 3.68, 0.28],
  [62, 20, 1257, 740, 3.77, 0.48],
  [785, 20, -20, 350, 3.96, 0.3],
  [918, 20, -20, 515, 3.97, 0.37],
  [497, 20, 1460, 481, 4.03, 0.37],
  [1460, 291, -20, 87, 4.09, 0.52],
  [329, 740, 1460, 213, 4.25, 0.43],
  [1460, 478, -20, 269, 4.31, 0.52],
  [555, 20, -20, 297, 4.36, 0.25],
  [-20, 291, 1460, 507, 4.36, 0.52],
  [1460, 525, -20, 116, 4.5, 0.53],
  [-20, 342, 1153, 740, 4.52, 0.43],
  [141, 20, 1460, 397, 4.59, 0.47]
];
const FINALE_PRE = 1.4;
function finaleEv(ev, t0, mirror) {
  for (const [x0, y0, x1, y1, tS, sd] of FINALE) {
    const X = x => mirror ? VW - x : x, ta = t0 + tS - FINALE_PRE;
    ev.push([ta, () => bline(X(x0), y0, X(x1), y1, 0, .15, FINALE_PRE, sd, true)]);
  }
}
const L_ = HT.L, C_ = HT.C, H_ = HT.H, P_ = HT.P;
const LINE_ARGS = {
  cross: () => ({ p2: P2() }), xq: () => ({ fromL: cx() < pcx(), p2: P2() }),
  sky: () => ({ fromL: pcx() > VW / 2, p2: P2() }), rays: () => ({ ox: pcx() > VW / 2 ? 0 : VW, p2: P2() }),
  fence: () => ({ fromL: pcx() > VW / 2, p2: P2() }), lattice: () => ({ fromL: pcx() > VW / 2, p2: P2() }),
  star: () => ({ ltr: pcx() > VW / 2, p2: P2() }),
  moon: () => ({ p2: P2(), x: clamp(pcx(), 200, VW - 200) }),
  chase: () => ({ bx: pcx() < VW / 2 ? 160 : VW - 160 }),
  cage: () => ({ fromL: pcx() > VW / 2, seed: Math.floor(Math.random() * 1e9) })
};
// LINE_END：劇本至少跑多久（事件還沒放完就會等到放完）
const LINE_END = { cross: 4, xq: 2.4, sky: 5.4, rays: 6, fence: 5.6, lattice: 4.9, star: 6, moon: 6, chase: 5.4, cage: 7.6 };
const LINE_END_P2 = { cross: 5.6, xq: 3.2, sky: 6.9, rays: 10.6, fence: 7.4, lattice: 5.7, star: 9.2, moon: 8 };
const LINE_EV = {
  // 斜斬：一條從左邊貼地斜到右邊頭頂、一條從右邊貼地斜到左邊頭頂（第二階段再兩條、角度反過來）→ 貼地＋台上一刀 → 劍鬼落地居合（跳）
  cross({ p2 }) {
    const ev = [[0, BX.to(VW / 2, 260, 'rain')]], seq = [[14, true, 150], [14, false, 150]];
    if (p2) seq.push([150, true, 14], [150, false, 14]);
    seq.push([L_, false, null, true]);
    const last = hlSeq(ev, 0, seq, 1.0, .9);
    const t = last + SDH + .45;
    ev.push([t, BX.toSide(GROUND, 'iaiA')], [t + .35, BX.eye()], [t + .57, BX.iai(GROUND - 26)]);
    return ev;
  },
  // 見切・返（見切沒被打到時）：從劍鬼那邊貼地一刀（跳）→ 頭頂一刀（別跳）（第二階段再一刀胸口：跳高）
  xq({ fromL, p2 }) { const ev = [[0, BX.pose('slash')]]; hlSeq(ev, 0, p2 ? [[L_, fromL, null, true], [H_, fromL], [C_, fromL]] : [[L_, fromL, null, true], [H_, fromL]], .55, .85); return ev; },
  // 天地亂斬：貼地、頭頂、貼地……（第二階段加胸口），每 0.8 秒一條、都從同一邊 → 跳、站、跳、站
  sky({ fromL, p2 }) {
    const ev = [[0, BX.to(fromL ? 140 : VW - 140, 230, 'rain')]];
    const seq = (p2 ? [L_ + 'p', H_, C_ + 'p', H_, L_, C_ + 'p', H_] : [L_ + 'p', H_, L_, H_, L_ + 'p']).map(h => [parseInt(h), fromL, null, String(h).endsWith('p')]);
    const last = hlSeq(ev, 0, seq, 1.0, .8);
    const tq = last + SDH + .5;
    ev.push([tq - .4, BX.pose('teleA')], [tq, BX.qiFan()], [tq + .2, BX.qiFan(0, .19)]);
    return ev;
  },
  // 低扇：劍鬼落在離你遠的場邊，地上射出 5 條很平的線（0、2.5、5、7.5、10 度），刀光往外跑，最低的先斬（第二階段另一邊再一次）→ 地裂
  rays({ ox, p2 }) {
    const ev = [[0, BX.to(ox ? VW - 60 : 60, GROUND, 'rain')]], degs = [0, 2.5, 5, 7.5, 10];
    lowFanEv(ev, 0, ox, 1.0, .85, degs);
    let last;
    if (p2) {   // 第二階段：第一刀（貼地那條）同時多一條台上線；另一邊再一次低扇 → 頭頂一刀
      ev.push([0, () => hl(!ox, P_, P_, 0, 1.0)]);
      ev.push([4.4, BX.to(ox ? 60 : VW - 60, GROUND, 'rain')]); lowFanEv(ev, 4.4, ox ? 0 : VW, .9, .85, degs);
      last = hlSeq(ev, 0, [[H_, !!ox]], 9.6, .85);
    } else last = hlSeq(ev, 0, [[H_, !ox], [L_, !ox, null, true]], 5.3, .85);   // 低扇之後：頭頂一刀（平台上的人跳）→ 貼地＋台上一刀
    const tt = last + SDH + .45;
    ev.push([tt, BX.pose('slash')], [tt, BX.trainFar()]);
    return ev;
  },
  // 雙向橫斬：左右兩邊輪流橫斬，高度貼地／頭頂／胸口輪流 → 照節奏跳或站 → 地裂（跳）
  fence({ fromL, p2 }) {
    const ev = [[0, BX.to(VW / 2, 200, 'rain')]], f = fromL;
    const seq = p2 ? [[L_, f, null, true], [L_, f], [H_, !f], [C_, !f, null, true], [L_, f], [H_, f], [C_, !f, null, true]] : [[L_, f, null, true], [H_, f], [L_, !f], [C_, !f, null, true], [H_, f]];
    const last = hlSeq(ev, 0, seq, 1.0, .85);
    ev.push([last + SDH + .45, BX.train(false, f ? 20 : VW - 20)]);
    return ev;
  },
  // 網格：貼地、胸口、頭頂三條線一起畫出來，照「貼地 → 胸口 → 頭頂 → 貼地」的順序斬（跳、跳高、站、跳）→ 居合（跳）
  lattice({ fromL, p2 }) {
    const ev = [[0, BX.to(VW / 2, 120, 'rain')]];
    const seq = (p2 ? [L_ + 'p', C_, H_, L_, C_ + 'p'] : [L_ + 'p', C_, H_, L_ + 'p']).map(h => [parseInt(h), fromL, null, String(h).endsWith('p')]);
    const last = hlSeq(ev, 0, seq, 1.0, .85);
    const t = last + SDH + .45;
    ev.push([t, BX.toSide(GROUND, 'iaiA')], [t + .35, BX.eye()], [t + .57, BX.iai(GROUND - 26)]);
    return ev;
  },
  // 連環低斬：地上 4 段低線（接滿整個場地），一段一段從中心往兩邊斬開（第二階段再一輪胸口高度）→ 地裂
  star({ ltr, p2 }) {
    const cs = range(200, 1240, 346), A = ltr ? cs : [...cs].reverse(), ev = [[0, BX.to(VW / 2, 180, 'rain')]];
    ev.push([0, () => A.forEach((c, i) => lowStar(c, L_, 1.0 + i * .9))]);
    if (p2) ev.push([3.2, () => [...A].reverse().forEach((c, i) => lowStar(c, C_, 1.2 + i * .9))]);
    const last = hlSeq(ev, 0, [[H_, ltr], [L_, ltr, null, true]], p2 ? 7.9 : 4.7, .85);   // 最後：頭頂一刀（平台上的人跳）→ 貼地＋台上一刀
    const tt = last + SDH + .45;
    ev.push([tt, BX.pose('slash')], [tt, BX.trainFar()]);
    return ev;
  },
  // 月輪：大圓弧，最低點貼著你腳邊的地面，刀光沿著弧掃過 → 最低點附近跳、旁邊一點跳高、再遠就在頭頂（別跳）；一道接一道換位置 → 兩波刀氣
  moon({ p2, x }) {
    const ev = [[0, BX.to(VW / 2, 200, 'teleA')]], xs = p2 ? [x, VW - x, x * .5 + VW * .25, VW / 2, x] : [x, VW - x, VW / 2];
    xs.forEach((xc, i) => ev.push([i * .9, () => lowArc(xc, 1100, i % 2 === 0, 0, 1.0, .6)]));
    const last = hlSeq(ev, 0, [[H_, true], [L_, true, null, true]], (xs.length - 1) * .9 + 2.4, .85);   // 最後：頭頂一刀 → 貼地＋台上一刀
    const tq = last + SDH + .5;
    ev.push([tq - .3, BX.pose('teleA')], [tq, BX.qiFan()], [tq + .2, BX.qiFan(0, .19)]);
    return ev;
  },
  // 追跡：每 0.8 秒在你現在站的位置畫一段橫線（寬 520，從劍鬼那一邊斬過來），高度照「貼地、頭頂、胸口、貼地、頭頂、貼地」輪流
  //   → 線會跟著你跑（跑也可以），站著就照高度跳或站；高度是從你腳下（地面或平台）算的
  chase({ bx }) {
    const ev = [[0, BX.to(bx, 260, 'rain')]], hs = [L_, H_, C_, L_, H_, L_];
    hs.forEach((h, k) => ev.push([k * .8, () => {
      const S0 = boss.scr; if (player.ground) S0.base = Math.max(0, GROUND - player.y - player.h);
      const c = clamp(pcx(), 260, VW - 260), y = GROUND - (S0.base || 0) - h, fromL = cx() < c;
      bline(fromL ? c - 260 : c + 260, y, fromL ? c + 260 : c - 260, y, 0, .25, .9, .18);
    }]));
    return ev;
  },
  // 千刃（第二階段）：黑幕 X 字 → 紅幕：50 條斜線照順序斬過整個畫面（看線在你身邊多高：跳或站）→ 地平線一刀（跳）
  cage({ fromL, seed }) {
    const f = fromL, ev = [[0, BX.to(VW / 2, 260, 'rain')], [0, CX.bg('black', .55)], [0, CX.xflash(VW / 2, 330)], [.08, CX.hide()],
      [.5, CX.bg('red', 4.9)]];
    finaleEv(ev, .5, !f);
    const ts = .5 + 4.9;                                       // 地平線那一刀：千刃開始後 5.5 秒斬
    ev.push([ts, CX.bg('black', .8)], [ts, CX.slit()], [ts + .62, CX.impact()], [ts + .8, BX.to(VW / 2, 260, 'rain')]);
    return ev;
  }
};
// ---- 血月：以 (cx,cy) 為圓心、半徑 R 的弧（a0 → a1）；先畫細弧，再一彎血月沿著弧掃過（刀鋒後面 0.6 弧度、寬 ±44 都會痛；閃避擋不掉）
const MOON = { hw: 44, tail: .6 };
function moonArc(cx, cy, R, a0, a1, tA, dd, tS, sd, o = {}) { hazards.push({ type: 'moon', cx, cy, R, a0, a1, c: 0, tA, dd, tS: Math.max(tS, tA + dd + BL.react), sd, cut: false, hw: o.hw ?? MOON.hw, tail: o.tail ?? MOON.tail }); }
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return d; };
function updateMoon(h, dt) {
  h.c += dt;
  if (!h.cut && h.c >= h.tS) { h.cut = true; SFX.slash(); tone(120, .3, 'sawtooth', .12, .4); }
  if (h.c > h.tS + h.sd + .45) { h.dead = true; return; }
  if (h.c > h.tS + h.sd + .1) { grazeEnd(h); return; }
  if (h.c < h.tS) return;
  const u = clamp((h.c - h.tS) / h.sd, 0, 1), head = h.a0 + (h.a1 - h.a0) * u, dir = Math.sign(h.a1 - h.a0), P = player;
  const pts = [[P.x, P.y], [P.x + P.w, P.y], [P.x, P.y + P.h], [P.x + P.w, P.y + P.h], [P.x + P.w / 2, P.y + P.h / 2], [P.x + P.w / 2, P.y], [P.x + P.w / 2, P.y + P.h], [P.x, P.y + P.h / 2], [P.x + P.w, P.y + P.h / 2]];
  for (const [x, y] of pts) {
    const off = Math.abs(Math.hypot(x - h.cx, y - h.cy) - h.R);
    if (off > h.hw + GRAZE) continue;
    const rel = angDiff(Math.atan2(y - h.cy, x - h.cx), head) * dir;     // 在刀鋒後面多遠（負的＝已經掃過）
    if (rel <= .05 && rel >= -h.tail) { if (off > h.hw) { h.gz = true; continue; } if (hurtLine(1, x)) h.hitP = true; break; }
  }
}
function drawMoon(h) {
  if (h.c < h.tA) return;
  const dir = Math.sign(h.a1 - h.a0), span = h.a1 - h.a0;
  if (h.c < h.tS + h.sd) {                                // 預告：細弧一點一點畫出來，越接近開斬越亮
    const k = clamp((h.c - h.tA) / h.dd, 0, 1), near = clamp(1 - (h.tS - h.c) / .6, 0, 1), pulse = .55 + .45 * Math.sin(timer * (14 + 26 * near));
    const ae = h.a0 + span * k;
    g.strokeStyle = `rgba(${RED},${.2 + .2 * near})`; g.lineWidth = 10; g.beginPath(); g.arc(h.cx, h.cy, h.R, Math.min(h.a0, ae), Math.max(h.a0, ae)); g.stroke();
    g.strokeStyle = `rgba(255,${60 + 80 * near * pulse | 0},${70 + 60 * near * pulse | 0},${.75 + .25 * pulse})`; g.lineWidth = 2.2 + 1.5 * near;
    g.beginPath(); g.arc(h.cx, h.cy, h.R, Math.min(h.a0, ae), Math.max(h.a0, ae)); g.stroke();
  }
  if (h.c >= h.tS) {                                      // 血月：刀鋒最粗、往後越來越細
    const u = clamp((h.c - h.tS) / h.sd, 0, 1), head = h.a0 + span * u, fade = h.c > h.tS + h.sd ? clamp(1 - (h.c - h.tS - h.sd) / .45, 0, 1) : 1;
    const seg = (a, b, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(h.cx, h.cy, h.R, Math.min(a, b), Math.max(a, b)); g.stroke(); };
    g.lineCap = 'butt';
    const HW = h.hw, t1 = head - dir * h.tail * .33, t2 = head - dir * h.tail * .66, t3 = head - dir * h.tail;
    if (h.c <= h.tS + h.sd + .1) {
      seg(t3, t2, HW * .8, `rgba(90,0,12,${.85 * fade})`); seg(t2, t1, HW * 1.4, `rgba(110,0,14,${.92 * fade})`); seg(t1, head, HW * 2, `rgba(130,0,16,.95)`);
      seg(t3, head, 3, `rgba(255,120,140,${fade})`);
      g.strokeStyle = 'rgba(255,90,110,.9)'; g.lineWidth = 3; g.beginPath(); g.arc(h.cx, h.cy, h.R + HW * .95, Math.min(t1, head), Math.max(t1, head)); g.stroke();
      glowDot(h.cx + Math.cos(head) * h.R, h.cy + Math.sin(head) * h.R, 60, [[0, '255,255,255', 1], [.3, RED, .85], [1, RED, 0]]);
    }
    seg(h.a0, head, 2, `rgba(255,200,210,${.8 * fade})`);   // 掃過的地方留下一條刀痕
    g.lineCap = 'round';
  }
}
function startLines(force) {
  const b = boss, pool = P2() ? ['cross', 'rays', 'fence', 'chase', 'sky', 'cage', 'lattice', 'star'] : ['cross', 'sky', 'rays', 'fence', 'lattice', 'star'];
  const opts = pool.filter(k => k !== b.lastLine), k = force || opts[Math.floor(Math.random() * opts.length)]; b.lastLine = k;
  script(k, LINE_ARGS[k](), (P2() && LINE_END_P2[k]) || LINE_END[k]);
  b.alpha = 1; setBoss('lines', 99);
}

// ---------------------------------------------------------------------
// 狂暴：血量歸 0 時不會馬上死 → 畫面變黑，25 秒的固定彈幕＋攻擊（內容每次都一樣、都用場地的固定位置，跟你在哪裡無關）
//   撐過 25 秒就贏。這段時間劍鬼無敵
// ---------------------------------------------------------------------
const RAGE_TIME = 25;
function onLethal(b, skip) {
  if (b.rage) return true;                                // 狂暴中：不會再死一次
  b.rage = { t: 0 }; b.sky = null; b.hp = 0; b.alpha = 1;
  hazards = hazards.filter(h => h.fx);
  b.lpose = 'guard'; b.lface = 0;
  script('rage', null, RAGE_TIME); setBoss('rage', 99);
  if (skip) { const ev = evOf(b.scr); b.rage.t = skip; b.scr.c = skip; while (b.scr.i < ev.length && ev[b.scr.i][0] < skip) b.scr.i++; BX.to(VW / 2, 180, 'guard')(); }   // 效能測試：直接跳到狂暴的中段
  SFX.roar(); shake = 16; flare(cx(), cy(), 260, RED, .5); for (let i = 0; i < 4; i++) ring(cx(), cy(), RED, i * .12);
  return true;
}
function rageEnd() {
  const b = boss; b.rage.over = true;
  hazards = hazards.filter(h => h.fx);
  setBoss('dead', 3); state = 'win'; slowmo = .25; endAt = performance.now(); shake = 18; SFX.win();
  for (let i = 0; i < 60; i++) shatter(b.x + rand(0, b.w), b.y + rand(0, b.h), 1);
}
// 25 秒的劇本（全部是固定位置、固定時間）
function rageScript() {
  // 跳躍版：每一條線都是橫的／很平的，看線在你腳邊的高度決定「輕點跳、跳高、站著別跳」，照節奏躲（不用左右微調）
  const ev = [], at = (t, f) => ev.push([t, f]);
  // 0～1.6 秒：咆哮，飛到正上方
  at(0, BX.to(VW / 2, 180, 'guard'));
  // 1.6～6.3：從左邊連斬五刀：貼地、頭頂、胸口、頭頂、貼地（每 0.8 秒）→ 跳、站、跳高、站、跳
  at(1.6, BX.to(140, 230, 'rain'));
  hlSeq(ev, 1.6, [[L_, true, null, true], [H_, true], [C_, true, null, true], [H_, true], [L_, true, null, true]], 1.0, .8);
  // 6.0～10.1：劍鬼落到右邊場邊，地上射出四條很平的線（0、3、6、9 度），刀光往左跑，最低的先斬
  at(6.0, BX.to(VW - 60, GROUND, 'rain'));
  lowFanEv(ev, 6.0, VW, 1.2, .8, [0, 3, 6, 9]);
  // 10.0～13.9：連環低斬：地上 4 段低線，從左到右一段一段往兩邊斬開（每 0.9 秒）
  at(10.0, BX.to(VW / 2, 180, 'rain'));
  at(10.0, () => range(200, 1240, 346).forEach((c, i) => lowStar(c, L_, .9 + i * .9)));
  // 13.6～17.5：從右邊連斬：頭頂、貼地、胸口、貼地 → 站、跳、跳高、跳 → 居合（跳）
  at(13.6, BX.to(VW / 2, 120, 'rain'));
  hlSeq(ev, 13.6, [[H_, false], [L_, false, null, true], [C_, false], [L_, false, null, true]], 1.0, .8);
  at(17.6, BX.toSide(GROUND, 'iaiA')); at(17.95, BX.eye()); at(18.17, BX.iai(GROUND - 26));
  // 18.6～25：終幕・千刃：黑幕 X 字 → 紅幕：50 條斜線照順序斬過整個畫面（看線在你身邊多高：跳或站；平台上躲不過，下到地上）
  //   → 地平線一刀（跳）→ 衝擊
  at(18.6, BX.to(VW / 2, 255, 'rain')); at(18.6, CX.bg('black', .5)); at(18.6, CX.xflash(VW / 2, 330)); at(18.65, CX.hide());
  at(19.1, CX.bg('red', 4.9));
  finaleEv(ev, 19.1, false);
  at(24.0, CX.bg('black', .9)); at(24.0, CX.slit()); at(24.62, CX.impact());
  return ev;
}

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
    const opts = ['aqi', 'adive', 'awave', 'aumb'].filter(a => a !== b.sky.last);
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
    // 地裂斬：六道小刀氣排成一列（高約 64、全長約 180，一次跳過），而且至少從你 240 遠的地方出發 → 一定來得及反應
    //   刀氣一定從劍鬼的腳邊出發（以前離你太近時會在半空中的別的地方「憑空」冒出來 → 改成劍鬼先瞬移到那裡再斬）
    const dir = pcx() >= cx() ? 1 : -1; let x0 = cx();
    if (Math.abs(pcx() - x0) < 240) x0 = clamp(pcx() - dir * 240, 20, VW - 20);
    groundWave(x0, pcx() >= x0 ? 1 : -1);
    skyRecover();
  }
  else if (a === 'aumb') {
    // 血輪：一道大圓弧、最低點貼著你腳邊的地面，刀光從劍鬼那一邊沿著弧掃過來 → 在最低點附近跳、旁邊一點跳高、再遠就在頭頂（別跳）
    lowArc(clamp(pcx(), 160, VW - 160), 1100, cx() < pcx(), 0, .75, .6);
    b.lpose = null; setBoss('sky_rec', 1.5); SFX.slash();
  }
  else if (a === 'iai') iaiStrike(GROUND - 26);
}
function skyRecover() { setBoss('sky_rec', .26); }
function endSky() {
  const b = boss; b.sky = null; b.alpha = 1;
  flare(cx(), cy(), 160, WHITE, .3);
  setBoss('spent', 1.4);                                  // 力竭：跪地 2.4 秒，可以盡情打
  b.skyDone = true;                                      // 天斬結束：之後每一招都跟 2 隻影分身
}

// ---------------------------------------------------------------------
// 影分身：本體出招時一起出現，出完那一招就消失（打不到、也沒有血量）
// ---------------------------------------------------------------------
function shadeCount() { const b = boss; return b.st === 'dead' || b.rage ? 0 : b.sky ? SHADE.sky : b.skyDone ? SHADE.after : SHADE.p1; }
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
    if (overlap(player, { x: h.x - 22, y: h.y - 135, w: 44, h: 130 })) hurt(1, h.x);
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
const immune = b => !!b.sky || !!b.rage;
const status = b => b.rage ? (b.rage.over ? '' : `狂暴・撐過 ${Math.max(0, RAGE_TIME - b.rage.t).toFixed(1)}s`) : b.sky ? `無敵・天斬 ${Math.max(0, b.sky.t).toFixed(1)}s` : b.st === 'spent' ? '力竭！' : '';

// ---------------------------------------------------------------------
// 攻擊物
// ---------------------------------------------------------------------
// 劍氣的形狀（極難版）：尖的「＞」形刀氣——前端一個尖、上下兩個尖角，邊緣微微往外鼓；比以前的圓弧月牙大、壓迫感強
//   QR＝大小（中心到上下尖角的距離）；在飛行方向的前面（+x）
const QR = 64;
function qiScale(h) { return (.45 + .55 * EASE.out(Math.min(1, h.age / .14))) * (h.small ? .75 : h.big ? 1.4 : h.mini ? .5 : 1); }   // 剛射出時從小變大；分身的比較小；地裂斬的六連刀氣最小
// 刀氣外緣（自己的座標：往 +x 飛）：上尖角 → 前尖 → 下尖角，中間各取一點（邊緣往外鼓一點）
const QI_SHAPE = [[-.42, -1], [-.05, -.62], [.22, -.3], [.5, 0], [.22, .3], [-.05, .62], [-.42, 1]];
function qiPoints(h) {
  const R = QR * qiScale(h), c = Math.cos(h.ang), sn = Math.sin(h.ang);
  return QI_SHAPE.map(([u, v]) => [h.x + (u * c - v * sn) * R, h.y + (u * sn + v * c) * R]);
}
function qiHits(h, box) {                                 // 只要刀氣外緣上有一點在方框裡（方框四周縮 4 像素，判定寬鬆一點）
  const b2 = { x: box.x + 4, y: box.y + 4, w: box.w - 8, h: box.h - 8 };
  return qiPoints(h).some(([x, y]) => x > b2.x && x < b2.x + b2.w && y > b2.y && y < b2.y + b2.h);
}
// 畫一個尖的刀氣（目前座標已經移到刀氣中心、轉到飛行方向；R＝大小、k＝厚度 0～1）
function qiPath(R, k) {
  const back = -.42 + .3 * (1 - k);                       // 內緣往前縮＝比較薄
  g.beginPath();
  g.moveTo(-.42 * R, -R);
  g.quadraticCurveTo(.18 * R, -.55 * R, .5 * R, 0);       // 上緣（往外鼓）
  g.quadraticCurveTo(.18 * R, .55 * R, -.42 * R, R);      // 下緣
  g.quadraticCurveTo(back * R + .2 * R, .35 * R, (back + .38) * R, 0);   // 內緣（凹進去）
  g.quadraticCurveTo(back * R + .2 * R, -.35 * R, -.42 * R, -R);
  g.closePath();
}
function hzBox(h) {
  if (h.type === 'qi') { const ps = qiPoints(h), xs = ps.map(q => q[0]), ys = ps.map(q => q[1]); return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs) + 1, h: Math.max(...ys) - Math.min(...ys) + 1 }; }
  if (h.type === 'iai') return h.act > 0 ? { x: 0, y: h.y - 22, w: VW, h: 44 } : null;
  if (h.type === 'rain') return h.warn <= 0 && !h.stuck ? { x: h.x - 8, y: h.y - 70, w: 16, h: 70 } : null;
  if (h.type === 'orb') return h.wait > 0 ? null : { x: h.x - h.r, y: h.y - h.r, w: h.r * 2, h: h.r * 2 };
  return null;
}
function updateHazards(dt) {
  for (const h of hazards) {
    if (h.fx) { h.life -= dt; if (h.type === 'puff') h.y += h.vy * dt; if (h.life <= 0) h.dead = true; continue; }
    if (h.type === 'shade') { updateShade(h, dt); continue; }
    if (h.type === 'bline') { updateBline(h, dt); continue; }
    if (h.type === 'moon') { updateMoon(h, dt); continue; }
    if (h.type === 'orb') {                                 // 血珠：直線飛，碰到就痛
      if (h.wait > 0) { h.wait -= dt; continue; }
      h.age += dt; h.x += h.vx * dt; h.y += h.vy * dt;
      if (h.y > GROUND + 30 || h.x < -60 || h.x > VW + 60 || h.y < -200) h.dead = true;
      const P = player, r = h.r * .8;
      if (h.x > P.x - r && h.x < P.x + P.w + r && h.y > P.y - r && h.y < P.y + P.h + r) { hurt(1, h.x); h.dead = true; }
      continue;
    }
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
    if (box && (h.type === 'qi' ? qiHits(h, player) : overlap(player, box))) { hurt(h.type === 'iai' ? 2 : 1, h.x ?? cx()); if (h.type === 'qi') h.dead = true; }   // 居合 2 點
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
  drawLiteBatch();
  for (const h of hazards) {
    const k = h.life !== undefined && h.max ? clamp(h.life / h.max, 0, 1) : 1;
    if (h.type === 'bline') continue;   // 血線另外一次畫完（drawLiteBatch）
    if (h.type === 'moon') { drawMoon(h); continue; }
    if (h.type === 'xflash') {                          // X 字閃光：兩道細長的刀光交叉、很快變長，中間一團白光
      const u = 1 - k, grow = EASE.out(Math.min(1, u / .25)), L = 760 * grow, w = 26 * (1 - u) + 4;
      g.globalCompositeOperation = 'lighter';
      for (const a of [-.62, .62]) {
        const c = Math.cos(a - PI / 2), sn = Math.sin(a - PI / 2);
        for (const [ww, col] of [[w * 2.4, `rgba(${RED},${.35 * k})`], [w, `rgba(255,90,110,${.85 * k})`], [w * .35, `rgba(255,255,255,${k})`]]) {
          g.fillStyle = col; g.beginPath();
          g.moveTo(h.x - c * L, h.y - sn * L); g.lineTo(h.x - sn * ww, h.y + c * ww); g.lineTo(h.x + c * L, h.y + sn * L); g.lineTo(h.x + sn * ww, h.y - c * ww); g.closePath(); g.fill();
        }
      }
      glowDot(h.x, h.y, 220 * (.6 + .4 * grow), [[0, '255,255,255', 1], [.25, RED, .7], [1, RED, 0]], k);
      g.globalCompositeOperation = 'source-over';
      continue;
    }
    if (h.type === 'orb') { if (h.wait > 0) continue; glowDot(h.x, h.y, h.r * 1.7, [[0, '255,255,255', 1], [.4, RED, .95], [1, RED, 0]]); continue; }
    if (h.type === 'qi') {                              // 刀氣：尖的「＞」形，後面拖著殘影和速度線
      const R = QR * qiScale(h), fl = .85 + .15 * Math.sin(timer * 50 + h.x);
      g.save(); g.translate(h.x, h.y); g.rotate(h.ang);
      for (let j = 3; j >= 1; j--) { g.save(); g.translate(-j * R * .32, 0); g.fillStyle = `rgba(${RED},${.18 / j * fl})`; qiPath(R, .55); g.fill(); g.restore(); }
      g.strokeStyle = `rgba(255,255,255,${.35 * fl})`; g.lineWidth = 1.5;
      for (let i = -2; i <= 2; i++) { const yy = i * R * .3, len = R * (1.1 - Math.abs(i) * .15); g.beginPath(); g.moveTo(-R * .2 - len, yy); g.lineTo(-R * .2 - len * .3, yy); g.stroke(); }
      g.save(); g.scale(1.12, 1.12); g.fillStyle = `rgba(${RED},${.35 * fl})`; qiPath(R, .7); g.fill(); g.restore();
      g.fillStyle = `rgb(${RED})`; qiPath(R, .62); g.fill();
      g.fillStyle = `rgba(255,255,255,${fl})`; g.save(); g.translate(R * .05, 0); g.scale(.78, .7); qiPath(R, .35); g.fill(); g.restore();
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


// ---------------------------------------------------------------------
// 場景：半血以後整個畫面變成血紅色（跟主畫面那張卡片一樣的火）；狂暴時變黑
//   red：0→1 慢慢變紅；dark：0→1 慢慢變黑（都只在劍鬼這一關）
// ---------------------------------------------------------------------
const SCN = { red: 0, dark: 0, last: 0, F: [], E: [] };
function scnStep() {
  const b = boss, dt = clamp(timer - SCN.last, 0, .1); SCN.last = timer;
  if (!b) return dt;
  SCN.red = clamp(SCN.red + (b.phase === 2 ? dt / 1.5 : -dt * 4), 0, 1);
  SCN.dark = clamp(SCN.dark + (b.rage && !b.rage.over ? dt / 1.6 : -dt / 2.5), 0, 1);
  return dt;
}
const FIRE_STOPS = [[0, '255,140,70', .4], [.45, '230,30,30', .24], [1, '120,0,10', 0]];
// ---------------------------------------------------------------------
// 假 3D（參考影片）：只是畫面，不影響判定
//   ・玻璃碎片：每片是 3D 空間裡會翻轉的三角形，有遠近（z：1＝角色那一層，>1 比較遠、<1 靠近鏡頭）
//     → 用透視投影畫：離鏡頭越近越大、越往畫面外跑；遠的小而亮、近的大而暗（像影片裡擋在鏡頭前的黑色碎片）
//     爆開的時候碎片從遠處朝鏡頭飛過來
//   ・遠近的裝飾線：遠的是暗紅細線（在背景裡一閃一閃），近的是很寬、很淡的白光掃過鏡頭前
//   ・巨大的劍鬼剪影站在背景裡往下看
//   ・鏡頭：每斬一刀鏡頭就往那邊晃一下（傾斜＋拉近），越後面越近
// ---------------------------------------------------------------------
const F3 = { sh: [], dl: [], nl: [], acc: 0, acc2: 0 };
const VP = () => [VW / 2, VH * .45];                      // 消失點
function shard3(x, y, z, vx, vy, vz, size) {
  const pts = []; for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + rand(-.5, .5), r = size * rand(.55, 1.2); pts.push([Math.cos(a) * r * (i ? 1 : 1.8), Math.sin(a) * r, rand(-.3, .3) * size]); }
  F3.sh.push({ x, y, z, vx, vy, vz, pts, ax: rand(0, TAU), ay: rand(0, TAU), wx: rand(-4, 4), wy: rand(-4, 4), wz: rand(-3, 3), az: rand(0, TAU) });
}
function burst3(x, y, n, spd) {                           // 碎片從 (x,y) 遠處朝鏡頭爆開
  for (let i = 0; i < n; i++) { const a = rand(0, TAU), v = rand(.3, 1) * spd; shard3(x, y, rand(1.6, 3.2), Math.cos(a) * v, Math.sin(a) * v * .7, -rand(1.5, 3.5), rand(10, 26)); }
}
function step3(dt, on) {
  // 背景裡慢慢飄的碎片、遠近裝飾線（只在紅幕時補）
  if (on) {
    F3.acc += dt * 14; while (F3.acc >= 1 && F3.sh.length < 28) { F3.acc--; shard3(rand(-200, VW + 200), rand(-100, VH), rand(.45, 3.2), rand(-30, 30), rand(-20, 20), rand(-.25, .05), rand(10, 30)); }
    F3.acc2 += dt * 8; while (F3.acc2 >= 1) { F3.acc2--; const a = rand(0, PI), px = rand(0, VW), py = rand(0, VH); F3.dl.push({ L: lineThrough(px, py, a), t: 0, max: rand(.3, .7), w: rand(1, 3) }); }
    if (Math.random() < dt * 3) F3.nl.push({ a: rand(-.5, .5) + (Math.random() < .5 ? 0 : PI / 2), off: rand(-300, 300), t: 0, max: rand(.25, .45), w: rand(50, 130), v: rand(-900, 900) });
  }
  for (const q of F3.sh) { q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.ax += q.wx * dt; q.ay += q.wy * dt; q.az += q.wz * dt; }
  F3.sh = F3.sh.filter(q => q.z > .14 && q.z < 4 && q.x > -900 && q.x < VW + 900 && q.y > -700 && q.y < VH + 700);
  for (const d of F3.dl) d.t += dt; F3.dl = F3.dl.filter(d => d.t < d.max);
  for (const d of F3.nl) { d.t += dt; d.off += d.v * dt; } F3.nl = F3.nl.filter(d => d.t < d.max);
}
// 畫碎片：near＝true 只畫靠近鏡頭的（z<1，畫在最上層），false 只畫遠的
function draw3(near) {
  const [vx, vy] = VP();
  for (const q of F3.sh) {
    if ((q.z < 1) !== near) continue;
    const k = 1 / q.z, sx = vx + (q.x - vx) * k, sy = vy + (q.y - vy) * k;
    const ca = Math.cos(q.ax), sa = Math.sin(q.ax), cb = Math.cos(q.ay), sb = Math.sin(q.ay), cc = Math.cos(q.az), sc = Math.sin(q.az);
    const P = q.pts.map(([x, y, z]) => { let y1 = y * ca - z * sa, z1 = y * sa + z * ca; let x2 = x * cb + z1 * sb, z2 = -x * sb + z1 * cb; return [x2 * cc - y1 * sc, x2 * sc + y1 * cc, z2]; });
    const ux = P[1][0] - P[0][0], uy = P[1][1] - P[0][1], wx = P[2][0] - P[0][0], wy = P[2][1] - P[0][1];
    const nz = Math.abs(ux * wy - uy * wx) / (Math.hypot(ux, uy) * Math.hypot(wx, wy) + 1e-6);   // 面向鏡頭的程度 → 亮度（翻過去會一閃一閃）
    if (near) { g.fillStyle = `rgba(${20 + 50 * nz | 0},0,${4 + 6 * nz | 0},${.75 + .2 * nz})`; g.strokeStyle = `rgba(255,60,80,${.4 + .5 * nz})`; }
    else { const f = Math.min(1, (3.4 - q.z) / 1.6); g.fillStyle = `rgba(255,${60 + 150 * nz | 0},${80 + 140 * nz | 0},${(.25 + .55 * nz) * f})`; g.strokeStyle = `rgba(255,220,230,${.5 * nz * f})`; }
    g.beginPath(); g.moveTo(sx + P[0][0] * k, sy + P[0][1] * k); g.lineTo(sx + P[1][0] * k, sy + P[1][1] * k); g.lineTo(sx + P[2][0] * k, sy + P[2][1] * k); g.closePath(); g.fill();
    if (near) { g.lineWidth = 1.2; g.stroke(); }
  }
}
// 背景裡的遠處細線（暗紅，跟會痛的線顏色完全不同）
function drawFarLines() {
  g.lineCap = 'butt';
  for (const d of F3.dl) { const a = Math.sin(d.t / d.max * PI); g.strokeStyle = `rgba(55,0,8,${.7 * a})`; g.lineWidth = d.w; g.beginPath(); g.moveTo(d.L[0], d.L[1]); g.lineTo(d.L[2], d.L[3]); g.stroke(); }
  g.lineCap = 'round';
}
// 鏡頭前很寬很淡的光（像有東西從鏡頭前掃過）
function drawNearLines() {
  const [vx, vy] = VP();
  for (const d of F3.nl) {
    const a = Math.sin(d.t / d.max * PI), c = Math.cos(d.a), sn = Math.sin(d.a), ox = vx - sn * d.off, oy = vy + c * d.off;
    g.strokeStyle = `rgba(255,200,210,${.08 * a})`; g.lineWidth = d.w; g.beginPath(); g.moveTo(ox - c * 2000, oy - sn * 2000); g.lineTo(ox + c * 2000, oy + sn * 2000); g.stroke();
    g.strokeStyle = `rgba(255,255,255,${.12 * a})`; g.lineWidth = d.w * .12; g.stroke();
  }
}
// 背景裡巨大的劍鬼剪影（往下看你）
let GIANT = null;                                         // 剪影只畫一次存起來（以前每幀放大 3.6 倍重畫整個人）
function drawGiant(a) {
  if (!GIANT) {
    GIANT = document.createElement('canvas'); GIANT.width = 130; GIANT.height = 230;
    const c = GIANT.getContext('2d'), g0 = g; g = c;
    try { c.translate(65, 222); c.scale(.85, .85); drawFigure(0, 0, -1, BP.rain, '#1c0006', '#2e000c', 4.6, 1, false); } finally { g = g0; }
  }
  g.globalAlpha = .5 * a; g.drawImage(GIANT, VW / 2 - 65 * 4, GROUND + 160 - 222 * 4, 520, 920); g.globalAlpha = 1;
}
// 鏡頭（game.js 會在畫世界之前套用）：每斬一刀往那邊傾斜一下＋拉近，紅幕越久越近
function camera() {
  const b = boss; if (!b) return null;
  const C = b.cine, on = C && timer < C.until + .3;
  if (!on && !(b.kick && timer - b.kick < .4)) return null;
  const k = b.kick ? Math.exp(-(timer - b.kick) * 7) : 0, push = b.fin0 ? clamp((timer - b.fin0) / 4, 0, 1) : 0;
  return { x: clamp(pcx(), 300, VW - 300), y: GROUND - 160, rot: k > .04 ? (b.kickDir || 1) * .028 * k : 0, zoom: 1 + .035 * k + .07 * push };   // 晃完就不轉（斜的畫面比較耗）
}

function drawBack() {
  const dt = scnStep(), R = SCN.red, D = SCN.dark;
  if (R <= 0 && D <= 0) return;
  const X0 = -400, W = VW + 800;
  if (R > 0 && D < .98) {                                // 全黑的時候紅色那層看不到，不用畫
    // 1) 整片蓋一層暗血紅（把原本的藍色冰原壓成紅色）
    g.fillStyle = `rgba(70,0,8,${.62 * R})`; g.fillRect(X0, -400, W, VH + 800);
    // 2) 地面附近一閃一閃的紅光
    const fl = .75 + .25 * Math.sin(timer * 11) * Math.sin(timer * 27);
    const sp = SPRA.get('bdRedFloor', 4, 128, (c, w, h) => { const gr = c.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, 'rgba(200,12,24,1)'); gr.addColorStop(1, 'rgba(120,0,10,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
    if (sp) { g.globalAlpha = .45 * fl * R; g.drawImage(SPRA.atlas, sp.x, sp.y, sp.w, sp.h, X0, GROUND - 420, W, 420); g.globalAlpha = 1; }
    // 3) 火舌從地面冒上來、往上飄、越來越小越暗；加上一點火星
    if (dt > 0) {
      SCN.acc = (SCN.acc || 0) + 45 * dt; for (; SCN.acc >= 1; SCN.acc--) SCN.F.push({ x: rand(-40, VW + 40), y: GROUND + 10, r: rand(32, 68), vy: rand(60, 140), vx: rand(-15, 15), life: 1, ph: rand(0, 7) });
      if (Math.random() < 20 * dt) SCN.E.push({ x: rand(0, VW), y: GROUND, vy: rand(50, 120), vx: rand(-30, 30), life: 1 });
    }
    g.globalCompositeOperation = 'lighter';
    for (const f of SCN.F) {
      f.life -= dt * (.45 + f.vy / 400); f.y -= f.vy * dt; f.x += (f.vx + Math.sin(timer * 6 + f.ph) * 20) * dt;
      const k = Math.max(0, f.life); glowDot(f.x, f.y, f.r * (.4 + .6 * k), FIRE_STOPS, k * R * (1 - D));
    }
    g.fillStyle = `rgba(255,170,90,${.9 * R * (1 - D)})`;
    for (const e of SCN.E) { e.life -= dt * .5; e.y -= e.vy * dt; e.x += e.vx * dt; if (e.life > 0) g.fillRect(e.x, e.y, 2.5, 2.5); }
    g.globalCompositeOperation = 'source-over';
    SCN.F = SCN.F.filter(f => f.life > 0); SCN.E = SCN.E.filter(e => e.life > 0 && e.y > -10);
  }
  const C = boss && boss.cine;                            // 千刃的演出背景：黑幕／紅幕（蓋住整個背景，線、角色、劍鬼都畫在上面）
  if (C && timer < C.until) {
    const a = Math.min(1, (C.until - timer) / .08);
    step3(dt, C.k === 'red');
    if (C.k === 'black') { g.fillStyle = `rgba(3,0,2,${a})`; g.fillRect(X0, -400, W, VH + 800); g.fillStyle = `rgba(200,10,30,${.7 * a})`; g.fillRect(X0, GROUND, W, 2); }
    else {
      g.fillStyle = `rgba(150,4,18,${a})`; g.fillRect(X0, -400, W, VH + 800);
      const sp = SPRA.get('bdCageShade', 4, 128, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(30,0,4,.75)'); gr.addColorStop(.5, 'rgba(30,0,4,0)'); gr.addColorStop(1, 'rgba(30,0,4,.6)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
      if (sp) { g.globalAlpha = a; g.drawImage(SPRA.atlas, sp.x, sp.y, sp.w, sp.h, X0, -40, W, VH + 80); g.globalAlpha = 1; }
      drawGiant(a); drawFarLines();
    }
    draw3(false);
    return;
  }
  if (F3.sh.length) { step3(dt, false); draw3(false); }   // 紅幕結束後，還在飛的碎片
  if (D > 0) {                                            // 狂暴：整個畫面變黑，只剩地平線一條暗紅
    g.fillStyle = `rgba(4,0,2,${.94 * D})`; g.fillRect(X0, -400, W, VH + 800);
    g.fillStyle = `rgba(150,0,16,${.5 * D})`; g.fillRect(X0, GROUND, W, 2);
  }
}
// 蓋在最上面：千刃最後的黑白反轉衝擊畫面（0.12 秒）＋之後的白光
function drawFront() {
  const b = boss; if (!b) return;
  const C = b.cine, red = C && timer < C.until && C.k === 'red';
  if (F3.sh.length) draw3(true);
  if (red) {
    drawNearLines();
    // 暗角：畫面四周壓黑，跟著心跳一縮一放
    //   只畫四邊的漸層帶（中間不畫）→ 少畫一大片
    const beat = Math.pow(Math.max(0, Math.sin(timer * 7.5)), 8), sp = SPRA.get('bdVigE', 4, 64, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(10,0,2,1)'); gr.addColorStop(1, 'rgba(10,0,2,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
    if (sp) {
      g.globalAlpha = .6 + .3 * beat; const A = SPRA.atlas, T = 200 + 40 * beat;
      g.drawImage(A, sp.x, sp.y, sp.w, sp.h, -300, -300, VW + 600, 300 + T);                    // 上
      g.save(); g.translate(-300, 0); g.rotate(-PI / 2); g.drawImage(A, sp.x, sp.y, sp.w, sp.h, -VH - 300, 0, VH + 600, 300 + T * .8); g.restore();   // 左
      g.save(); g.translate(VW + 300, 0); g.rotate(PI / 2); g.drawImage(A, sp.x, sp.y, sp.w, sp.h, -300, 0, VH + 600, 300 + T * .8); g.restore();       // 右
      g.globalAlpha = 1;
    }
  }
  const it = b.impact ? timer - (b.impact - .2) : 9;     // 衝擊：反轉 → 正常 → 再反轉（閃兩下）
  if (it >= 0 && it < .2 && (it < .07 || it > .11)) {
    // 先畫白色的放射尖刺＋一條白色地平線，再整個畫面變灰＋反轉 → 白底上黑色的爆裂（漫畫的衝擊畫面）
    const ox = VW / 2, oy = GROUND - 26;
    g.fillStyle = '#fff';
    for (let i = 0; i < 34; i++) {
      const a = i / 34 * TAU + .35 * Math.sin(i * 12.9898), L = 260 + 520 * (.5 + .5 * Math.sin(i * 78.233)), w = 10 + 26 * (.5 + .5 * Math.sin(i * 3.7));
      const c = Math.cos(a), sn = Math.sin(a);
      g.beginPath(); g.moveTo(ox - sn * w, oy + c * w); g.lineTo(ox + c * L, oy + sn * L); g.lineTo(ox + sn * w, oy - c * w); g.fill();
    }
    g.fillRect(-400, oy - 7, VW + 800, 14); g.beginPath(); g.ellipse(ox, oy, 230, 70, 0, 0, TAU); g.fill();
    screenGray(1); screenInvert(VW / 2, VH / 2, 2400, 0, 1);
  }
  else if (b.wflash && timer < b.wflash && it >= .2) { g.fillStyle = `rgba(255,235,240,${.8 * Math.min(1, (b.wflash - timer) / .38)})`; g.fillRect(-400, -400, VW + 800, VH + 800); }
}
// 平台：半血以後變成燒紅的岩板，狂暴時變黑（只剩紅邊）
function drawPlatRed(pl) {
  const R = SCN.red, D = SCN.dark;
  const gr = g.createLinearGradient(0, pl.y, 0, pl.y + 18);
  gr.addColorStop(0, D > .5 ? '#2a0508' : '#ff6a4a'); gr.addColorStop(1, D > .5 ? '#0a0002' : '#5a0410');
  g.fillStyle = gr; g.beginPath(); g.roundRect ? g.roundRect(pl.x, pl.y, pl.w, 16, 6) : g.rect(pl.x, pl.y, pl.w, 16); g.fill();
  g.fillStyle = D > .5 ? 'rgba(220,20,40,.9)' : 'rgba(255,220,170,.95)'; g.fillRect(pl.x + 6, pl.y, pl.w - 12, 2);
  if (D <= .5) {                                          // 底下滴著的熔岩
    g.fillStyle = `rgba(255,${70 + 40 * Math.sin(timer * 6) | 0},40,.85)`;
    for (let x = pl.x + 14; x < pl.x + pl.w - 10; x += 26) { const h = 8 + (x * 7 % 13) + 3 * Math.sin(timer * 3 + x); g.beginPath(); g.moveTo(x - 5, pl.y + 15); g.lineTo(x + 5, pl.y + 15); g.lineTo(x, pl.y + 15 + h); g.fill(); }
  }
}
BOSSES['blade-demon'] = {
  name: '劍鬼・朧月', name2: '劍鬼・朧月・覺醒',
  create, update, updateHazards, draw, drawHazards, hzBox, onDamage, onLethal, slashHazards, parry, immune, status, qiHits, drawBack, drawFront, camera,
  // 半血以後：地面延伸變紅、不下雪、平台變紅；狂暴：全黑
  _test: { startLines, onLethal, startAttack, skyAttack },
  // 效能測試：開始 1 秒後直接進第二階段（紅色背景＋血線），量測的後半段直接跳進狂暴最後的血珠彈幕＋千刃
  benchHook(el, warm) {
    const b = boss; if (el < 1000 || b.rage) return;
    if (b.phase === 1) { b.phase = 2; b.hp = b.maxHp / 2; b.sky = null; b.alpha = 1; }
    if (el >= warm + 5000 && b.st !== 'dead') { hazards = hazards.filter(h => h.fx); onLethal(b, 17.5); }
  },   // 測試用：指定血線劇本
  get band() { return SCN.dark > .5 ? ['#120004', '#000000'] : SCN.red > .5 ? ['#7a0a14', '#2a0006'] : null; },
  get noSnow() { return SCN.red > .5 || SCN.dark > .5; },
  get drawPlat() { return SCN.red > .02 || SCN.dark > .02 ? drawPlatRed : undefined; },
  hint: b => b.rage ? '提示：狂暴 25 秒，內容每次都一樣 —— 紅線先畫出來、刀光再沿線斬過去（閃避擋不掉）；看線在你腳邊多高：貼地輕點跳、胸口跳高、頭頂站著別跳（平台上的人頭頂那條要跳）；最後畫面變紅時滿畫面的斜線會一條一條斬過來 —— 下到地上別亂跑，看線在你身邊多高：貼地跳、腰以下跳高、頭頂站著；地平線那一刀跳過' : b.phase === 2 ? '提示：血線閃避擋不掉，但不用左右躲 —— 站著看線的高度：貼地輕點跳、胸口跳高、頭頂站著別跳；兩邊平台上被頭頂那條斬到要跳、中間平台上有更高的線也要跳；天斬時本體無敵；影分身跟著本體出招' : '提示：看動作判斷招式 —— 紅線先畫後斬（閃避擋不掉，看線多高：貼地輕點跳、胸口跳高、頭頂站著別跳）、刀舉過頭是劍氣、壓低拉刀是連突、蹲低不動是居合（會連斬）、刀立在面前是見切（別出手，等太久它會反過來斬你）'
};
})();
