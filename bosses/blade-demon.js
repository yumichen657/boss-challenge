// =====================================================================
// Boss：劍鬼・朧月（blade-demon）
// 拿刀的劍士（血量 100）。很「多動」：招式一招接一招，而且頭上不會告訴你招式名稱，
// 也沒有紅線、紅圈這些輔助線 —— 要看它的「前搖動作」判斷接下來是哪一招
//
// 招式和前搖（出招前的準備動作）／後搖（出完招的破綻）：
//   波刃（2026-12-12 取代瞬影・五連劍氣）  前搖：刀舉過頭、紅霧往身上捲 → 站在原地 4 秒連續往兩邊射月牙，月牙沿波浪形軌跡飛，整串像一條會移動的波浪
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
const WINDUP = { tele: .44, dash: .46, iai: .6, guard: .2, rain: .46, aqi: .28, adive: .28, awave: .36, aumb: .36, web: .38, ring: .44, omni: .4, domain: .38 };   // 加強：前搖縮短 20%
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
function grazeEnd(h) { if (h.gz && !h.hitP && !h.gzDone) { h.gzDone = true; grazeHit(); } }   // 擦彈（js/player.js）
const sp = () => P2() ? .8 : 1;
// 預判：瞄準主角「過一下子之後」會在的位置（依照主角現在的速度）
function lead(t) { return [clamp(pcx() + player.vx * t, 30, VW - 30), clamp(pcy() + (player.ground ? 0 : player.vy * t * .5), 60, GROUND - 20)]; }
const cx = () => boss.x + boss.w / 2, cy = () => boss.y + boss.h * .45;
const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2;
function faceP() { boss.face = pcx() > cx() ? 1 : -1; }
function moveTo(x, footY) { boss.x = clamp(x - boss.w / 2, 10, VW - 10 - boss.w); boss.y = Math.min(footY, GROUND) - boss.h; }
function pickAttack() {
  // 近身招式（瞬影、連突、居合、見切）和血影的三招（狂刃血網、輪斬、無外居合）穿插
  const list = (P2() ? ['tele', 'dash', 'iai', 'guard', 'web', 'ring', 'omni', 'dash', 'tele', 'domain', 'ring', 'domain'] : ['tele', 'dash', 'iai', 'guard', 'web', 'ring', 'dash', 'omni']).filter(a => a !== boss.last);
  const F = window.__forceAtk;                            // 測試用：自動遊玩可以指定前幾招（進度存在 boss 裡，讀檔也對得上）
  if (F && (boss.fI || 0) < F.length) { boss.fI = (boss.fI || 0) + 1; return boss.last = F[boss.fI - 1]; }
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
      faceP(); target = { tele: BP.teleA, dash: BP.dashA, iai: BP.iaiA, guard: BP.guard, rain: BP.rain, web: BP.rain, ring: BP.teleA, omni: BP.iaiA, domain: BP.rain }[b.next];
      windupFX(['web', 'ring', 'omni', 'domain'].includes(b.next) ? 'rain' : b.next, k);
      if (b.t <= 0) startAttack(b.next);
      break;
    }

    // ---- 波刃：原地連射，月牙沿波浪飛 ----
    case 'wave_go': {                                     // 劍鬼往前射；背後站一個背對背的影分身往另一邊射（使用者 2026-12-12：「每一招都要從敵人的身體或分身出來，不要從後面」）
      const v = b.wv;
      v.t += dt; v.ph += v.w * dt;
      if (v.flip && v.t >= WAVE.dur / 2 && !v.flipped) { v.flipped = true; v.w = -v.w; tone(900, .2, 'triangle', .05, -.4); }   // 第二階段：一半的時候波浪改往另一邊移動
      target = v.n % 2 ? BP.slash : BP.teleA;              // 來回揮刀（面向不變：開招時面向你）
      if ((b.wvT = (b.wvT || 0) - dt) <= 0) {
        b.wvT = WAVE.every; v.n++;
        for (const dir of [b.face, -b.face]) {             // 本體往前、分身往後：月牙都從刀前面出來
          const x0 = waveOrigin(dir), y0 = GROUND - WAVE.hb;
          hazards.push({ type: 'qi', small: true, wave: { x0, ph: v.ph }, x: x0, y: y0, vx: dir * WAVE.v, vy: 0, ang: dir > 0 ? 0 : PI, life: 4, age: .06 });
        }
        if (v.n % 4 === 0) { SFX.slash(); flare(waveOrigin(b.face), GROUND - WAVE.hb, 60, RED, .12); flare(waveOrigin(-b.face), GROUND - WAVE.hb, 60, RED, .12); }
      }
      if (b.t <= 0) { b.wv = null; recover('tele'); }
      break;
    }
    // ---- 瞬影・五連劍氣（2026-12-12 起不用了，換成波刃）----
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
    case 'guard': target = BP.guard; faceP(); if (Math.random() < dt * 8) glint(cx() + b.face * 10, b.y + rand(10, 60), WHITE, 0, -40, .3); if (b.t <= 0) startLines('xq'); break;   // 沒被打：接「見切・返」（以你為中心張開一張血網）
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
        if (hitBox(player, hb)) hurt(2, cx());   // 被見切反擊：2 點
        SFX.slash();
      }
      if (b.t <= 0) recover('counter');
      break;

    // ---- 血線斬：照劇本畫線、斬線、配其他招（劇本見下面 LINE_EV） ----
    case 'lines':
      target = b.lpose ? BP[b.lpose] : BP.rain; if (b.lface) b.face = b.lface;
      runScript(dt);
      if (b.scr.done && !hazards.some(h => h.type === 'bline' || h.type === 'orb' || h.type === 'moon' || h.type === 'blast')) { b.lpose = null; b.lface = 0; recover('lines'); }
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
  if (a === 'tele') {                                     // 波刃：站在原地 4 秒（使用者 2026-12-12：「圓弧形擴散的月牙換成劍鬼在原地四秒連續射出月牙，軌跡呈現波形」）
    const p2 = P2(), w = (p2 ? WAVE.vp[1] : WAVE.vp[0]) * WAVE.k;
    b.wv = { ph: rand(0, TAU), w: pcx() > VW / 2 ? -w : w, flip: p2, t: 0, n: 0 };   // 波浪往離你比較遠的那面牆移動（不會把你逼到牆角）
    faceP(); setBoss('wave_go', WAVE.dur); burst(cx() - b.face * WAVE.back, cy(), 12); SFX.blink();   // 背後冒出背對背的影分身
  }
  else if (a === 'dash') { b.left = P2() ? 7 : 6; nextDash(true); b.shadeAfter = 0; }   // 影子在連突最後一段衝完才出現（不然你閃本體的同時影子也衝過來，躲不掉）
  else if (a === 'iai') { iaiStrike(b.y + b.h > GROUND - 5 ? GROUND - 26 : cy()); spawnShades('dive', .25); }   // 在它身體的高度橫斬；影子在居合之後從頭上俯衝
  else if (a === 'guard') setBoss('guard', 1.0 * sp());
  else if (a === 'rain') { const g1 = swordWall(pcx(), 1.0), g2 = swordWall(g1, 2.4); if (P2()) swordWall(g2, 3.8); setBoss('rain', P2() ? 4.3 : 2.9); }
  else if (a === 'web' || a === 'ring' || a === 'omni' || a === 'domain') startLines(a);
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
      const k = clamp((h.c - h.tA) / h.dd, 0, 1), drawn = k * h.len, nr = h.tS - h.c < .3, Q = h.lite ? (nr ? P.lnear : P.lfar) : (nr ? P.near : P.far);
      Q.moveTo(h.x0, h.y0); Q.lineTo(h.x0 + dx * drawn, h.y0 + dy * drawn);
      if (k < 1) tips.push([h.x0 + dx * drawn, h.y0 + dy * drawn]);
    }
    if (h.c >= h.tS && h.c < h.tS + h.sd + .06) {
      // 刀痕只畫刀鋒後面 420 這一段（整條長線每幀畫很耗；斬完就不畫）
      const head = clamp((h.c - h.tS) / h.sd, 0, 1) * h.len, tail = Math.max(0, head - 420), Q = h.lite ? P.lcut : P.cut;
      Q.moveTo(h.x0 + dx * tail, h.y0 + dy * tail); Q.lineTo(h.x0 + dx * head, h.y0 + dy * head);
      if (h.c <= h.tS + h.sd + .06) waves.push([h, head, dx, dy]);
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
  // 分身斬（使用者 2026-12-12：「月牙太多了，一開始全部沒有月牙，劍鬼的分身沿著線釋放月牙」）
  //   線畫出來的時候只有紅線、沒有月牙；開斬時一個劍鬼影分身（跟一般影分身一樣：暗紅身體＋外圈紅光）從線的起點沿線衝過去（就在刀鋒＝會痛的地方），
  //   一路每 CL.sp 留下一道月牙（貼在線的上方，直線在左邊），月牙在分身後面 CL.fade 內淡掉 → 月牙只出現在分身剛經過的地方
  //   只是畫面：會不會痛還是看刀鋒（從刀鋒往後 BL.act、寬 ±BL.hw）
  if (waves.length) {
    const F = [new Path2D(), new Path2D(), new Path2D()];   // 月牙依新舊分三種濃度，一種一次畫完
    for (const [h, head, dx, dy] of waves) {
      let nx = -dy, ny = dx; if (ny > .05 || (Math.abs(ny) <= .05 && nx > 0)) { nx = -nx; ny = -ny; }
      for (let sk = Math.max(CL.sp * .5, Math.ceil((head - CL.fade) / CL.sp) * CL.sp + CL.sp * .5); sk <= head; sk += CL.sp) {
        const age = (head - sk) / CL.fade, cx0 = h.x0 + dx * sk + nx * CL.off, cy0 = h.y0 + dy * sk + ny * CL.off;
        const R = CL.r * (age < .12 ? .6 + age * 3.3 : 1), a0 = Math.atan2(dy, dx), Q = F[Math.min(2, age * 3 | 0)];
        // 月牙：凸的那邊朝前（分身衝的方向），兩個圓弧夾出來
        Q.moveTo(cx0 + Math.cos(a0 - 1.25) * R, cy0 + Math.sin(a0 - 1.25) * R);
        Q.arc(cx0, cy0, R, a0 - 1.25, a0 + 1.25);
        Q.arc(cx0 - dx * R * .45, cy0 - dy * R * .45, R * .82, a0 + 1.05, a0 - 1.05, true);
        Q.closePath();
      }
    }
    const A = [.95, .6, .28];
    for (let i = 0; i < 3; i++) { g.fillStyle = `rgba(255,${200 - i * 50},${210 - i * 50},${A[i]})`; g.fill(F[i]); }
    g.strokeStyle = 'rgba(255,40,70,.7)'; g.lineWidth = 2; g.stroke(F[0]);
    // 分身：刀鋒上的紅色劍鬼（衝刺的姿勢），出現、消失時淡入淡出
    for (const [h, head, dx, dy] of waves) {
      const hx = h.x0 + dx * head, hy = h.y0 + dy * head, u = (h.c - h.tS) / h.sd;
      const al = Math.min(1, u / .12, (h.tS + h.sd + .06 - h.c) / .1);
      if (al <= 0) continue;
      const fc = Math.abs(dx) < .1 ? 1 : Math.sign(dx);
      glowDot(hx, hy, 42, [[0, '255,255,255', .7], [.3, RED, .6], [1, RED, 0]], al);
      const sp = cloneSpr(fc), ga = g.globalAlpha;                                                   // 分身的樣子是固定的 → 畫一次存成小圖，之後每幀直接貼（一次十幾個分身也不會頓）
      g.globalAlpha = ga * al; g.drawImage(sp.cv, hx - CSP.ox, hy + 62 - CSP.oy, CSP.w, CSP.h); g.globalAlpha = ga;
    }
  }

}
const CL = { sp: 120, fade: 220, r: 34, off: 30 };
// 分身小圖：跟影分身一樣（外面一圈紅光＋裡面暗紅的身體），衝刺姿勢；朝左、朝右各一張，畫面縮放變了才重畫
const CSP = { w: 520, h: 260, ox: 260, oy: 190 }, cloneCache = {};
function cloneSpr(fc) {
  const T = g.getTransform(), k = Math.min(3, Math.hypot(T.a, T.b) || 1), key = fc + ':' + k.toFixed(2);
  let c = cloneCache[key]; if (c) return c;
  for (const q in cloneCache) if (q.endsWith(':' + k.toFixed(2)) === false) delete cloneCache[q];
  const cv = document.createElement('canvas'); cv.width = Math.ceil(CSP.w * k); cv.height = Math.ceil(CSP.h * k);
  const G = cv.getContext('2d'), main = g; G.setTransform(k, 0, 0, k, 0, 0); g = G;
  try {
    drawFigure(CSP.ox, CSP.oy, fc, BP.dashB, `rgba(${RED},.5)`, `rgba(${RED},.32)`, 7, 1, false);
    drawFigure(CSP.ox, CSP.oy, fc, BP.dashB, '#2a0a14', '#3a1020', 4.6, .9, true);
  } finally { g = main; }
  return (cloneCache[key] = { cv });
}        // 分身留下的月牙：間隔、在分身後面多遠淡掉、大小、往線旁邊推多少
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

