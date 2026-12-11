// =====================================================================
// Boss：雷鷹・霹靂（第 3 關）
// 一直飛在空中的巨鳥 —— 劍士要跳上平台（二段跳）、或趁它俯衝落地的時候才砍得到；弓箭手可以從平台上射
//
// 招式（前搖都靠動作判斷，沒有文字、沒有輔助線）：
//   俯衝爪擊：飛高、翅膀收起、眼睛一閃 → 朝你「預判的位置」斜線衝下來；
//             落地後會停在地上喘一下（最大的輸出機會）
//   羽毛彈幕：翅膀整個張開、羽毛發光 → 扇形射出一排羽毛（羽毛可以用劍打掉）
//   落雷：仰頭、頭上聚出雷雲 → 地上冒出電火花的位置，過一下會劈下落雷
//         落雷打到平台就停住 → 躲到平台底下可以擋
//   狂風：翅膀往後拉 → 用力一搧，把你往外推，同時送出貼著地面、平台高度的風刃
// 半血：把你拉進「雷霆領域」30 秒 —— 上面的平台全部消失，雷鷹瘋狂連續出招：
//   飛到角落 → 連發三發「雷羽彈」（大小是牠身體的 70%）→ 馬上衝到另一個角落再三發 → 朝你衝撞
//   第一輪固定是「右上三發 → 左上三發 → 衝撞」，之後從 6 招裡隨機組一串（開頭 → 1～2 招 → 衝撞或橫掃收尾）：
//     角落連發：飛到角落，三發雷羽彈（每發重新瞄準）
//     衝撞：翅膀收起、眼睛一閃 → 朝你直線衝下來，落地停一下（砍得到）
//     追蹤落雷：仰頭、頭頂冒電 → 6 道落雷一道一道劈在你腳下（不用等它劈完，雷鷹馬上出下一招）
//     地走雷：翅膀往下一拍 → 兩道電流從左右兩邊沿著地面衝過來（跳過去；也是邊劈邊出下一招）
//     雷環彈幕：飛到正上方、身體聚出大雷球 → 一圈雷彈往四面八方射，連兩圈、角度錯開
//     低空橫掃：飛到地面的一側、翅膀壓低 → 貼地從一邊衝到另一邊（跳過去），有時候折返再掃一次
//   剩 15 秒「狂怒」：巨眼變紅、出招再快 20%、每一串多一招、追蹤落雷多一道
//   領域裡牠不是無敵的，但只有衝撞落地停住的那一下砍得到（弓箭手可以遠射）
// 領域結束：領域碎掉、平台回來，雷鷹力竭掉到地上 2.5 秒，之後進入「雷暴」：
//   平台會輪流帶電（先冒電光 1 秒，再通電）、天上會自己落雷、俯衝會在路徑上留下電流、前搖／後搖變快
//
// 所有狀態都存在 boss 物件和 hazards 裡（錄影工具才能存檔／讀檔）
// =====================================================================
(() => {
const GOLD = '255,214,90', CYAN = '120,220,255', WHITE = '255,255,255', DEEP = '60,80,200';
const WINDUP = { dive: .64, feather: .55, thunder: .6, gust: .58 };
const RECOVER = { dive: .85, feather: .5, thunder: .6, gust: .48 };   // 難度以劍鬼為標準
const HOVER_Y = [300, 380];                               // 盤旋高度（身體中心）：站在上層平台跳起來砍得到；手機畫面上方大約只看得到 y≈190 以下（還有血條），所以不能飛太高
const sp = () => boss.phase === 2 ? .78 : 1;              // 雷暴：前搖、後搖變快
// 雷霆領域：持續秒數、角落位置（手機畫面上方有血條，所以不能太高）、連發間隔、雷羽彈速度
const DOMAIN = { time: 30, corners: { TL: [190, 315], TR: [VW - 190, 315], TC: [VW / 2, 300] }, gap: .17, spd: 780, ramSpd: 2150,
  rageAt: 15, sweepSpd: 1500, waveSpd: 620, ring: 16, ringSpd: 360, chase: 6 };
const rs = () => boss.domain && boss.domain.rage ? .8 : 1;   // 狂怒：前搖再快 20%
const ORB = { len: 82, ht: 38 };                          // 雷羽彈大小＝雷鷹身體（116×54）的 70%

function create() {
  PLATS = LEVEL.plats || [];                              // 重新開始時平台要回來（可能是在領域裡輸掉的）
  return { x: 1520, y: 160, w: 120, h: 64, vx: 0, vy: 0, face: -1, hp: 100, maxHp: 100, phase: 1,
    st: 'intro', t: 1.5, tMax: 1.5, flash: 0, last: '', ph: 0, tilt: 0, alpha: 1,
    hx: 1020, hy: 190,                                    // 想飛去的位置
    wp: { a1: Math.PI, a2: Math.PI, head: 0, legs: 0, glow: 0 },   // 翅膀、頭、爪子的姿勢（畫圖用）
    gust: null, storm: null, domain: null, dk: 0, dflash: 0 };   // dk：領域畫面的濃度（0～1）；dflash：進出領域的白光
}
const cx = () => boss.x + boss.w / 2, cy = () => boss.y + boss.h / 2;
const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2;
function faceP() { boss.face = pcx() > cx() ? 1 : -1; }
function lead(t) { return [clamp(pcx() + player.vx * t, 30, VW - 30), clamp(pcy() + (player.ground ? 0 : player.vy * t * .4), 60, GROUND - 10)]; }
function setCenter(x, y) { boss.x = x - boss.w / 2; boss.y = y - boss.h / 2; }
function pickSpot() {                                     // 下一個盤旋點：在主角的另一邊、高度隨機
  const left = pcx() > VW / 2;
  boss.hx = left ? rand(200, VW / 2 - 60) : rand(VW / 2 + 60, VW - 200);
  if (Math.random() < .35) boss.hx = clamp(pcx() + rand(-260, 260), 180, VW - 180);   // 有時候飛到你頭上
  boss.hy = rand(HOVER_Y[0], HOVER_Y[1]);
}
function pickAttack() {
  const list = (boss.phase === 2 ? ['dive', 'feather', 'thunder', 'gust', 'dive', 'thunder'] : ['dive', 'feather', 'thunder', 'gust', 'dive']).filter(a => a !== boss.last);
  const a = list[Math.floor(Math.random() * list.length)]; boss.last = a; return a;
}
function windup(a) { boss.next = a; setBoss('windup', WINDUP[a] * sp()); }
function recover(kind) { boss.rec = kind; setBoss(kind === 'dive' ? 'landed' : 'recover', RECOVER[kind] * sp()); }
const fx = o => hazards.push(Object.assign({ fx: true, life: o.max }, o));
function screech() { tone(1300, .35, 'sawtooth', .06, .45); tone(1900, .3, 'square', .03, .5); noiseBurst(.25, .1, 5000); }
function thunderSound(big) { tone(55, big ? .9 : .5, 'sawtooth', big ? .25 : .15, .4); noiseBurst(big ? .7 : .4, big ? .35 : .22, 700); }

// 往目標飛：越近越慢，加上上下浮動
function flyTo(x, y, dt, k = 2.6) {
  const b = boss, tx = x, ty = y + Math.sin(b.ph * 2.2) * 8;
  b.vx = (tx - cx()) * k; b.vy = (ty - cy()) * k;
  b.x += b.vx * dt; b.y += b.vy * dt;
}

// ---------------------------------------------------------------------
// 動作
// ---------------------------------------------------------------------
function update(dt) {
  const b = boss, p = player;
  b.flash -= dt; b.t -= dt; b.ph += dt;
  const P2 = b.phase === 2;
  // 翅膀的目標姿勢：a1 上臂、a2 前端的角度（往右看時：π＝往後平伸、π+1.2＝往上、π-1.2＝往下）
  const flap = s => ({ a1: PI - 1.15 * Math.sin(b.ph * s), a2: PI - .35 - 1.0 * Math.sin(b.ph * s - .7), head: 0, legs: 0, glow: 0 });
  let wp = flap(9), tilt = clamp(b.vx / 1800, -.25, .25) * b.face;

  switch (b.st) {
    case 'intro':                                          // 從右上飛進來，停下來叫一聲
      flyTo(1020, 330, dt, 2); faceP();
      if (b.t <= 0) { screech(); for (let i = 0; i < 3; i++) ring(cx(), cy(), CYAN, i * .1); setBoss('hover', .6); pickSpot(); }
      break;
    case 'hover':
      flyTo(b.hx, b.hy, dt); faceP();
      if (b.t <= 0) windup(pickAttack());
      break;

    // ---- 前搖：每一招的動作都不一樣 ----
    case 'windup': {
      const k = clamp(1 - b.t / b.tMax, 0, 1); faceP();
      if (b.next === 'dive') {                             // 往上拉高、翅膀收起、身體一直抖、最後眼睛一閃
        flyTo(b.hx, Math.min(b.hy, 340) - 50 * k, dt, 3);
        wp = { a1: PI + .25, a2: PI + .05, head: -.15, legs: .3 * k, glow: k };
        tilt = -.25 * k * b.face;
        if (k > .72 && !b.eye) { b.eye = true; flare(cx() + b.face * 62, cy() - 18, 70, WHITE, .2); tone(2400, .12, 'sine', .05); }
      } else if (b.next === 'feather') {                   // 翅膀整個張開往上，羽毛越來越亮
        flyTo(b.hx, b.hy, dt, 2);
        wp = { a1: PI + 1.2, a2: PI + .75, head: .1, legs: 0, glow: k };
        if (Math.random() < dt * 30) glint(cx() - b.face * rand(20, 120), cy() - rand(30, 110), GOLD, 0, -30, .3);
      } else if (b.next === 'thunder') {                   // 仰頭，頭頂上聚出雷雲（小閃電一直跳）
        flyTo(b.hx, b.hy, dt, 2);
        wp = { a1: PI + .5 + .15 * Math.sin(b.ph * 20), a2: PI + .2, head: -.7, legs: 0, glow: k };
        if (Math.random() < dt * 14 * (.4 + k)) { const x = cx() + rand(-50, 50); bolt(x, cy() - 110 - rand(0, 30), cx() + b.face * 60, cy() - 20, CYAN, 1.5, .1, 0); }
      } else if (b.next === 'gust') {                      // 翅膀往後拉到底、身體往後縮
        flyTo(b.hx - b.face * 40 * k, b.hy, dt, 3);
        wp = { a1: PI - .3, a2: PI - .6, head: .2, legs: .2, glow: 0 };
        tilt = .2 * k * b.face;
        if (Math.random() < dt * 20) parts.push({ x: cx() + b.face * rand(60, 220), y: cy() + rand(-80, 80), vx: -b.face * rand(200, 400), vy: 0, life: .3, max: .3, c: '200,220,255', r: rand(1.5, 3) });
      }
      if (b.t <= 0) { b.eye = false; startAttack(b.next); }
      break;
    }

    // ---- 俯衝爪擊 ----
    case 'dive_go': {
      const spd = (P2 ? 1850 : 1550) * dt;
      b.x += b.dvx * spd; b.y += b.dvy * spd; b.x = clamp(b.x, 0, VW - b.w);
      wp = { a1: PI + .2, a2: PI + .05, head: .3, legs: 1, glow: 1 };
      tilt = Math.atan2(b.dvy, Math.abs(b.dvx)) * .8 * b.face;
      if ((b.afT = (b.afT || 0) - dt) <= 0) { b.afT = .03; fx({ type: 'after', x: cx(), y: cy(), face: b.face, tilt, max: .2 }); }   // 殘影每 0.03 秒一個
      if (hitBox(p, b)) hurtPlayer(1, cx());
      const fy = floorBelow(cx(), b.y + b.h - 30);
      if (b.y + b.h >= fy) {                                // 落地：震波、裂痕
        b.y = fy - b.h;
        shake = Math.max(shake, 12); SFX.slam(); spark(cx(), fy, 20, GOLD, 800, .9, -PI / 2); dust(cx(), fy, 14);
        for (let i = 0; i < 3; i++) ring(cx(), fy, i ? CYAN : GOLD, i * .08);
        if (fy >= GROUND - 1) makeCrack(cx(), fy);
        if (P2) hazards.push({ type: 'trail', x0: b.sx, y0: b.sy, x1: cx(), y1: cy(), act: .55, life: .7, max: .7 });   // 雷暴：路徑上留下電流
        recover('dive');
      }
      break;
    }
    case 'landed':                                         // 停在地上（可以砍）：翅膀垂下、喘氣
      wp = { a1: PI - .9 + .05 * Math.sin(b.ph * 4), a2: PI - 1.3, head: .35, legs: .6, glow: 0 }; tilt = .1 * b.face;
      if (b.t <= 0) { setBoss('takeoff', .35 * sp()); pickSpot(); }
      break;
    case 'takeoff':                                        // 用力拍兩下翅膀飛起來
      wp = flap(16); flyTo(cx(), cy() - 140, dt, 3);
      if (b.t <= 0) { dust(cx(), b.y + b.h + 10, 6); setBoss('hover', rand(.15, .3)); }
      break;

    // ---- 羽毛彈幕 ----
    case 'feather_fire':
      wp = { a1: PI - .6, a2: PI - .9, head: .1, legs: 0, glow: .5 }; flyTo(b.hx, b.hy, dt, 2);
      if (b.t <= 0) {
        fireFeathers(b.sub);
        b.sub++; b.left--;
        if (b.left > 0) { b.t = .38; b.tMax = .38; } else recover('feather');
      }
      break;

    // ---- 落雷、狂風、一般後搖 ----
    case 'recover': {                                      // 後搖：每一招都不一樣
      flyTo(b.hx, b.hy, dt, 1.2);
      if (b.rec === 'thunder') wp = { a1: PI + .3, a2: PI + .1, head: -.3 + .3 * (1 - b.t / b.tMax), legs: 0, glow: 0 };
      else if (b.rec === 'gust') wp = { a1: PI - 1.1, a2: PI - 1.4, head: .2, legs: 0, glow: 0 };
      else wp = flap(5);
      if (b.t <= 0) { pickSpot(); setBoss('hover', rand(.12, .3) * sp()); }
      break;
    }

    // ---- 半血：雷暴 ----
    // ---- 半血：雷霆領域 ----
    case 'domain_in': {                                    // 飛到正中間仰頭尖叫，四周的閃電一圈圈往中間收，最後一道白光
      flyTo(VW / 2, 300, dt, 2.5); faceP();
      wp = { a1: PI + 1.25, a2: PI + .95, head: -.85, legs: .3, glow: 1 };
      if (Math.random() < dt * 30) { const a = rand(0, TAU), r = 900 * (b.t / b.tMax) + 80; bolt(cx() + Math.cos(a) * r, cy() + Math.sin(a) * r * .6, cx() + rand(-30, 30), cy() + rand(-20, 20), CYAN, 2.2, .12, 1); }
      shake = Math.max(shake, 4 * (1 - b.t / b.tMax));
      if (b.t <= 0) enterDomain();
      break;
    }
    case 'dm_move':                                        // 高速飛到角落（留下殘影）
      flyTo(b.hx, b.hy, dt, 11); faceP();
      wp = { a1: PI + .25, a2: PI + .05, head: .1, legs: .2, glow: .6 }; tilt = clamp(b.vx / 3000, -.35, .35) * b.face;
      if ((b.afT = (b.afT || 0) - dt) <= 0) { b.afT = .035; fx({ type: 'after', x: cx(), y: cy(), face: b.face, tilt, max: .18 }); }
      if (b.t <= 0) { if (b.mv === 'ring') setBoss('dm_ring_aim', .5 * rs()); else setBoss('dm_aim', .2 * rs()); }
      break;
    case 'dm_aim':                                         // 翅膀張開，嘴前面聚出雷羽彈
      flyTo(b.hx, b.hy, dt, 6); faceP();
      wp = { a1: PI + 1.1, a2: PI + .7, head: .15, legs: 0, glow: 1 };
      if (Math.random() < dt * 40) { const [bx, by] = beak(); spark(bx + rand(-40, 40), by + rand(-30, 30), 1, CYAN, 200, PI); }
      if (b.t <= 0) { b.left = 3; setBoss('dm_fire', 0); }
      break;
    case 'dm_fire':                                        // 連發三發，每一發都重新瞄準
      flyTo(b.hx, b.hy, dt, 6); faceP();
      wp = { a1: PI + .9 - .5 * (b.t / DOMAIN.gap), a2: PI + .5, head: .2, legs: 0, glow: 1 };
      if (b.t <= 0) { fireOrb(); b.left--; if (b.left > 0) { b.t = b.tMax = DOMAIN.gap * rs(); } else nextDomainMove(); }
      break;
    case 'dm_ram_aim':                                     // 衝撞前：翅膀收起、往後拉一點、眼睛一閃
      flyTo(b.hx - b.face * 30, b.hy - 20, dt, 5); faceP();
      wp = { a1: PI + .25, a2: PI + .05, head: -.15, legs: .4, glow: 1 }; tilt = -.25 * b.face;
      if (b.t < .12 && !b.eye) { b.eye = true; const [bx, by] = beak(); flare(bx - b.face * 30, by - 6, 80, WHITE, .2); tone(2400, .12, 'sine', .05); }
      if (b.t <= 0) { b.eye = false; startRam(); }
      break;
    case 'dm_ram': {                                       // 衝撞：直線衝向你（預判），撞到地面停住
      const spd = DOMAIN.ramSpd * dt;
      b.x += b.dvx * spd; b.y += b.dvy * spd; b.x = clamp(b.x, 0, VW - b.w);
      wp = { a1: PI + .2, a2: PI + .05, head: .3, legs: 1, glow: 1 }; tilt = Math.atan2(b.dvy, Math.abs(b.dvx)) * .8 * b.face;
      fx({ type: 'after', x: cx(), y: cy(), face: b.face, tilt, max: .22 });
      if (hitBox(p, b)) hurtPlayer(1, cx());
      if (b.y + b.h >= GROUND) {
        b.y = GROUND - b.h; shake = Math.max(shake, 14); SFX.slam(); thunderSound(false);
        spark(cx(), GROUND, 24, CYAN, 900, .9, -PI / 2); dust(cx(), GROUND, 14); makeCrack(cx(), GROUND);
        for (let i = 0; i < 3; i++) ring(cx(), GROUND, i ? CYAN : WHITE, i * .07);
        setBoss('dm_land', .45);
      }
      break;
    }
    // ---- 追蹤落雷、地走雷：施法很短，放出去之後馬上接下一招 ----
    case 'dm_cast': {
      flyTo(b.hx, b.hy, dt, 4); faceP();
      const k = 1 - b.t / b.tMax;
      if (b.cast === 'chase') { wp = { a1: PI + .55, a2: PI + .25, head: -.8, legs: 0, glow: 1 }; if (Math.random() < dt * 25) bolt(cx() + rand(-40, 40), cy() - 120, cx() + b.face * 50, cy() - 25, CYAN, 1.6, .1, 0); }
      else { wp = { a1: PI + 1.2 - 2.3 * EASE.out(k), a2: PI + .9 - 2.2 * EASE.out(k), head: .2, legs: .2, glow: 1 }; }
      if (b.t <= 0) {
        if (b.cast === 'chase') { hazards.push({ type: 'chaser', n: DOMAIN.chase + (b.domain && b.domain.rage ? 1 : 0), t: 0, every: .24 }); thunderSound(false); }
        else { for (const dir of [1, -1]) hazards.push({ type: 'gwave', x: dir > 0 ? -30 : VW + 30, dir, life: 4 }); SFX.slam(); shake = Math.max(shake, 8); for (let i = 0; i < 3; i++) ring(cx(), cy(), CYAN, i * .08); }
        setBoss('dm_hold', 1.6);
      }
      break;
    }
    // 追蹤落雷、地走雷還在場上：等它們結束（最多 1.6 秒）才出下一招
    // （閃避沒有無敵之後，「跳過地走雷的同時被衝撞」這種疊在一起的組合躲不掉）
    case 'dm_hold':
      flyTo(b.hx, b.hy, dt, 4); faceP(); wp = { a1: PI + .6, a2: PI + .3, head: 0, legs: .3, glow: .6 };
      if (b.t <= 0 || !hazards.some(h => h.type === 'chaser' || h.type === 'gwave')) nextDomainMove();
      break;
    // ---- 雷環彈幕 ----
    case 'dm_ring_aim':                                    // 正上方：身體周圍聚出一顆大雷球
      flyTo(b.hx, b.hy, dt, 5); faceP();
      wp = { a1: PI + 1.25, a2: PI + 1.0, head: -.3, legs: .3, glow: 1 };
      if (Math.random() < dt * 40) { const a = rand(0, TAU), r = rand(80, 160); spark(cx() + Math.cos(a) * r, cy() + Math.sin(a) * r, 1, CYAN, 120, .3, a + PI); }
      if (b.t <= 0) { fireRing(0); b.left = 1; setBoss('dm_ring', .3 * rs()); }
      break;
    case 'dm_ring':
      flyTo(b.hx, b.hy, dt, 5); wp = { a1: PI - .4, a2: PI - .7, head: .1, legs: .3, glow: 1 };
      if (b.t <= 0) { if (b.left > 0) { fireRing(.5); b.left--; b.t = b.tMax = .25; } else nextDomainMove(); }
      break;
    // ---- 低空橫掃 ----
    case 'dm_sw_prep': {                                   // 飛到地面的一側，翅膀壓低、地上冒火花
      const sx = b.swDir > 0 ? 80 : VW - 80;
      flyTo(sx, GROUND - 40, dt, 9); b.face = b.swDir;
      wp = { a1: PI - .45 + .1 * Math.sin(b.ph * 30), a2: PI - .75, head: .15, legs: .5, glow: 1 }; tilt = .15 * b.face;
      if (Math.random() < dt * 30) spark(cx() + rand(-60, 60), GROUND, 1, CYAN, 300, .6, -PI / 2);
      if (b.t <= 0) { setCenter(sx, GROUND - 40); screech(); SFX.dash(); setBoss('dm_sw_go', 3); }
      break;
    }
    case 'dm_sw_go': {                                     // 貼地衝過去
      b.x += b.swDir * DOMAIN.sweepSpd * dt; b.y = GROUND - 40 - b.h / 2;
      wp = { a1: PI + .15, a2: PI, head: .2, legs: .3, glow: 1 }; tilt = 0;
      fx({ type: 'after', x: cx(), y: cy(), face: b.face, tilt: 0, max: .2 });
      if (Math.random() < .6) spark(cx() - b.swDir * 50, GROUND, 1, CYAN, 400, .5, -PI / 2 - b.swDir * .6);
      if (hitBox(p, b)) hurtPlayer(1, cx());
      if ((b.swDir > 0 && cx() >= VW - 80) || (b.swDir < 0 && cx() <= 80)) {
        if (!b.swBack && Math.random() < .45) { b.swBack = true; b.swDir *= -1; b.face = b.swDir; setBoss('dm_sw_turn', .32 * rs()); }   // 折返再掃一次
        else { b.swBack = false; nextDomainMove(); }
      }
      break;
    }
    case 'dm_sw_turn':
      wp = { a1: PI - .45 + .1 * Math.sin(b.ph * 30), a2: PI - .75, head: .15, legs: .5, glow: 1 };
      if (Math.random() < dt * 30) spark(cx() + rand(-60, 60), GROUND, 1, CYAN, 300, .6, -PI / 2);
      if (b.t <= 0) { screech(); setBoss('dm_sw_go', 3); }
      break;
    case 'dm_land':                                        // 撞到地面後停一下（領域裡唯一砍得到的時候）
      wp = { a1: PI - .9, a2: PI - 1.3, head: .35, legs: .6, glow: .3 }; tilt = .1 * b.face;
      if (b.t <= 0) nextDomainMove();
      break;
    case 'dm_out':                                         // 領域碎掉：往下掉
    case 'spent':                                          // 力竭：趴在地上（可以盡情打）
      b.vy += 1600 * dt; b.y = Math.min(GROUND - b.h, b.y + b.vy * dt); if (b.y + b.h >= GROUND) b.vy = 0;
      wp = { a1: PI - 1.2, a2: PI - 1.55, head: .6, legs: .4, glow: 0 }; tilt = .15 * b.face;
      if (b.t <= 0) { if (b.st === 'dm_out') setBoss('spent', 2.5); else { pickSpot(); setBoss('takeoff', .4); } }
      break;

    case 'dead': {                                         // 打倒：一邊轉一邊掉下來（在領域裡打倒的話，每幀最後的檢查會把平台還回來）
      b.vy += 1400 * dt; b.y = Math.min(GROUND - b.h, b.y + b.vy * dt);
      wp = { a1: PI - 1.3, a2: PI - 1.6, head: .9, legs: .5, glow: 0 }; tilt = (b.y + b.h >= GROUND ? .5 : .5 + b.ph * 3) * b.face;
      if (Math.random() < dt * 20) glint(cx() + rand(-60, 60), cy() + rand(-30, 30), CYAN, 0, -40, .4);
      break;
    }
  }
  b.x = clamp(b.x, -40, VW + 40 - b.w);
  // 姿勢平滑過渡
  const s = 1 - Math.exp(-dt * (b.st === 'windup' ? 12 : 9));
  for (const k in wp) b.wp[k] += (wp[k] - b.wp[k]) * s;
  b.tilt += (tilt - b.tilt) * s;
  if (b.gust) updateGust(dt);
  if (b.storm && b.st !== 'dead') updateStorm(dt);
  // 雷霆領域：計時、壓迫感（畫面一直微微震動、遠方打雷）
  b.dflash = Math.max(0, b.dflash - dt * 1.6);
  if (b.domain) {
    const d = b.domain; d.t -= dt; b.dk = Math.min(1, b.dk + dt * 3);
    shake = Math.max(shake, 1.3);
    d.rumble -= dt; if (d.rumble <= 0) { d.rumble = rand(1.5, 3); tone(rand(40, 60), 1.2, 'sawtooth', .07, .6); d.flash = 1; }
    d.flash = Math.max(0, d.flash - dt * 2.5);
    if (!d.rage && d.t <= DOMAIN.rageAt) { d.rage = true; d.flash = 1; screech(); thunderSound(true); shake = Math.max(shake, 12); }   // 狂怒
    if (d.t <= 0 || b.st === 'dead') endDomain();
  } else b.dk = Math.max(0, b.dk - dt * 1.2);
}

function startAttack(a) {
  const b = boss;
  if (a === 'dive') {                                       // 瞄準主角「0.3 秒後」的位置，直線衝下去（一定是往下）
    const [tx, ty] = lead(.3), dx = tx - cx(), dy = Math.max(ty - cy(), 120), L = Math.hypot(dx, dy);
    b.dvx = dx / L; b.dvy = dy / L; b.sx = cx(); b.sy = cy(); b.face = dx >= 0 ? 1 : -1;
    screech(); SFX.dash(); flare(cx(), cy(), 120, GOLD, .2);
    setBoss('dive_go', 3);
  } else if (a === 'feather') {
    b.left = b.phase === 2 ? 2 : 1; b.sub = 0; setBoss('feather_fire', .05);
  } else if (a === 'thunder') {
    castThunder(); recover('thunder');
  } else if (a === 'gust') {
    const dir = pcx() > cx() ? 1 : -1;
    b.gust = { t: b.phase === 2 ? 1.7 : 1.35, dir };
    for (const y of [GROUND - 34, midPlatY() - 34]) hazards.push({ type: 'gale', x: cx(), y, vx: dir * 640, life: 2.2 });   // 風刃：貼地面、貼中間平台
    SFX.dash(); noiseBurst(.8, .2, 400); shake = Math.max(shake, 6);
    recover('gust');
  }
}
// 羽毛：扇形一排，瞄準主角；第二排錯開半格
function fireFeathers(row) {
  const b = boss, n = b.phase === 2 ? 9 : 7, [tx, ty] = lead(.2), base = Math.atan2(ty - cy(), tx - cx());
  for (let i = 0; i < n; i++) {
    const a = base + (i - (n - 1) / 2) * .16 + (row % 2) * .08, s = 520;
    hazards.push({ type: 'feather', x: cx() + Math.cos(a) * 40, y: cy() + Math.sin(a) * 40, vx: Math.cos(a) * s, vy: Math.sin(a) * s, ang: a, life: 2.6 });
  }
  flare(cx(), cy(), 140, GOLD, .2); tone(700, .15, 'triangle', .07, 1.5); noiseBurst(.15, .1, 3000);
}
// 落雷：主角腳下（預判）＋幾個分散的位置；每一道先在地上冒電火花，過一下才劈下來
function castThunder() {
  const b = boss, n = b.phase === 2 ? 5 : 3, xs = [lead(.6)[0]];
  for (let k = 0; xs.length < n && k < 50; k++) { const x = rand(60, VW - 60); if (xs.every(o => Math.abs(o - x) > 150)) xs.push(x); }
  xs.forEach((x, i) => hazards.push({ type: 'bolt', x, warn: .75 + i * .14, wt: .75 + i * .14, act: .22 }));
  thunderSound(false);
}
function midPlatY() { const ys = [...new Set(PLATS.map(pl => pl.y))].sort((a, c) => a - c); return ys.length ? ys[Math.floor(ys.length / 2)] : GROUND - 200; }   // 中間那層平台的高度（風刃吹這一層）
function updateGust(dt) {                                  // 狂風：把主角往外推（衝刺中不會被推）
  const b = boss, p = player;
  b.gust.t -= dt;
  if (p.dashT <= 0) p.x = clamp(p.x + b.gust.dir * 300 * dt, 0, VW - p.w);
  if (Math.random() < dt * 60) parts.push({ x: b.gust.dir > 0 ? rand(0, VW * .3) : rand(VW * .7, VW), y: rand(80, GROUND), vx: b.gust.dir * rand(700, 1100), vy: rand(-20, 20), life: .5, max: .5, c: '210,225,255', r: rand(1, 2.2) });
  if (b.gust.t <= 0) b.gust = null;
}
// ---- 雷霆領域 ----
function beak() { return [cx() + boss.face * 100, cy() - 12]; }          // 嘴前面（雷羽彈出現的位置）
function enterDomain() {
  const b = boss, p = player;
  PLATS = [];                                             // 上面的平台全部消失
  p.onPlat = null; if (p.y + p.h < GROUND - 1) p.ground = false;
  hazards = hazards.filter(h => h.fx);
  b.domain = { t: DOMAIN.time, queue: [], first: true, last: null, rumble: 1, flash: 1 };
  b.dk = 1; b.dflash = 1; shake = 16;
  thunderSound(true); tone(80, 1.5, 'sawtooth', .15, .5);
  nextDomainMove();
}
function endDomain() {                                    // 領域碎掉：平台回來、開始雷暴
  const b = boss;
  b.domain = null; PLATS = LEVEL.plats || [];
  hazards = hazards.filter(h => h.fx || h.type === 'bolt');
  b.dflash = 1; shake = Math.max(shake, 12); thunderSound(true);
  for (let i = 0; i < 40; i++) glint(rand(0, VW), rand(100, GROUND), CYAN, rand(-60, 60), rand(-120, 0), rand(.4, .8));   // 領域碎片
  b.storm = { zapT: 4, boltT: 3.5, lastZap: -1, flash: 0 };
  if (b.st !== 'dead') { b.vy = 0; setBoss('dm_out', .7); }
}
function nextDomainMove() {                               // 從出招順序裡拿下一招；用完了就再隨機組一串
  const b = boss, d = b.domain; if (!d) return;
  if (!d.queue.length) {
    if (d.first) { d.queue = ['TR', 'TL', 'ram']; d.first = false; }     // 第一輪：右上三發 → 左上三發 → 衝撞
    else {                                                               // 開頭 → 中間 1～2 招（狂怒多 1 招）→ 衝撞或橫掃收尾
      const pick = a => a[Math.floor(rand(0, a.length))];
      d.queue.push(pick(['V', 'V', 'C', 'W', 'O']));
      const mids = 1 + Math.floor(rand(0, 2)) + (d.rage ? 1 : 0);
      for (let i = 0; i < mids; i++) { let m; do m = pick(['V', 'V', 'O', 'C', 'W']); while (m === d.queue[d.queue.length - 1] && m !== 'V'); d.queue.push(m); }
      d.queue.push(pick(['ram', 'ram', 'S']));
    }
  }
  const m = d.queue.shift();
  b.mv = 'volley';
  if (m === 'ram') { b.hx = cx(); b.hy = Math.min(cy(), 330); setBoss('dm_ram_aim', .36 * rs()); }
  else if (m === 'C' || m === 'W') { b.cast = m === 'C' ? 'chase' : 'waves'; b.hx = cx(); b.hy = Math.min(cy(), 340); setBoss('dm_cast', .34 * rs()); }
  else if (m === 'O') { [b.hx, b.hy] = DOMAIN.corners.TC; b.mv = 'ring'; setBoss('dm_move', .3); SFX.dash(); }
  else if (m === 'S') { b.swDir = pcx() > VW / 2 ? 1 : -1; b.swBack = false; setBoss('dm_sw_prep', .55 * rs()); }   // 從離你遠的那一側掃過來
  else {                                                                 // 角落連發（V＝隨機選一個跟上次不一樣的角落）
    const c = m === 'V' ? (() => { const o = ['TL', 'TR', 'TC'].filter(k => k !== d.last); return o[Math.floor(rand(0, o.length))]; })() : m;
    [b.hx, b.hy] = DOMAIN.corners[c]; d.last = c; setBoss('dm_move', .26); SFX.dash();
  }
}
function fireRing(offset) {                               // 一圈雷彈：平均分佈，第二圈錯開半格
  const n = DOMAIN.ring + (boss.domain && boss.domain.rage ? 4 : 0);
  for (let i = 0; i < n; i++) { const a = (i + offset) / n * TAU; hazards.push({ type: 'ball', x: cx(), y: cy(), vx: Math.cos(a) * DOMAIN.ringSpd, vy: Math.sin(a) * DOMAIN.ringSpd, life: 4 }); }
  flare(cx(), cy(), 200, CYAN, .25); tone(300, .3, 'sawtooth', .1, 2); noiseBurst(.2, .15, 2000); shake = Math.max(shake, 6);
}
function fireOrb() {
  const [bx, by] = beak(), [tx, ty] = lead(.25), a = Math.atan2(ty - by, tx - bx);
  hazards.push({ type: 'orb', x: bx, y: by, vx: Math.cos(a) * DOMAIN.spd, vy: Math.sin(a) * DOMAIN.spd, ang: a, life: 3, age: 0 });
  flare(bx, by, 110, CYAN, .18); tone(520, .18, 'sawtooth', .08, 1.8); noiseBurst(.18, .14, 2500); shake = Math.max(shake, 4);
}
function startRam() {
  const b = boss, [tx, ty] = lead(.22), dx = tx - cx(), dy = Math.max(ty - cy(), 90), L = Math.hypot(dx, dy);
  b.dvx = dx / L; b.dvy = dy / L; b.face = dx >= 0 ? 1 : -1;
  screech(); SFX.dash(); flare(cx(), cy(), 140, CYAN, .2);
  setBoss('dm_ram', 3);
}
function orbHit(h, box) {                                 // 雷羽彈是長條形：沿著方向取 3 個圓來判定
  for (const k of [-.3, 0, .3]) {
    const x = h.x + Math.cos(h.ang) * ORB.len * k, y = h.y + Math.sin(h.ang) * ORB.len * k, r = ORB.ht * .42;
    const nx = clamp(x, box.x, box.x + box.w), ny = clamp(y, box.y, box.y + box.h);
    if ((nx - x) ** 2 + (ny - y) ** 2 < r * r) return true;
  }
  return false;
}
function updateStorm(dt) {                                 // 雷暴：平台輪流帶電＋天上自己落雷
  const s = boss.storm;
  s.flash = Math.max(0, s.flash - dt * 3);
  s.zapT -= dt;
  if (s.zapT <= 0 && PLATS.length) {
    let i; do i = Math.floor(rand(0, PLATS.length)); while (PLATS.length > 1 && i === s.lastZap);
    const j = (i + 1 + Math.floor(rand(0, PLATS.length - 1))) % PLATS.length;   // 一次兩塊（不一樣的）
    for (const k of new Set([i, j])) hazards.push({ type: 'zap', i: k, warn: 1, act: 1.7 });
    s.lastZap = i; s.zapT = 3.6;
  }
  s.boltT -= dt;
  if (s.boltT <= 0) {
    const x = Math.random() < .5 ? clamp(pcx() + rand(-120, 120), 40, VW - 40) : rand(40, VW - 40);
    hazards.push({ type: 'bolt', x, warn: .9, wt: .9, act: .22 });
    s.boltT = rand(1.8, 2.8);
  }
}

// ---------------------------------------------------------------------
// 攻擊物
// ---------------------------------------------------------------------
function boltFloor(x) { return floorBelow(x, 0); }        // 落雷從天上劈下來，碰到第一個平台（或地面）就停
function hzBox(h) {
  if (h.type === 'feather') return { x: h.x - 9, y: h.y - 9, w: 18, h: 18 };
  if (h.type === 'bolt') return h.warn <= 0 && h.act > 0 ? { x: h.x - 24, y: -50, w: 48, h: boltFloor(h.x) + 50 } : null;
  if (h.type === 'gale') return { x: h.x - 22, y: h.y - 36, w: 44, h: 72 };
  if (h.type === 'zap') { const pl = PLATS[h.i]; return h.warn <= 0 && h.act > 0 ? { x: pl.x, y: pl.y - 6, w: pl.w, h: 10 } : null; }
  return null;
}
function segDist(px, py, x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1, t = clamp(((px - x0) * dx + (py - y0) * dy) / L2, 0, 1);
  return Math.hypot(px - (x0 + dx * t), py - (y0 + dy * t));
}
function updateHazards(dt) {
  const p = player;
  for (const h of hazards) {
    if (h.fx) { h.life -= dt; if (h.life <= 0) h.dead = true; continue; }
    if (h.type === 'chaser') {                               // 追蹤落雷：每 0.24 秒在主角腳下（預判一點點）放一道落雷
      h.t -= dt;
      if (h.t <= 0) { hazards.push({ type: 'bolt', x: clamp(lead(.15)[0], 30, VW - 30), warn: .5, wt: .5, act: .22 }); h.n--; h.t = h.every; tone(1500, .05, 'square', .03); }
      if (h.n <= 0) h.dead = true;
      continue;
    }
    if (h.type === 'gwave') {                                // 地走雷：沿著地面跑的電流牆（高 48，跳得過去）
      h.x += h.dir * DOMAIN.waveSpd * dt; h.life -= dt;
      if (Math.random() < dt * 40) spark(h.x, GROUND - rand(0, 40), 1, CYAN, 250, .6, -PI / 2 - h.dir * .5);
      if (h.life <= 0 || h.x < -60 || h.x > VW + 60) h.dead = true;
      if (hitBox(player, { x: h.x - 14, y: GROUND - 48, w: 28, h: 48 })) hurtPlayer(1, h.x);
      continue;
    }
    if (h.type === 'ball') {                                 // 雷環的小雷彈
      h.x += h.vx * dt; h.y += h.vy * dt; h.life -= dt;
      if (h.life <= 0 || h.x < -40 || h.x > VW + 40 || h.y < -60 || h.y > GROUND + 10) h.dead = true;
      const nx = clamp(h.x, player.x, player.x + player.w), ny = clamp(h.y, player.y, player.y + player.h);
      if (!h.dead && (nx - h.x) ** 2 + (ny - h.y) ** 2 < 11 * 11) { hurtPlayer(1, h.x); h.dead = true; }
      continue;
    }
    if (h.type === 'orb') {                                  // 雷羽彈：直線飛、身邊一直冒電
      h.x += h.vx * dt; h.y += h.vy * dt; h.life -= dt; h.age += dt;
      if (Math.random() < dt * 30) spark(h.x + rand(-20, 20), h.y + rand(-12, 12), 1, CYAN, 220, PI);
      if (h.y >= GROUND - 8) { h.dead = true; spark(h.x, GROUND, 14, CYAN, 600, .9, -PI / 2); flare(h.x, GROUND, 90, CYAN, .2); dust(h.x, GROUND, 4); }
      if (h.life <= 0 || h.x < -100 || h.x > VW + 100 || h.y < -100) h.dead = true;
      if (!h.dead && orbHit(h, player)) { hurtPlayer(1, h.x); h.dead = true; flare(h.x, h.y, 100, CYAN, .2); }
      continue;
    }
    if (h.type === 'feather') {
      h.x += h.vx * dt; h.y += h.vy * dt; h.life -= dt;
      if (Math.random() < dt * 25) parts.push({ x: h.x, y: h.y, vx: -h.vx * .1, vy: -h.vy * .1, life: .2, max: .2, c: GOLD, r: 1.5 });
      if (h.life <= 0 || h.x < -40 || h.x > VW + 40 || h.y > GROUND || h.y < -80) h.dead = true;
      if (PLATS.some(pl => h.x > pl.x && h.x < pl.x + pl.w && h.y > pl.y && h.y < pl.y + 16)) { h.dead = true; spark(h.x, h.y, 5, GOLD, 300, PI); }
    } else if (h.type === 'bolt') {
      if (h.warn > 0) {                                      // 預告：地上冒電火花
        h.warn -= dt;
        const fy = boltFloor(h.x);
        if (Math.random() < dt * 30) spark(h.x + rand(-14, 14), fy, 1, CYAN, 260, .5, -PI / 2);
        if (h.warn <= 0) {                                   // 劈下來
          const fy2 = boltFloor(h.x);
          bolt(h.x, -20, h.x, fy2, WHITE, 7, .32, 3); bolt(h.x + rand(-6, 6), -20, h.x, fy2, CYAN, 4, .28, 2);
          flare(h.x, fy2, 160, CYAN, .25); spark(h.x, fy2, 16, CYAN, 700, .9, -PI / 2); dust(h.x, fy2, 6);
          shake = Math.max(shake, 7); thunderSound(true);
          if (boss.storm) boss.storm.flash = 1;
        }
        continue;
      }
      h.act -= dt; if (h.act <= -.1) h.dead = true;
    } else if (h.type === 'gale') {
      h.x += h.vx * dt; h.life -= dt;
      if (Math.random() < dt * 30) parts.push({ x: h.x + rand(-20, 20), y: h.y + rand(-30, 30), vx: h.vx * .3, vy: 0, life: .25, max: .25, c: '220,235,255', r: 1.5 });
      if (h.life <= 0 || h.x < -80 || h.x > VW + 80) h.dead = true;
    } else if (h.type === 'zap') {
      const pl = PLATS[h.i];
      if (h.warn > 0) { h.warn -= dt; if (Math.random() < dt * 20) spark(rand(pl.x, pl.x + pl.w), pl.y, 1, CYAN, 200, .6, -PI / 2); continue; }
      h.act -= dt; if (h.act <= 0) h.dead = true;
      if (Math.random() < dt * 25) { const x0 = rand(pl.x, pl.x + pl.w); bolt(x0, pl.y - rand(10, 30), x0 + rand(-40, 40), pl.y, CYAN, 1.6, .08, 0); }
      if (p.ground && p.onPlat === pl) hurtPlayer(1, pl.x + pl.w / 2);
      continue;
    } else if (h.type === 'trail') {
      h.life -= dt; h.act -= dt; if (h.life <= 0) h.dead = true;
      if (h.act > 0 && nearD(segDist(pcx(), pcy(), h.x0, h.y0, h.x1, h.y1), 26)) hurtPlayer(1, h.x1);
      continue;
    }
    const box = hzBox(h);
    if (box && hitBox(player, box)) { hurtPlayer(1, h.x ?? cx()); if (h.type === 'feather') h.dead = true; }
  }
  hazards = hazards.filter(h => !h.dead);
}
function slashHazards(hb) {                               // 揮劍可以把羽毛打掉
  for (const h of hazards) if (h.type === 'feather' && !h.dead && overlap(hzBox(h), hb)) { h.dead = true; spark(h.x, h.y, 8, GOLD, 450, PI); tone(1700, .06, 'square', .04, .6); }
}
function onDamage(b) {                                    // 半血 → 雷霆領域
  if (b.hp <= b.maxHp / 2 && b.phase === 1) {
    b.phase = 2; b.gust = null;
    hazards = hazards.filter(h => h.fx);
    setBoss('domain_in', 1.6); screech(); thunderSound(true); SFX.roar();   // 拉進雷霆領域
  }
}

// ---------------------------------------------------------------------
// 畫：鳥
// ---------------------------------------------------------------------
// 一隻翅膀：肩膀 → 手肘（a1）→ 翅尖（a2），沿著骨頭長出一排羽毛，羽毛都往「後面」（尾巴那邊）長
function drawWing(sx, sy, a1, a2, glow, dark) {
  const L1 = 66, L2 = 92, ex = sx + Math.cos(a1) * L1, ey = sy + Math.sin(a1) * L1, tx = ex + Math.cos(a2) * L2, ty = ey + Math.sin(a2) * L2;
  const back = a => { const d = wrapA(PI - a); return a + .95 * Math.sign(d || 1); };   // 骨頭方向往尾巴那邊轉
  const pts = []; for (let i = 0; i <= 9; i++) { const t = i / 9; pts.push(t < .42 ? [sx + (ex - sx) * t / .42, sy + (ey - sy) * t / .42, a1] : [ex + (tx - ex) * (t - .42) / .58, ey + (ty - ey) * (t - .42) / .58, a2]); }
  // 羽毛（外面那層顏色深、尖端金色）
  for (let i = pts.length - 1; i >= 1; i--) {
    const [x, y, a] = pts[i], fa = back(a), len = 26 + i * 6.5;
    const fx2 = x + Math.cos(fa) * len, fy2 = y + Math.sin(fa) * len, nx = -Math.sin(fa) * 7, ny = Math.cos(fa) * 7;
    g.fillStyle = dark ? '#121734' : i % 2 ? '#1d2558' : '#232d6b';
    g.beginPath(); g.moveTo(x + nx, y + ny); g.quadraticCurveTo(fx2 + nx * .6, fy2 + ny * .6, fx2, fy2); g.quadraticCurveTo(fx2 - nx * .6, fy2 - ny * .6, x - nx, y - ny); g.closePath(); g.fill();
    if (!dark) { g.strokeStyle = `rgba(${glow > .1 ? CYAN : GOLD},${.35 + .5 * glow})`; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x + (fx2 - x) * .55, y + (fy2 - y) * .55); g.lineTo(fx2, fy2); g.stroke(); }
  }
  // 翅膀的骨架（覆羽）
  g.strokeStyle = dark ? '#161c40' : '#2c3880'; g.lineWidth = 16; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(sx, sy); g.lineTo(ex, ey); g.lineTo(tx, ty); g.stroke();
  if (!dark) { g.strokeStyle = `rgba(${GOLD},.85)`; g.lineWidth = 2.2; g.beginPath(); g.moveTo(sx, sy - 6); g.lineTo(ex, ey - 6); g.lineTo(tx, ty); g.stroke(); }
}
function drawBird(x, y, face, tilt, W, white, alpha) {
  g.save(); g.translate(x, y); g.scale(face, 1); g.rotate(tilt * face); g.globalAlpha = alpha;
  const glow = W.glow, P2 = boss.phase === 2;
  if (glow > .05 || P2) { const ag = g.createRadialGradient(0, -10, 10, 0, -10, 170); ag.addColorStop(0, `rgba(${CYAN},${.18 + .25 * glow})`); ag.addColorStop(1, `rgba(${CYAN},0)`); g.fillStyle = ag; g.fillRect(-170, -180, 340, 340); }
  // 後面那隻翅膀（暗一點、稍微錯開）
  drawWing(-4, -20, W.a1 + .12, W.a2 + .1, glow, true);
  // 尾羽
  for (let i = -1; i <= 1; i++) {
    g.fillStyle = white ? '#fff' : i ? '#1a2150' : '#222b66';
    g.beginPath(); g.moveTo(-44, -2 + i * 4); g.quadraticCurveTo(-90, i * 12, -122, i * 20 + 6); g.quadraticCurveTo(-92, i * 12 + 10, -40, 10 + i * 3); g.closePath(); g.fill();
    if (!white) { g.fillStyle = `rgb(${GOLD})`; g.beginPath(); g.moveTo(-122, i * 20 + 6); g.lineTo(-108, i * 18 + 2); g.lineTo(-110, i * 18 + 11); g.closePath(); g.fill(); }
  }
  // 爪子
  if (W.legs > .05) {
    g.strokeStyle = white ? '#fff' : '#c9a23a'; g.lineWidth = 4; g.lineCap = 'round';
    for (const o of [-6, 10]) {
      const lx = o, ly = 18, fx2 = o + 10 * W.legs, fy2 = 18 + 26 * W.legs;
      g.beginPath(); g.moveTo(lx, ly); g.lineTo(fx2, fy2); g.stroke();
      g.lineWidth = 2.4; for (const c of [-.6, 0, .6]) { g.beginPath(); g.moveTo(fx2, fy2); g.lineTo(fx2 + Math.cos(.9 + c) * 9, fy2 + Math.sin(.9 + c) * 9); g.stroke(); } g.lineWidth = 4;
    }
  }
  // 身體：深藍色，肚子比較淡，側面有金色的閃電紋
  const gr = g.createLinearGradient(0, -28, 0, 28); gr.addColorStop(0, white ? '#fff' : '#2a3578'); gr.addColorStop(.55, white ? '#fff' : '#1b2252'); gr.addColorStop(1, white ? '#fff' : '#6d7fc2');
  g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, 58, 27, 0, 0, TAU); g.fill();
  if (!white) {
    g.strokeStyle = `rgba(${P2 ? CYAN : GOLD},${.75 + .25 * Math.sin(boss.ph * 10)})`; g.lineWidth = 2.6; g.lineJoin = 'miter';
    g.beginPath(); g.moveTo(-34, -6); g.lineTo(-12, -14); g.lineTo(-4, -2); g.lineTo(18, -12); g.lineTo(26, 0); g.lineTo(42, -8); g.stroke();
  }
  // 頭：脖子往前、頭可以抬起來（head < 0 是仰頭）
  g.save(); g.translate(48, -14); g.rotate(W.head);
  if (!white) for (let i = 0; i < 3; i++) {               // 頭上往後的冠羽（閃電形）
    g.fillStyle = i === 1 ? `rgb(${CYAN})` : `rgb(${GOLD})`;
    g.beginPath(); g.moveTo(6, -14 + i * 3); g.lineTo(-22 - i * 6, -30 + i * 7); g.lineTo(-12 - i * 4, -20 + i * 6); g.lineTo(-30 - i * 8, -22 + i * 9); g.lineTo(2, -8 + i * 3); g.closePath(); g.fill();
  }
  g.fillStyle = white ? '#fff' : '#26306f'; g.beginPath(); g.ellipse(14, -4, 22, 17, -.15, 0, TAU); g.fill();
  g.fillStyle = white ? '#fff' : '#f2c94c'; g.beginPath(); g.moveTo(30, -10); g.quadraticCurveTo(52, -10, 56, 2); g.quadraticCurveTo(50, -2, 44, 0); g.lineTo(32, 4); g.closePath(); g.fill();   // 鉤狀的嘴
  if (!white) {
    g.fillStyle = `rgb(${CYAN})`; g.beginPath(); g.ellipse(22, -8, 4.5, 3.4, 0, 0, TAU); g.fill();   // 眼睛
    g.fillStyle = '#fff'; g.beginPath(); g.arc(23.5, -9, 1.5, 0, TAU); g.fill();
    g.strokeStyle = '#0d1030'; g.lineWidth = 2; g.beginPath(); g.moveTo(14, -14); g.lineTo(30, -11); g.stroke();   // 眉骨（看起來兇）
  }
  g.restore();
  // 前面那隻翅膀
  drawWing(4, -16, W.a1, W.a2, glow, false);
  g.restore();
}
function draw() {
  const b = boss, fade = b.st === 'dead' ? Math.max(0, b.t / 3) : 1;
  // 地上的影子（高度越高越小、越淡）
  const fy = floorBelow(cx(), b.y + b.h), hgt = Math.max(0, fy - (b.y + b.h)), k = clamp(1 - hgt / 600, .2, 1);
  g.fillStyle = `rgba(0,0,0,${.3 * k})`; g.beginPath(); g.ellipse(cx(), fy + 2, 70 * k, 9 * k, 0, 0, TAU); g.fill();
  drawBird(cx(), cy(), b.face, b.tilt, b.wp, b.flash > 0, b.alpha * fade);
  if (b.st === 'dm_ring_aim') {                           // 雷環：身體周圍聚出一顆大雷球
    const k = clamp(1 - b.t / b.tMax, 0, 1), r = 40 + 90 * k;
    const gr = g.createRadialGradient(cx(), cy(), 0, cx(), cy(), r); gr.addColorStop(0, `rgba(255,255,255,${.3 + .4 * k})`); gr.addColorStop(.5, `rgba(${CYAN},${.25 + .35 * k})`); gr.addColorStop(1, `rgba(${CYAN},0)`);
    g.fillStyle = gr; g.beginPath(); g.arc(cx(), cy(), r, 0, TAU); g.fill();
    g.strokeStyle = `rgba(${WHITE},${.6 * k})`; g.lineWidth = 2; g.beginPath(); g.arc(cx(), cy(), 150 - 90 * k, 0, TAU); g.stroke();   // 往內收的圈
  }
  if (b.st === 'dm_aim' || (b.st === 'dm_fire' && b.left > 0)) {   // 嘴前面聚出雷球（越來越大）
    const [bx, by] = beak(), k = b.st === 'dm_aim' ? 1 - b.t / b.tMax : 1 - b.t / DOMAIN.gap, r = 10 + 26 * clamp(k, 0, 1);
    const gr = g.createRadialGradient(bx, by, 0, bx, by, r * 1.8); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(.35, `rgba(${CYAN},.8)`); gr.addColorStop(1, `rgba(${CYAN},0)`);
    g.fillStyle = gr; g.beginPath(); g.arc(bx, by, r * 1.8, 0, TAU); g.fill();
  }
}

// ---------------------------------------------------------------------
// 畫：攻擊物
// ---------------------------------------------------------------------
function drawHazards() {
  for (const h of hazards) {
    const k = h.max ? clamp(h.life / h.max, 0, 1) : 1;
    if (h.type === 'gwave') {                              // 地走雷：一道貼地的電流牆
      const x = h.x, top = GROUND - 48;
      const gr = g.createLinearGradient(x - h.dir * 120, 0, x, 0); gr.addColorStop(0, `rgba(${CYAN},0)`); gr.addColorStop(1, `rgba(${CYAN},.45)`);
      g.fillStyle = gr; g.fillRect(Math.min(x, x - h.dir * 120), top + 10, 120, 38);
      g.strokeStyle = 'rgba(240,252,255,.95)'; g.lineWidth = 2.5; g.beginPath();
      for (let i = 0; i <= 8; i++) { const yy = GROUND - i * 6, xx = x + Math.sin(timer * 60 + i * 2.1) * 7; i ? g.lineTo(xx, yy) : g.moveTo(xx, yy); }
      g.stroke();
      g.fillStyle = `rgba(${CYAN},.35)`; g.beginPath(); g.ellipse(x, GROUND - 24, 22, 30, 0, 0, TAU); g.fill();
    } else if (h.type === 'ball') {                       // 小雷彈
      glowDot(h.x, h.y, 20, [[0, '255,255,255', .95], [.4, CYAN, .8], [1, CYAN, 0]]);   // 柔光：特效圖庫（js/fxatlas.js）
    } else if (h.type === 'orb') {                         // 雷羽彈：一根巨大的雷光羽刃（長 82、寬 38），後面拖著電光
      const grow = clamp(h.age / .08, .4, 1), L = ORB.len * grow, H = ORB.ht * grow;
      g.save(); g.translate(h.x, h.y); g.rotate(h.ang);
      const tr = g.createLinearGradient(-L * 1.9, 0, 0, 0); tr.addColorStop(0, `rgba(${CYAN},0)`); tr.addColorStop(1, `rgba(${CYAN},.45)`);
      g.fillStyle = tr; g.beginPath(); g.moveTo(-L * 1.9, 0); g.lineTo(-L * .2, -H * .45); g.lineTo(-L * .2, H * .45); g.closePath(); g.fill();   // 拖尾
      const gl = g.createRadialGradient(0, 0, 0, 0, 0, L * .75); gl.addColorStop(0, `rgba(${CYAN},.55)`); gl.addColorStop(1, `rgba(${CYAN},0)`);
      g.fillStyle = gl; g.beginPath(); g.ellipse(0, 0, L * .75, H * .9, 0, 0, TAU); g.fill();   // 外光
      g.fillStyle = `rgb(${CYAN})`; g.beginPath(); g.moveTo(L * .5, 0); g.quadraticCurveTo(L * .05, -H * .55, -L * .5, -H * .2); g.lineTo(-L * .35, 0); g.lineTo(-L * .5, H * .2); g.quadraticCurveTo(L * .05, H * .55, L * .5, 0); g.fill();   // 羽刃
      g.fillStyle = '#f4fdff'; g.beginPath(); g.moveTo(L * .44, 0); g.quadraticCurveTo(L * .05, -H * .26, -L * .3, -H * .06); g.lineTo(-L * .3, H * .06); g.quadraticCurveTo(L * .05, H * .26, L * .44, 0); g.fill();   // 白色核心
      g.strokeStyle = `rgba(${WHITE},.8)`; g.lineWidth = 1.4;                                  // 羽毛的紋路
      for (let i = 1; i <= 4; i++) { const x = L * (.35 - i * .17); g.beginPath(); g.moveTo(x, 0); g.lineTo(x - L * .12, -H * .32); g.moveTo(x, 0); g.lineTo(x - L * .12, H * .32); g.stroke(); }
      g.restore();
    } else if (h.type === 'feather') {                     // 金色的羽毛刃
      g.save(); g.translate(h.x, h.y); g.rotate(h.ang);
      g.fillStyle = `rgba(${GOLD},.3)`; g.beginPath(); g.moveTo(-40, 0); g.lineTo(-6, -5); g.lineTo(-6, 5); g.closePath(); g.fill();
      g.fillStyle = '#ffe28a'; g.beginPath(); g.moveTo(12, 0); g.quadraticCurveTo(0, -7, -14, -3); g.lineTo(-14, 3); g.quadraticCurveTo(0, 7, 12, 0); g.fill();
      g.strokeStyle = '#9a6a10'; g.lineWidth = 1; g.beginPath(); g.moveTo(-14, 0); g.lineTo(10, 0); g.stroke();
      g.restore();
    } else if (h.type === 'bolt') {
      const fy = boltFloor(h.x);
      if (h.warn > 0) {                                    // 預告：地面上一圈越來越亮的電光
        const a = clamp(1 - h.warn / h.wt, 0, 1);
        const gr = g.createRadialGradient(h.x, fy, 0, h.x, fy, 44 + 20 * a); gr.addColorStop(0, `rgba(${CYAN},${.15 + .5 * a})`); gr.addColorStop(1, `rgba(${CYAN},0)`);
        g.fillStyle = gr; g.fillRect(h.x - 70, fy - 70, 140, 80);
        g.fillStyle = `rgba(${WHITE},${.4 * a})`; g.beginPath(); g.ellipse(h.x, fy, 26 * a + 4, 4, 0, 0, TAU); g.fill();
      } else if (h.act > -.1) {                            // 劈下來的那一下：一道粗光柱
        const a = clamp((h.act + .1) / .32, 0, 1);
        g.fillStyle = `rgba(${CYAN},${.35 * a})`; g.fillRect(h.x - 26, -40, 52, fy + 40);
        g.fillStyle = `rgba(${WHITE},${.8 * a})`; g.fillRect(h.x - 7, -40, 14, fy + 40);
      }
    } else if (h.type === 'gale') {                        // 風刃：一團旋轉的白色弧線
      g.save(); g.translate(h.x, h.y); g.scale(Math.sign(h.vx), 1);
      for (let i = 0; i < 4; i++) {
        g.strokeStyle = `rgba(225,238,255,${.75 - i * .15})`; g.lineWidth = 4 - i * .7;
        g.beginPath(); g.arc(-i * 14, 0, 30 - i * 3, -1.3 + Math.sin(timer * 20 + i) * .1, 1.3); g.stroke();
      }
      g.restore();
    } else if (h.type === 'zap') {                         // 平台帶電：預告時一閃一閃，通電時整塊亮藍
      const pl = PLATS[h.i];
      const a = h.warn > 0 ? (Math.floor(timer * 10) % 2 ? .45 : .15) : .75 + .25 * Math.sin(timer * 40);
      g.fillStyle = `rgba(${CYAN},${a})`; g.fillRect(pl.x, pl.y - 4, pl.w, 20);
      if (h.warn <= 0) { g.fillStyle = `rgba(${WHITE},${a * .7})`; g.fillRect(pl.x, pl.y - 2, pl.w, 4); }
    } else if (h.type === 'trail') {                       // 俯衝留下的電流
      const a = clamp(h.act / .55, 0, 1) * .9 + .1 * k;
      g.strokeStyle = `rgba(${CYAN},${a * .5})`; g.lineWidth = 22; g.lineCap = 'round'; g.beginPath(); g.moveTo(h.x0, h.y0); g.lineTo(h.x1, h.y1); g.stroke();
      g.strokeStyle = `rgba(${WHITE},${a})`; g.lineWidth = 4; g.beginPath(); g.moveTo(h.x0, h.y0); g.lineTo(h.x1, h.y1); g.stroke();
      if (Math.random() < .5 && h.act > 0) { const t = Math.random(); bolt(h.x0 + (h.x1 - h.x0) * t, h.y0 + (h.y1 - h.y0) * t, h.x0 + (h.x1 - h.x0) * t + rand(-30, 30), h.y0 + (h.y1 - h.y0) * t + rand(-30, 30), CYAN, 1.4, .07, 0); }
    } else if (h.type === 'after') {                       // 俯衝的殘影
      g.save(); g.globalAlpha = k * .35; g.translate(h.x, h.y); g.scale(h.face, 1); g.rotate(h.tilt * h.face);
      g.fillStyle = `rgb(${CYAN})`; g.beginPath(); g.ellipse(0, 0, 58, 27, 0, 0, TAU); g.fill();
      g.restore();
    }
  }
}