// =====================================================================
// 血影劍技（使用者 2026-12-10：劍鬼是模仿《忍者必須死》的「血影」；要華麗、有壓迫、有難度，但不要需要預判）
//   以前的跳躍版把每一招都做成「一條一條照順序斬、看高度跳」→ 招式變得單一、每條線都要先讀 → 刁鑽、要預判，已整個拿掉
//   現在的原則：
//   ・線「一次出完」：同一招的線同時畫出來、同時斬下去（只有一個時間點）→ 看到線就走進縫隙，不用記順序（閃避的無敵擋不掉線）
//   ・畫面多、判斷少：滿畫面的白色居合劍氣、領域、裂開的空間都只是畫面；會痛的那一下前面一定有清楚的前搖
//   ・難度靠節奏：第二階段前搖變短、一輪接一輪追著你
// 四招（照血影的劍技）：
//   狂刃・血網（web）：以你為中心，紅線交錯成一張網，0.9 秒後整張網同時斬下 → 走到兩條線中間的縫隙；連放 3 輪，每輪都重新對準你
//   輪斬（ring）：劍鬼落到場邊旋身，一波一波送出貼地的大劍氣（跳過或閃避穿過）→ 最後跳到你頭上，巨大弧形斬落地爆炸（跑開或閃避）
//   無外居合（omni）：畫面變暗、滿屏白色居合劍氣（只是畫面）→ 一刀橫斬整個場地（跳）→ 一道貫穿畫面的巨型斬擊（走開）
//   終結式・領域（狂暴 25 秒）：見 rageScript
// =====================================================================
const range = (a, b, s) => { const r = []; if (a <= b) for (let x = a; x <= b + .01; x += s) r.push(x); else for (let x = a; x >= b - .01; x -= s) r.push(x); return r; };
const WEB = { pitch: 250, focal: 520, tele: [.9, .8], gap: [2.0, 2.35], sd: .35, cut: .07 };   // cut：一條接一條斬，每條隔 0.07 秒；sd：刀光跑完一條 0.35 秒（看得到它衝過來）
// 一張血網的線：地上每隔約 250 有一個「落點」（一定有一個在你腳下）；落點之間就是縫隙（寬約 90～110）
//   中間 5 個落點的線都從你頭頂上方（高 520）的同一點拉下來 → 看起來是以你為中心炸開的網；更外面的落點用隨機的陡線
//   dense（第二階段、領域）：每個落點再多一條從旁邊另一個高點拉下來的線 → 交錯成 X（落點、縫隙的位置不變）
//   線都很陡（離垂直最多約 36 度）→ 跳不過去，只能走到縫隙
function webLines(px, seed, dense) {
  const R = srng(seed), out = [], fx0 = px + (R() - .5) * 40, fy = GROUND - WEB.focal;
  const side = R() < .5 ? -1 : 1, fx2 = px + side * (260 + R() * 120), fy2 = GROUND - WEB.focal - 60 - R() * 80;
  // 順序＝畫出來的順序（漸進）：你腳下那一條最先 → 兩邊的縫隙邊界 → 越來越外面；X 的第二條、高處的橫線穿插在中間
  const order = [0]; for (let k = 1; k <= 6; k++) { const sg = R() < .5 ? 1 : -1; order.push(sg * k, -sg * k); }
  const extra = [];
  for (const k of order) {
    const xg = px + k * WEB.pitch + (k ? (R() - .5) * 40 : 0);
    if (xg < -60 || xg > VW + 60) continue;
    const thru = (x, y, to = out) => { const a = Math.atan2(GROUND - 1 - y, xg - x); to.push(lineThrough(xg, GROUND - 1, a)); };
    if (Math.abs(k) <= 2) thru(fx0, fy);                                   // 中間：從你頭頂上的同一點炸開
    else thru(xg + (R() - .5) * 2 * WEB.focal * .6, fy - R() * 120);        // 外面：隨機的陡線
    if (dense && Math.abs(xg - fx2) < WEB.focal * .75) thru(fx2, fy2, extra);   // 交錯成 X
    else if (dense) thru(xg - (xg - px) * .35, fy - 80, extra);
  }
  // 高處兩條橫線（離地 430、620：地上跳不到；像影片裡網的橫線）
  const hz = [[-20, GROUND - 430, VW + 20, GROUND - 430], [VW + 20, GROUND - 620, -20, GROUND - 620]];
  out.splice(3, 0, hz[0]); out.splice(7, 0, hz[1]);
  return out.concat(extra);
}
// 一輪血網：t 秒時以你當時的位置畫網，tele 秒後整張同時斬下（刀光 0.1 秒掃過）
// 漸進（使用者 2026-12-11 給的影片）：
//   畫：你腳下那條最先，接著兩邊的縫隙邊界、越來越外面，一條接一條很快畫出來（每條 0.1 秒從一端長到另一端，全部在 tele−0.42 秒內畫完）
//   斬：也不是同時斬（使用者：「他不是同時斬下啊」）—— tele 秒時先斬你腳下那條，之後照畫的順序一條接一條斬（每條隔 0.07 秒），
//       粗刀光沿線衝過去 0.35 秒 → 看得到刀光衝過來；縫隙（落點之間）整段都不會被斬，第一刀之前走進縫隙就安全
function webSpawn(px, seed, dense, tele) {
  const L = webLines(px, seed, dense), B = Math.max(.15, Math.min(.45, tele - .42));
  L.forEach((l, i) => bline(...l, i * B / Math.max(1, L.length - 1), .1, tele + i * WEB.cut, WEB.sd));
  return L.length;
}
function webEv(ev, t, tele, dense, seed) {
  ev.push([t, () => {
    const px = clamp(pcx(), 40, VW - 40);
    webSpawn(px, seed, dense, tele);
    fx({ type: 'webmark', x: px, y: GROUND - WEB.focal, max: tele });
    tone(1600, .3, 'triangle', .05, 2); SFX.blink();
  }]);
  ev.push([t + tele, () => { shake = Math.max(shake, 9); flare(pcx(), GROUND - 200, 260, RED, .25); SFX.slash(); noiseBurst(.25, .25, 3000); }]);
}
// 血影領域（使用者 2026-12-11 給的影片）：畫面變黑 → 一組一組平行的紅線慢慢畫出來，織成格子／星芒 → 一疊疊「＞」沿線一條接一條衝過去
//   畫面亮回來、線還在 → 斬完才消失。地上一定留得下「格子」（兩條斜線／直線中間），站進格子、別跳（橫線在頭頂上）就安全
//   rows：橫線（離地 150、310、470、630：站在地上碰不到、一跳就撞）
//   diag：一排 45 度平行斜線（地上每 260 一條，一條穿過你腳下）；cols：一排直線（每 250 一條，一條穿過你）
//   stars：頭頂上方（高 300）兩三個星芒，每個 6 條線（每 30 度一條）—— 中間那顆在你正上方
const DOM = { rowH: [150, 310, 470, 630], pitch: 260, cut: .09, sd: .4, draw: .9 };
function domainLines(kind, px, seed) {
  const R = srng(seed), groups = [];
  const rows = () => groups.push(DOM.rowH.map((h, i) => i % 2 ? [VW + 20, GROUND - h, -20, GROUND - h] : [-20, GROUND - h, VW + 20, GROUND - h]));
  const par = (ang, pitch) => {        // 一排平行線，一條穿過你腳下；從你這條開始往兩邊排
    const g = [], ks = [0]; for (let k = 1; k <= 9; k++) ks.push(k, -k);
    for (const k of ks) { const xg = px + k * pitch, L = lineThrough(xg, GROUND - 1, ang); if (Math.max(L[0], L[2]) < -20 || Math.min(L[0], L[2]) > VW + 20) continue; g.push(L); }
    groups.push(g);
  };
  if (kind === 'diag') { rows(); par(R() < .5 ? -PI / 4 : -3 * PI / 4, DOM.pitch); }
  else if (kind === 'cols') { rows(); par(-PI / 2, 250); }
  else if (kind === 'stars') {
    const xs = [px, px - 640, px + 640].filter(x => x > -100 && x < VW + 100), g = [];
    for (const x of xs) for (let a = 0; a < 6; a++) g.push(lineThrough(x, GROUND - 300, -a * PI / 6));
    groups.push(g);
  }
  return groups;
}
// 一場領域：t 秒開始（畫面變黑、線畫出來 DOM.draw 秒），之後一條接一條斬（每條隔 DOM.cut 秒，一疊「＞」沿線衝 DOM.sd 秒）
//   回傳整場要多久
function domainLen(kind) { const n = kind === 'stars' ? 18 : 16; return DOM.draw + .15 + n * DOM.cut + DOM.sd + .1; }
function domainEv(ev, t, kind, seed) {
  ev.push([t, () => {
    const px = clamp(pcx(), 40, VW - 40), groups = domainLines(kind, px, seed), all = groups.flat(), n = all.length;
    let i = 0;
    groups.forEach((G, gi) => G.forEach((L, j) => {
      const tA = (gi + j / Math.max(1, G.length)) * DOM.draw / groups.length;   // 一組一組畫：同一組裡一條接一條
      bline(...L, tA, .12, DOM.draw + .15 + i * DOM.cut, DOM.sd); i++;
    }));
    fx({ type: 'webmark', x: px, y: GROUND - 300, max: DOM.draw });
    tone(1400, .3, 'triangle', .05, 2); SFX.blink();
  }]);
  ev.push([t, CX.bg('black', DOM.draw + .1)]);                     // 畫線的時候畫面全黑，開始斬就亮回來
  ev.push([t + DOM.draw + .15, () => { shake = Math.max(shake, 8); flare(VW / 2, GROUND - 300, 500, RED, .25); SFX.slash(); noiseBurst(.3, .25, 2600); }]);
}
// 輪斬：一波貼地的大劍氣（3 道排成一列，高約 128，一起跳過；閃避也躲得過）
function ringWave(dir) {
  const x0 = cx() + dir * 40;
  for (let i = 0; i < 3; i++) hazards.push({ type: 'qi', x: x0 - dir * i * 70, y: GROUND - 64, vx: dir * (P2() ? 600 : 520), vy: 0, ang: dir > 0 ? 0 : PI, life: 3.5, age: .2, ground: true });
  boss.lpose = 'slash'; boss.lface = dir;
  for (let i = 0; i < 3; i++) hazards.push({ type: 'crescent', fx: true, x: cx(), y: cy(), r: 90 + i * 26, a0: dir > 0 ? -1.4 : PI + 1.4, a1: dir > 0 ? 1.4 : PI - 1.4, life: .3 + i * .05, max: .3 + i * .05 });
  flare(x0, GROUND - 60, 160, RED, .2); spark(x0, GROUND - 40, 18, RED, 600, PI); shake = Math.max(shake, 6); SFX.slash(); tone(140, .25, 'sawtooth', .14, .6);
}
// 巨大弧形斬：劍鬼跳到你頭上，地上先出現紅圈（半徑 170）慢慢收緊，warn 秒後落地爆炸（跑出圈外或閃避）
function arcBlast(warn) {
  const x = clamp(pcx(), 120, VW - 120);
  moveTo(x, GROUND - 330); boss.alpha = 1; boss.lpose = 'rain'; burst(cx(), cy(), 14); SFX.blink();
  hazards.push({ type: 'blast', x, r: 170, warn, wt: warn, act: 0 });
}
// 巨型斬擊（撕裂空間）：一條很粗、貫穿整個畫面的陡線穿過你現在的位置，tele 秒後斬下；斬過的地方留下一道裂縫（只是畫面）
function giantSlash(tele, ang) {
  const px = clamp(pcx(), 40, VW - 40), L = lineThrough(px, GROUND - 1, ang);
  bline(...L, 0, .2, tele, .12);
  hazards.push({ type: 'tear', fx: true, x0: L[0], y0: L[1], x1: L[2], y1: L[3], wait: tele + .12, life: tele + .9, max: tele + .9 });
}
// 無外居合：滿屏白色居合劍氣（只是畫面）
function omniFlash() {
  for (let i = 0; i < 22; i++) { const y = rand(60, GROUND - 40), a = rand(-.25, .25); parts.push({ spike: true, x: VW / 2 + rand(-400, 400), y, ang: a, len: rand(700, 1500), w: rand(1.5, 3.5), life: .3 + rand(0, .25), max: .55 }); }
  flare(VW / 2, VH * .45, 900, WHITE, .2); shake = Math.max(shake, 8); tone(2400, .2, 'triangle', .05, 2); noiseBurst(.2, .2, 4500);
}
const LINE_ARGS = {
  web: () => ({ p2: P2(), seed: Math.floor(Math.random() * 1e9) }),
  ring: () => ({ p2: P2(), dir: pcx() > VW / 2 ? 1 : -1 }),
  omni: () => ({ p2: P2(), seed: Math.floor(Math.random() * 1e9) }),
  xq: () => ({ p2: P2(), seed: Math.floor(Math.random() * 1e9) }),
  domain: () => ({ kind: ['diag', 'cols', 'stars'][Math.floor(Math.random() * 3)], seed: Math.floor(Math.random() * 1e9) })
};
// LINE_END：劇本至少跑多久（事件還沒放完就會等到放完）
const LINE_END = { web: 4.3, ring: 3.6, omni: 2.6, xq: 1.4, domain: 3.2 };
const LINE_END_P2 = { web: 5.0, ring: 4.8, omni: 3.3, xq: 1.3, domain: 3.2 };
const LINE_EV = {
  // 血影領域（第二階段）：畫面變黑、橫線＋斜線／直線織成格子（或頭頂上的星芒）→ 一疊疊「＞」沿線一條接一條斬 → 站進格子別跳
  domain({ kind, seed }) { const ev = [[0, BX.to(VW / 2, 150, 'rain')]]; domainEv(ev, .3, kind, seed); return ev; },
  // 見切・返（見切沒被打時）：刀一收，立刻以你為中心張開一張血網（一輪），0.75 秒後斬下（第二階段 0.7、交錯成 X）
  xq({ p2, seed }) { const ev = [[0, BX.pose('slash')]]; webEv(ev, .05, p2 ? .7 : .75, p2, seed); return ev; },
  // 狂刃・血網：飛到你頭頂上方 → 3 輪血網，每輪都重新對準你（第二階段交錯成 X、前搖更短）
  web({ p2, seed }) {
    const ev = [[0, BX.to(VW / 2, 200, 'rain')]], i2 = p2 ? 1 : 0;
    ev.push([.3, CX.bg('black', WEB.gap[i2] + WEB.tele[i2] + 1.4)]);   // 網織起來的時候畫面變黑（像影片），斬完最後一輪再亮回來
    for (let r = 0; r < 2; r++) webEv(ev, .35 + r * WEB.gap[i2], WEB.tele[i2], p2, seed + r * 7919);   // 兩輪：上一輪斬完才張下一張網
    return ev;
  },
  // 輪斬：落到離你遠的場邊 → 兩波（第二階段三波）貼地大劍氣 → 跳到你頭上，巨大弧形斬落地爆炸（第二階段再一次）
  ring({ p2, dir }) {
    const x0 = dir > 0 ? 110 : VW - 110, ev = [[0, BX.to(x0, GROUND, 'iaiA')]], n = p2 ? 3 : 2;
    for (let i = 0; i < n; i++) ev.push([.55 + i * .7, () => ringWave(pcx() >= cx() ? 1 : -1)]);
    const tb = .55 + n * .7 + .1;
    ev.push([tb, () => arcBlast(.75)]);
    if (p2) ev.push([tb + 1.15, () => arcBlast(.65)]);
    return ev;
  },
  // 無外居合：落到場邊收刀、畫面變暗 → 滿屏白色居合劍氣 → 一刀橫斬整個場地（跳）→ 巨型斬擊穿過你（走開；第二階段兩道交叉）
  omni({ p2 }) {
    const ev = [[0, BX.toSide(GROUND, 'iaiA')], [0, CX.bg('black', p2 ? 2.6 : 2.0)], [.45, omniFlash], [.75, BX.eye()], [1.0, BX.iai(GROUND - 26)]];
    ev.push([1.35, () => giantSlash(.8, -PI / 2 + rand(-.45, .45))]);
    if (p2) ev.push([2.05, () => giantSlash(.7, -PI / 2 + rand(-.45, .45))]);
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
  const b = boss, k = force || 'web'; b.lastLine = k;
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
  setBoss('dead', 3); state = 'win'; slowmo = .25; endAt = performance.now(); shake = 18; SFX.win(); if (window.recordWin) recordWin();
  for (let i = 0; i < 60; i++) shatter(b.x + rand(0, b.w), b.y + rand(0, b.h), 1);
}
// 25 秒的劇本：終結式・領域（照血影的終結式：巨大斬擊貫穿畫面 → 巨型斬擊撕裂空間 → 領域展開、無數劍氣切割 → 領域閉合、終結一斬）
//   會痛的一下前面一定有清楚的前搖；血網都是「一次出完」（整張同時斬）、每輪對準你現在的位置
function rageScript() {
  const ev = [], at = (t, f) => ev.push([t, f]), S = 25011;
  // 0～1.5 秒：咆哮，飛到正上方
  at(0, BX.to(VW / 2, 180, 'guard'));
  // 1.5～3.6：無外居合 —— 畫面變暗、滿屏白色居合劍氣 → 一刀橫斬整個場地（跳）
  at(1.5, BX.toSide(GROUND, 'iaiA')); at(1.5, CX.bg('black', 2.0)); at(1.95, omniFlash); at(2.25, BX.eye()); at(2.5, BX.iai(GROUND - 26));
  // 3.4～7.2：狂刃・血網 2 輪（每 2 秒，前搖 0.8；一條接一條斬）
  at(3.2, BX.to(VW / 2, 190, 'rain'));
  for (let r = 0; r < 2; r++) webEv(ev, 3.4 + r * 2.0, .8, r >= 1, S + r * 101);
  // 7.4～10.6：輪斬 —— 落到左邊場邊，三波貼地大劍氣 → 跳到你頭上，巨大弧形斬落地爆炸
  at(7.4, BX.to(110, GROUND, 'iaiA'));
  for (let i = 0; i < 3; i++) at(7.9 + i * .6, () => ringWave(pcx() >= cx() ? 1 : -1));
  at(9.8, () => arcBlast(.7));
  // 11.0～14.6：巨型斬擊撕裂空間 —— 三道貫穿整個畫面的粗線，一道一道（每道前搖 0.8，間隔 1.1 秒）
  at(11.0, BX.to(VW / 2, 160, 'rain'));
  [-.35, .4, -.1].forEach((a, i) => at(11.2 + i * 1.1, () => giantSlash(.8, -PI / 2 + a)));
  // 14.6～23.7：領域展開 —— 劍鬼消失；三場血影領域（畫面變黑、紅線織成格子／星芒 → 一疊疊「＞」沿線一條接一條斬）：斜線格子 → 星芒 → 直線格子
  at(14.2, CX.bg('black', .4)); at(14.2, CX.xflash(VW / 2, 330)); at(14.25, CX.hide());
  domainEv(ev, 14.6, 'diag', S + 900); at(14.6 + DOM.draw + .1, CX.bg('red', 2.0));
  domainEv(ev, 17.5, 'stars', S + 901); at(17.5 + DOM.draw + .1, CX.bg('red', 2.2));
  domainEv(ev, 20.7, 'cols', S + 902); at(20.7 + DOM.draw + .1, CX.bg('red', 2.0));
  // 22.6～25：領域閉合 —— 畫面變黑 → 地平線一刀（跳）→ 黑白反轉衝擊
  at(22.6, BX.to(VW / 2, 255, 'rain'));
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
    // 血網一輪（以前是一道月輪）：以你為中心的網，0.85 秒後整張斬下 → 走到縫隙
    const px = clamp(pcx(), 40, VW - 40);
    webSpawn(px, Math.floor(Math.random() * 1e9), true, .85);
    fx({ type: 'webmark', x: px, y: GROUND - WEB.focal, max: .85 });
    b.lpose = 'rain'; setBoss('sky_rec', 1.25); SFX.blink();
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
    if (hitBox(player, { x: h.x - 22, y: h.y - 135, w: 44, h: 130 })) hurt(1, h.x);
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
// 波刃：月牙的高度沿波浪走（離地 H0 ± A，波長 2π/k），整串波浪每秒移動 vp 像素（第一階段／第二階段）
//   站在波峰下面（月牙從頭上過）就安全，波谷貼地會打到人 → 跟著波峰走、別跳（跳起來會撞到波峰）
// 2026-12-12 第二版（使用者：「空隙大一點、比較好躲」）：波峰更高（離地 175±130）、波長 640、移動慢一點（60／80）、月牙間隔 0.09
//   月牙從刀前面（離地 hb＝劍鬼揮刀的高度）射出，飛 ramp 像素之內慢慢展開成波浪（不會憑空出現在劍鬼頭上）
const WAVE = { dur: 4, every: .09, v: 500, H0: 175, A: 130, k: TAU / 640, vp: [60, 80], hb: 80, ramp: 260, back: 90, front: 50 };
function waveOrigin(dir) { return boss.face === dir ? cx() + dir * WAVE.front : cx() - boss.face * WAVE.back + dir * WAVE.front; }   // 本體刀前／背後分身的刀前
// 波刃的月牙一次三十幾個：全部合成兩條路徑（紅色本體、白色刀芯）一次畫完
function qiPath2(P, x, y, a, R, k, sc) {
  const c = Math.cos(a) * sc, s = Math.sin(a) * sc, T = (u, v) => [x + (u * c - v * s) * R, y + (u * s + v * c) * R], back = -.42 + .3 * (1 - k);
  const m = T(-.42, -1), q1 = T(.18, -.55), e1 = T(.5, 0), q2 = T(.18, .55), e2 = T(-.42, 1), q3 = T(back + .2, .35), e3 = T(back + .38, 0), q4 = T(back + .2, -.35);
  P.moveTo(m[0], m[1]); P.quadraticCurveTo(q1[0], q1[1], e1[0], e1[1]); P.quadraticCurveTo(q2[0], q2[1], e2[0], e2[1]);
  P.quadraticCurveTo(q3[0], q3[1], e3[0], e3[1]); P.quadraticCurveTo(q4[0], q4[1], m[0], m[1]); P.closePath();
}
function drawWaveBatch() {
  if (boss && boss.st === 'wave_go') {                    // 背對背的影分身（跟一般影分身一樣：外圈紅光＋暗紅身體）
    const fx0 = cx() - boss.face * WAVE.back, fy = boss.y + boss.h;
    drawFigure(fx0, fy, -boss.face, boss.pose, `rgba(${RED},.5)`, `rgba(${RED},.32)`, 7, 1, false);
    drawFigure(fx0, fy, -boss.face, boss.pose, '#2a0a14', '#3a1020', 4.6, .9, true);
  }
  let any = false; for (const h of hazards) if (h.type === 'qi' && h.wave) { any = true; break; }
  if (!any) return;
  const B = new Path2D(), C = new Path2D();   // 沒有外圈紅光（一次三十幾個，大片半透明很耗）
  for (const h of hazards) {
    if (h.type !== 'qi' || !h.wave) continue;
    const R = QR * qiScale(h), fx2 = h.x + Math.cos(h.ang) * R * .05, fy2 = h.y + Math.sin(h.ang) * R * .05;
    qiPath2(B, h.x, h.y, h.ang, R, .62, 1); qiPath2(C, fx2, fy2, h.ang, R * .74, .35, 1);
  }
  g.fillStyle = `rgb(${RED})`; g.fill(B); g.fillStyle = 'rgba(255,255,255,.92)'; g.fill(C);
}
function waveY(x, x0, ph) { const r = Math.min(1, Math.abs(x - x0) / WAVE.ramp), e = r * (2 - r); return GROUND - (WAVE.hb + (WAVE.H0 - WAVE.hb) * e + WAVE.A * e * Math.sin(WAVE.k * (x - x0) - ph)); }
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
  if (h.type === 'blast') return h.warn <= 0 && h.act > 0 ? { x: h.x - h.r, y: GROUND - h.r * .9, w: h.r * 2, h: h.r * .9 } : null;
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
    if (h.type === 'qi' && h.wave) {                       // 波刃的月牙：沿波浪飛（穿過平台、不噴火花：一次二十幾個）
      h.x += h.vx * dt; h.life -= dt; h.age += dt;
      const W = h.wave, th = WAVE.k * (h.x - W.x0) - W.ph, d = Math.sign(h.vx);
      const y1 = waveY(h.x + d * 6, W.x0, W.ph); h.y = waveY(h.x, W.x0, W.ph); h.ang = Math.atan2((y1 - h.y) * .45, d * 6);   // 只跟著坡度斜一半：整串看起來像一條緞帶
      if (h.x < -60 || h.x > VW + 60 || h.life <= 0) h.dead = true;
    } else if (h.type === 'qi') {
      h.x += h.vx * dt; h.y += h.vy * dt; h.life -= dt; h.age += dt;
      if (Math.random() < dt * 40) { const [px, py] = qiPoints(h)[Math.floor(rand(0, 7))]; parts.push({ spark: true, x: px, y: py, vx: -h.vx * .25 + rand(-40, 40), vy: -h.vy * .25 + rand(-40, 40), drag: 5, gv: 0, life: .25, max: .25, c: RED, w: 1.4 }); }
      if (h.x < -60 || h.x > VW + 60 || h.y < -60 || h.y > GROUND + 10 || h.life <= 0) h.dead = true;
      if (PLATS.some(pl => h.x > pl.x && h.x < pl.x + pl.w && h.y > pl.y && h.y < pl.y + 16)) { h.dead = true; spark(h.x, h.y, 6, RED, 300, PI); }
    } else if (h.type === 'blast') {                      // 巨大弧形斬：紅圈收緊 → 落地爆炸（0.15 秒會痛）
      if (h.warn > 0) { h.warn -= dt; if (h.warn <= 0) { h.act = .15; moveTo(h.x, GROUND); boss.lpose = 'slash'; flare(h.x, GROUND - 40, 300, RED, .3); spark(h.x, GROUND - 10, 40, RED, 900, PI); burst3(h.x, GROUND - 30, 30, 700); shake = Math.max(shake, 16); hitstop = Math.max(hitstop, .05); tone(60, .6, 'sawtooth', .22, .3); noiseBurst(.4, .35, 2200); hazards.push({ type: 'crescent', fx: true, x: h.x, y: GROUND - 10, r: h.r, a0: PI + .2, a1: -.2, life: .35, max: .35 }); } continue; }
      h.act -= dt; if (h.act <= -.3) h.dead = true;
    } else if (h.type === 'iai') {
      h.act -= dt; if (h.act <= -.1) h.dead = true;
    } else if (h.type === 'rain') {
      if (h.warn > 0) { h.warn -= dt; continue; }               // 浮在空中（看得到），時間到才往下插
      if (h.stuck) { h.stuck += dt; if (h.stuck > .6) h.dead = true; continue; }
      h.vy += 4200 * dt; h.y += h.vy * dt;
      if (h.y >= h.landY) { h.y = h.landY; h.stuck = .001; spark(h.x, h.landY, 8, RED, 450, .8, -PI / 2); dust(h.x, h.landY, 4); shake = Math.max(shake, 3); }
    }
    const box = hzBox(h);
    if (box && (h.type === 'qi' ? qiHits(h, player) : hitBox(player, box))) { hurt(h.type === 'iai' ? 2 : 1, h.x ?? cx()); if (h.type === 'qi') h.dead = true; }   // 居合 2 點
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
  drawLiteBatch(); drawWaveBatch();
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
    if (h.type === 'qi' && h.wave) continue;            // 波刃的月牙在 drawWaveBatch 一次畫完
    if (h.type === 'qi') {                              // 刀氣：尖的「＞」形，後面拖著殘影和速度線
      const R = QR * qiScale(h), fl = .85 + .15 * Math.sin(timer * 50 + h.x);
      g.save(); g.translate(h.x, h.y); g.rotate(h.ang);
      if (!h.wave) {                                    // 波刃的月牙一次很多 → 不畫殘影和速度線
        for (let j = 3; j >= 1; j--) { g.save(); g.translate(-j * R * .32, 0); g.fillStyle = `rgba(${RED},${.18 / j * fl})`; qiPath(R, .55); g.fill(); g.restore(); }
        g.strokeStyle = `rgba(255,255,255,${.35 * fl})`; g.lineWidth = 1.5;
        for (let i = -2; i <= 2; i++) { const yy = i * R * .3, len = R * (1.1 - Math.abs(i) * .15); g.beginPath(); g.moveTo(-R * .2 - len, yy); g.lineTo(-R * .2 - len * .3, yy); g.stroke(); }
      }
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
    } else if (h.type === 'blast') {                    // 巨大弧形斬的預告：地上紅圈慢慢收緊、中間越來越亮；爆炸後一圈衝擊波
      if (h.warn > 0) {
        const q = 1 - h.warn / h.wt, R = h.r * (1.25 - .25 * q);
        g.fillStyle = `rgba(${RED},${.12 + .2 * q})`; g.beginPath(); g.ellipse(h.x, GROUND - 2, R, R * .22, 0, 0, TAU); g.fill();
        g.strokeStyle = `rgba(255,${190 - 150 * q},${190 - 150 * q},${.55 + .45 * q})`; g.lineWidth = 3 + 3 * q; g.beginPath(); g.ellipse(h.x, GROUND - 2, R, R * .22, 0, 0, TAU); g.stroke();
        g.fillStyle = `rgba(${RED},${.15 + .25 * q})`; g.fillRect(h.x - 3, 0, 6, GROUND);   // 從天上落下的細紅線：落點
      } else {
        const u = clamp(-h.act / .3 + .5, 0, 1), R = h.r * (1 + u * .6);
        g.strokeStyle = `rgba(255,255,255,${1 - u})`; g.lineWidth = 8 * (1 - u) + 1; g.beginPath(); g.ellipse(h.x, GROUND - 4, R, R * .3, 0, 0, TAU); g.stroke();
        glowDot(h.x, GROUND - 30, h.r * 1.4, [[0, '255,255,255', 1], [.3, RED, .8], [1, RED, 0]], 1 - u);
      }
    } else if (h.type === 'tear') {                     // 巨型斬擊斬過之後：空間裂開的白色裂縫，慢慢合起來
      if (h.life > h.max - h.wait) continue;
      const q = h.life / (h.max - h.wait), w = 14 * q;
      g.globalCompositeOperation = 'lighter';
      g.strokeStyle = `rgba(${RED},${.5 * q})`; g.lineWidth = w * 2.6; g.beginPath(); g.moveTo(h.x0, h.y0); g.lineTo(h.x1, h.y1); g.stroke();
      g.strokeStyle = `rgba(255,255,255,${q})`; g.lineWidth = w; g.beginPath(); g.moveTo(h.x0, h.y0); g.lineTo(h.x1, h.y1); g.stroke();
      g.globalCompositeOperation = 'source-over';
    } else if (h.type === 'webmark') {                  // 血網的中心：你頭頂上方一顆紅色的眼，越來越亮，斬下時一閃
      const q = 1 - k; glowDot(h.x, h.y, 60 + 60 * q, [[0, '255,255,255', .9 * q], [.35, RED, .7], [1, RED, 0]], .4 + .6 * q);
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
  deflect: {                                                      // 黃光彈刀（js/deflect.js）：疾風連突、居合（天斬中、狂暴中不能彈）
    tele: b => !b.sky && ((b.st === 'windup' && (b.next === 'dash' || b.next === 'iai')) || b.st === 'dash_aim' || b.st === 'iai2_wind') ? b : null,
    atk: b => !b.sky && (b.st === 'dash_go' || b.st === 'iai_strike') ? b : null,
    rest: b => { b.left = 0; b.iai2 = false; b.iaiN = 1; b.shadeAfter = null; b.volley2 = null; setBoss('idle', .5); },
    off: b => !!b.rage
  },
  name: '劍鬼・朧月', name2: '劍鬼・朧月・覺醒',
  create, update, updateHazards, draw, drawHazards, hzBox, onDamage, onLethal, slashHazards, parry, immune, status, qiHits, drawBack, drawFront, camera,
  // 半血以後：地面延伸變紅、不下雪、平台變紅；狂暴：全黑
  _test: { startLines, onLethal, startAttack, skyAttack, webLines, WEB, domainLines },
  // 效能測試：開始 1 秒後直接進第二階段（紅色背景＋血線），量測的後半段直接跳進狂暴最後的血珠彈幕＋千刃
  benchHook(el, warm) {
    const b = boss; if (el < 1000 || b.rage) return;
    if (b.phase === 1) { b.phase = 2; b.hp = b.maxHp / 2; b.sky = null; b.alpha = 1; }
    if (el >= warm + 5000 && b.st !== 'dead') { hazards = hazards.filter(h => h.fx); onLethal(b, 17.5); }
  },   // 測試用：指定血線劇本
  get band() { return SCN.dark > .5 ? ['#120004', '#000000'] : SCN.red > .5 ? ['#7a0a14', '#2a0006'] : null; },
  get noSnow() { return SCN.red > .5 || SCN.dark > .5; },
  get drawPlat() { return SCN.red > .02 || SCN.dark > .02 ? drawPlatRed : undefined; },
  hint: b => b.rage ? '提示：終結式・領域 25 秒 —— 紅線一次畫完、整張同時斬下（閃避擋不掉）：看到網就走進兩條線中間的縫隙；橫斬整個場地的一刀要跳；地上紅圈收緊就跑出去；最後地平線一刀跳過' : b.phase === 2 ? '提示：狂刃血網以你為中心張開、整張同時斬下 → 走到縫隙（閃避擋不掉線）；輪斬的貼地劍氣跳過或閃避；地上紅圈是巨大弧形斬 → 跑出圈外；天斬時本體無敵；影分身跟著本體出招' : '提示：看動作判斷招式 —— 紅線一次畫完、整張同時斬下（閃避擋不掉，走到兩條線中間的縫隙）、刀舉過頭是劍氣、壓低拉刀是連突、蹲低不動是居合（會連斬）、刀立在面前是見切（別出手，等太久它會張開血網）'
};
})();