// ---------------------------------------------------------------------
// 場景：暴風雨的山頂（背景、雨、平台）
// ---------------------------------------------------------------------
function paintBG(b) {
  let gr = b.createLinearGradient(0, 0, 0, VH);
  gr.addColorStop(0, '#0b0f24'); gr.addColorStop(.5, '#1b2347'); gr.addColorStop(1, '#2b3157');
  b.fillStyle = gr; b.fillRect(0, 0, VW, VH);
  // 一層層的雲
  for (let layer = 0; layer < 3; layer++) {
    b.fillStyle = ['rgba(40,48,92,.75)', 'rgba(30,36,74,.8)', 'rgba(22,27,58,.85)'][layer];
    for (let i = 0; i < 14; i++) { const x = rand(-100, VW + 100), y = 40 + layer * 70 + rand(-30, 30); b.beginPath(); b.ellipse(x, y, rand(120, 260), rand(30, 60), 0, 0, TAU); b.fill(); }
  }
  // 雲裡透出來的光
  gr = b.createRadialGradient(380, 120, 0, 380, 120, 300); gr.addColorStop(0, 'rgba(140,180,255,.18)'); gr.addColorStop(1, 'rgba(140,180,255,0)');
  b.fillStyle = gr; b.fillRect(0, 0, 800, 450);
  // 遠方尖尖的山（兩層）
  [['#1c2245', 520, 210], ['#151a38', 610, 150]].forEach(([c, base, amp], k) => {
    b.fillStyle = c; b.beginPath(); b.moveTo(0, VH);
    let x = 0; while (x <= VW) { b.lineTo(x, base - rand(.2, 1) * amp * (k ? .7 : 1)); x += rand(50, 120); b.lineTo(x, base - rand(0, .25) * amp); x += rand(30, 70); }
    b.lineTo(VW, VH); b.fill();
  });
  // 兩邊的石柱（山頂的遺跡）
  for (const side of [0, 1]) for (let i = 0; i < 3; i++) {
    const x = side ? VW - 30 - i * 26 : 30 + i * 26, top = 120 + i * 70 + rand(0, 40), w = 22 - i * 3;
    gr = b.createLinearGradient(x - w / 2, 0, x + w / 2, 0); gr.addColorStop(0, '#2a2f4e'); gr.addColorStop(.5, '#3b4268'); gr.addColorStop(1, '#22263f');
    b.fillStyle = gr; b.fillRect(x - w / 2, top, w, GROUND - top);
    b.fillStyle = 'rgba(255,214,90,.25)'; b.fillRect(x - w / 2, top + 30, w, 3);
  }
  // 地面：黑色的岩石
  gr = b.createLinearGradient(0, GROUND, 0, VH); gr.addColorStop(0, '#3a3f5c'); gr.addColorStop(1, '#1d2036');
  b.fillStyle = gr; b.fillRect(0, GROUND, VW, VH - GROUND);
  b.fillStyle = 'rgba(160,180,230,.5)'; b.fillRect(0, GROUND, VW, 2);
  for (let i = 0; i < 30; i++) { b.fillStyle = 'rgba(10,12,25,.35)'; b.beginPath(); b.ellipse(rand(0, VW), rand(GROUND + 10, VH), rand(20, 70), rand(2, 5), 0, 0, TAU); b.fill(); }
}
// 雨（純畫面效果，不影響遊戲）
const rain = Array.from({ length: 160 }, () => ({ x: rand(0, VW), y: rand(0, VH), s: rand(.5, 1) }));
let rainT = performance.now();
// 雷霆領域的畫面（純畫面效果）：旋轉的雷雲漩渦、正中間一隻巨大的眼睛、遠方一直打雷、帶電的地面
const farBolts = [];
function drawDomain(k, dt) {
  const b = boss, d = b.domain, fl = d ? d.flash : 0, rage = d && d.rage;
  g.save(); g.globalAlpha = k;
  let gr = g.createLinearGradient(0, 0, 0, VH);
  gr.addColorStop(0, '#03020a'); gr.addColorStop(.55, '#0c0820'); gr.addColorStop(1, '#170d33');
  g.fillStyle = gr; g.fillRect(-300, -300, VW + 600, VH + 600);
  if (fl > 0) { g.fillStyle = `rgba(150,170,255,${fl * .18})`; g.fillRect(-300, -300, VW + 600, VH + 600); }   // 遠雷把天空照亮
  // 漩渦：一圈圈扁扁的雲帶，越外圈轉越慢
  const vx = VW / 2, vy = 430;                              // 漩渦中心放在畫面正中間（手機畫面上方會被血條蓋住）
  for (let i = 0; i < 16; i++) {
    const r = 70 + i * 52, dir = i % 2 ? 1 : -1, st = timer * (.9 - i * .04) * dir + i * 1.7;
    g.strokeStyle = `rgba(${rage ? (i % 3 ? '150,50,90' : '200,70,80') : i % 3 ? '70,80,190' : '130,90,230'},${.08 + .05 * (i % 4) + fl * .08})`; g.lineWidth = 26 - i;   // 狂怒時變紅
    g.beginPath(); g.ellipse(vx, vy, r, r * .42, 0, st, st + 1.4 + (i % 3) * .5); g.stroke();
  }
  // 漩渦中間的巨眼：慢慢睜開、偶爾眨一下，瞳孔看著主角
  const open = clamp((DOMAIN.time - (d ? d.t : 0)) / 2, 0, 1) * (Math.sin(timer * .7) > .97 ? .15 : 1), ew = 170, eh = 62 * open;
  if (eh > 1) {
    g.fillStyle = 'rgba(10,8,30,.7)'; g.beginPath(); g.ellipse(vx, vy, ew + 14, eh + 12, 0, 0, TAU); g.fill();
    gr = g.createRadialGradient(vx, vy, 0, vx, vy, ew); gr.addColorStop(0, rage ? 'rgba(255,80,80,.4)' : `rgba(${CYAN},.32)`); gr.addColorStop(.6, rage ? 'rgba(160,30,60,.3)' : 'rgba(60,90,200,.22)'); gr.addColorStop(1, 'rgba(20,20,60,.15)');
    g.save(); g.beginPath(); g.ellipse(vx, vy, ew, eh, 0, 0, TAU); g.clip();
    g.fillStyle = gr; g.fillRect(vx - ew, vy - eh, ew * 2, eh * 2);
    const px = vx + clamp((player.x - vx) * .06, -60, 60), py = vy + clamp((player.y - vy) * .03, -12, 12);
    g.fillStyle = 'rgba(255,240,170,.45)'; g.beginPath(); g.ellipse(px, py, 16, eh * .95, 0, 0, TAU); g.fill();   // 金色豎瞳（淡一點，不要搶走雷羽彈的注意力）
    g.fillStyle = 'rgba(5,4,15,.95)'; g.beginPath(); g.ellipse(px, py, 5, eh * .85, 0, 0, TAU); g.fill();
    g.restore();
    g.strokeStyle = rage ? 'rgba(255,90,90,.6)' : `rgba(${CYAN},.5)`; g.lineWidth = 2; g.beginPath(); g.ellipse(vx, vy, ew, eh, 0, 0, TAU); g.stroke();
  }
  // 遠方的閃電（不會傷人）
  if (Math.random() < dt * 3.5) { const x = rand(0, VW), y1 = rand(200, 520); farBolts.push({ pts: makeBolt(x, -20, x + rand(-120, 120), y1, 60, 5), life: .25 }); }
  for (const fb of farBolts) {
    fb.life -= dt; const a = clamp(fb.life / .25, 0, 1);
    g.strokeStyle = `rgba(160,190,255,${a * .55})`; g.lineWidth = 2.5; g.beginPath(); fb.pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
  }
  for (let i = farBolts.length - 1; i >= 0; i--) if (farBolts[i].life <= 0) farBolts.splice(i, 1);
  // 地面：黑色、反光，表面爬著發光的電紋
  g.fillStyle = '#05040c'; g.fillRect(-300, GROUND, VW + 600, VH + 300);
  gr = g.createLinearGradient(0, GROUND, 0, GROUND + 60); gr.addColorStop(0, `rgba(${CYAN},${.18 + fl * .2})`); gr.addColorStop(1, `rgba(${CYAN},0)`);
  g.fillStyle = gr; g.fillRect(-300, GROUND, VW + 600, 60);
  g.strokeStyle = `rgba(${CYAN},${.35 + .25 * Math.sin(timer * 7)})`; g.lineWidth = 1.6; g.beginPath();
  for (let i = 0; i < 9; i++) { let x = (i * 173 + timer * 40) % (VW + 200) - 100; g.moveTo(x, GROUND + 3); for (let j = 0; j < 5; j++) { x += 18 + (i * 7 + j * 13) % 22; g.lineTo(x, GROUND + 3 + ((i + j) % 2 ? 6 : 0)); } }
  g.stroke();
  g.fillStyle = 'rgba(200,225,255,.9)'; g.fillRect(-300, GROUND, VW + 600, 2);
  g.restore();
}
// 蓋在最上面：四周壓暗的暗角＋畫面邊緣一直冒的電光；進出領域的白光；被拉進領域時往中間收的閃電圈
function drawFront() {
  const b = boss; if (!b) return;
  const W0 = -offX - 40, W1 = VW + offX + 40, H0 = -offY - 40, H1 = VH + 300;
  if (b.st === 'domain_in') {
    const k = 1 - b.t / b.tMax, r = 1000 * (1 - k) + 40, px = player.x + player.w / 2, py = player.y + player.h / 2;
    g.fillStyle = `rgba(3,2,10,${.55 * k})`; g.fillRect(W0, H0, W1 - W0, H1 - H0);
    g.strokeStyle = `rgba(${CYAN},${.4 + .5 * k})`; g.lineWidth = 3 + 6 * k; g.beginPath();
    for (let i = 0; i <= 48; i++) { const a = i / 48 * TAU, rr = r + Math.sin(i * 7 + timer * 40) * 14; const x = px + Math.cos(a) * rr, y = py + Math.sin(a) * rr; i ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
  }
  if (b.dk > 0) {
    const vg = g.createRadialGradient(VW / 2, VH / 2 - 60, 200, VW / 2, VH / 2 - 60, 900);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(2,1,8,${.75 * b.dk})`);
    g.fillStyle = vg; g.fillRect(W0, H0, W1 - W0, H1 - H0);
    if (b.domain && Math.random() < .35) {                 // 畫面邊緣的電光
      const side = Math.floor(rand(0, 3)), t = Math.random();
      const [x0, y0] = side === 0 ? [W0 + 30, H0 + 60 + t * (GROUND - H0)] : side === 1 ? [W1 - 30, H0 + 60 + t * (GROUND - H0)] : [W0 + t * (W1 - W0), Math.max(H0 + 40, 0)];
      bolt(x0, y0, x0 + rand(-80, 80), y0 + rand(-80, 80), CYAN, 1.6, .1, 1);
    }
  }
  if (b.dflash > 0) { g.fillStyle = `rgba(235,245,255,${b.dflash * .9})`; g.fillRect(W0, H0, W1 - W0, H1 - H0); }
}
function drawBack() {
  const b = boss, P2 = b && b.phase === 2, now = performance.now(), dt = Math.min(.05, (now - rainT) / 1000); rainT = now;
  if (b && b.dk > 0) drawDomain(b.dk, dt);
  if (P2 && !(b.dk > .99)) {                               // 雷暴：天色更暗＋閃電照亮整個天空
    g.fillStyle = 'rgba(5,6,20,.35)'; g.fillRect(-60, -60, VW + 120, VH + 120);
    const f = b.storm ? b.storm.flash : 0;
    if (f > 0) { g.fillStyle = `rgba(200,225,255,${f * .25})`; g.fillRect(-60, -60, VW + 120, VH + 120); }
  }
  const n = P2 ? rain.length : rain.length / 2, hv = b && b.domain ? 1.8 : 1;   // 領域裡是暴雨：更快、更長、斜得更厲害
  g.strokeStyle = `rgba(170,195,255,${hv > 1 ? .5 : .35})`; g.lineWidth = 1.2; g.beginPath();
  for (let i = 0; i < n; i++) {
    const r = rain[i];
    r.y += (700 + 500 * r.s) * dt * hv; r.x -= 160 * dt * hv * hv;
    if (r.y > GROUND) { r.y = rand(-40, 0); r.x = rand(0, VW + 400); }
    g.moveTo(r.x, r.y); g.lineTo(r.x + 6 * r.s * hv * hv, r.y - 22 * r.s * hv);
  }
  g.stroke();
}
function drawPlat(pl) {                                    // 石板平台：上面有發光的符文
  const gr = g.createLinearGradient(0, pl.y, 0, pl.y + 18); gr.addColorStop(0, '#6b7398'); gr.addColorStop(1, '#2c3150');
  g.fillStyle = gr; g.beginPath(); g.roundRect ? g.roundRect(pl.x, pl.y, pl.w, 18, 4) : g.rect(pl.x, pl.y, pl.w, 18); g.fill();
  g.fillStyle = 'rgba(200,215,255,.7)'; g.fillRect(pl.x + 4, pl.y, pl.w - 8, 2);
  g.fillStyle = 'rgba(255,214,90,.55)';
  for (let x = pl.x + 20; x < pl.x + pl.w - 14; x += 40) { g.beginPath(); g.moveTo(x, pl.y + 9); g.lineTo(x + 5, pl.y + 5); g.lineTo(x + 3, pl.y + 9); g.lineTo(x + 8, pl.y + 13); g.lineTo(x + 2, pl.y + 11); g.closePath(); g.fill(); }
  g.fillStyle = 'rgba(30,34,60,.9)';                       // 底下掉落的碎石
  for (let x = pl.x + 16; x < pl.x + pl.w - 10; x += 34) { const h = 6 + (x * 7 % 9); g.beginPath(); g.moveTo(x - 6, pl.y + 17); g.lineTo(x + 6, pl.y + 17); g.lineTo(x + 1, pl.y + 17 + h); g.fill(); }
}

BOSSES['thunder-hawk'] = {
  deflect: {                                                      // 黃光彈刀（js/deflect.js）：俯衝；雷霆領域裡的衝撞
    tele: b => (b.st === 'windup' && b.next === 'dive') || b.st === 'dm_ram_aim' ? b : null,
    atk: b => b.st === 'dive_go' || b.st === 'dm_ram' ? b : null,
    rest: b => setBoss(b.domain ? 'dm_land' : 'hover', b.domain ? .3 : .5)
  },
  name: '雷鷹・霹靂', name2: '雷鷹・霹靂・雷暴',
  create, update, updateHazards, draw, drawHazards, hzBox, onDamage, slashHazards,
  status: b => b.domain ? `雷霆領域${b.domain.rage ? '・狂怒' : ''} ${Math.max(0, b.domain.t).toFixed(1)}s` : (b.st === 'landed' || b.st === 'dm_land') ? '落地！' : b.st === 'spent' || b.st === 'dm_out' ? '力竭！' : '',
  drawFront,
  paintBG, drawBack, drawPlat, noSnow: true, band: ['#2a2d47', '#14162a'],
  hint: b => b.domain ? '提示：領域裡要一直動 —— 雷羽彈三發一組會重新瞄準；追蹤落雷會劈在你腳下；地上的電流和低空橫掃要跳過；雷環從縫隙鑽過去。牠衝撞落地會停一下，那時候打' : b.phase === 2 ? '提示：平台先閃藍光才會通電，看到就換位置；落雷打到平台會停，可以躲在平台底下' : '提示：它在空中時跳上平台打；俯衝落地後會停一下，那是最好的輸出時機；翅膀收起、眼睛一閃就是要俯衝了'
};
})();
