// =====================================================================
// 黃光彈刀＋力竭（所有 Boss 共用）
//
// 每隻 Boss 有 1～2 招近身招式可以彈刀（Boss 檔案的 deflect 設定）：
//   ・前搖快結束時（離出手剩 0.38 秒）Boss 身上「瞬間」爆出一團黃光、響一聲「鏘」→ 看到就準備按普攻
//   ・攻擊打到你的那一刻，如果你在 0.25 秒內按過普攻 → 彈刀：不扣血、Boss 扣 4% 血、力竭 3 秒（不能動、任你打）
//   ・按太早（0.25 秒內沒打到你）＝彈空：0.35 秒內再按不算彈刀（防止一直狂按）
//   ・只有黃光亮著的時候按，彈空才會有懲罰；平常按普攻打 Boss 不受影響
// 「在判定範圍內」：攻擊真的打到你才算，所以站在攻擊範圍外按是彈不到的（那就單純躲掉）
//
// Boss 檔案的設定（BD.deflect）：
//   tele(b)：現在是不是「會亮黃光的前搖」→ 回傳那個出招的身體（Boss 本體、木偶…），不是就回傳 null
//   atk(b) ：現在是不是「可以被彈的攻擊」→ 同上
//   rest(b, e)：彈刀成功後把出招的身體收回來（取消這一招），Boss 接著力竭 3 秒
//   也可以用 dfl({ tele: [狀態…], atk: [狀態…], rest: '狀態' }) 直接用狀態名字設定
// =====================================================================
const DEFLECT = { warn: .38, win: .25, lock: .35, dmg: .04, stun: 3 };
const YEL = '255,214,64', YEL2 = '255,246,190';
let yelE = null, yelT0 = -9;                             // 現在亮黃光的身體、亮起來的時間

// 用狀態名字設定（大部分 Boss 都是這樣）：只看 Boss 本體
function dfl(o) {
  const T = new Set(o.tele || []), A = new Set(o.atk || []);
  return {
    tele: b => (T.has(b.st) && (!o.next || o.next.includes(b.next)) ? b : null),
    atk: b => (A.has(b.st) ? b : null),
    rest: o.rest === undefined ? (b => setBoss('idle', .5)) : typeof o.rest === 'function' ? o.rest : (b => setBoss(o.rest, .5))
  };
}
const dfOn = () => !(typeof DODGE !== 'undefined' && DODGE) && !!(BD && BD.deflect && boss && state === 'play' && !(BD.deflect.off && BD.deflect.off(boss)));

// 每一格：看要不要亮黃光
function updateDeflect(dt) {
  if (!dfOn() || boss.exhaust > 0) { yelE = null; return; }
  const D = BD.deflect, te = D.tele(boss), ae = D.atk(boss);
  if (te) {
    if (te.t <= DEFLECT.warn) { if (yelE !== te) { yelE = te; yelT0 = timer; yelSound(); } }   // 前搖剩 0.38 秒：亮
    else yelE = null;                                                                          // 前搖剛開始：還沒亮
  } else if (ae) {
    if (!yelE) { yelE = ae; yelT0 = timer; yelSound(); }   // 出手了：黃光留到這一招結束（沒經過前搖就出手的也補亮）
  } else yelE = null;
}
function yelSound() {
  if (typeof tone !== 'function') return;
  tone(2400, .12, 'square', .045, -.3); tone(3200, .18, 'sine', .05, -.2);   // 「鏘」：跟前搖的「叮」不一樣，比較尖、比較亮
}
const yelOn = () => !!yelE;

// 按普攻：記下來（0.25 秒內被打到就是彈刀）
function deflectPress(p) {
  if (p.dfLock > 0) return;
  p.dfT = DEFLECT.win; p.dfYel = yelOn();
}
function deflectTick(p, dt) {
  p.dfLock = (p.dfLock || 0) - dt;
  if (p.dfT > 0) { p.dfT -= dt; if (p.dfT <= 0 && p.dfYel) { p.dfLock = DEFLECT.lock; p.dfYel = false; } }   // 黃光時按了卻沒彈到＝彈空
}

// hurtPlayer 一開頭問：這一下能不能彈掉
function tryDeflect(dmg, fromX) {
  const p = player;
  if (!dfOn() || !(p.dfT > 0) || boss.exhaust > 0) return false;
  const te = BD.deflect.tele(boss), e = BD.deflect.atk(boss) || (te && te.t <= DEFLECT.warn ? te : null);   // 剛好在出手那一格打到也算
  if (!e) return false;
  p.dfT = 0; p.dfYel = false; p.dfLock = 0;
  // 火花在角色和攻擊之間
  const px = p.x + p.w / 2, py = p.y + p.h * .42, ex = e.x + e.w / 2;
  const x = clamp(fromX ?? ex, Math.min(px, ex), Math.max(px, ex)) * .5 + px * .5, y = py;
  p.atk = null; p.inv = Math.max(p.inv, .45); p.hurtT = 0; p.vx = (px < ex ? -1 : 1) * 260;
  hitstop = .14; shake = Math.max(shake, 12); flash = Math.max(flash, .18);
  flare(x, y, 230, YEL, .35); flare(x, y, 110, '255,255,255', .22); spark(x, y, 34, YEL2, 1100, PI);
  for (let i = 0; i < 3; i++) ring(x, y, i ? YEL : '255,255,255', i * .06);
  texts.push({ x, y: p.y - 22, t: 1.1, m: 1.1, s: '彈刀！', col: YEL, big: true });
  if (typeof tone === 'function') { tone(2900, .16, 'square', .07, -.5); tone(1700, .3, 'triangle', .08, -.3); }
  if (typeof noiseBurst === 'function') noiseBurst(.12, .14, 5200);
  // Boss：取消這一招 → 扣 4% 血 → 力竭 3 秒
  BD.deflect.rest(boss, e);
  boss.vx = 0; if (e !== boss) e.vx = 0;
  yelE = null;
  const d = Math.max(1, Math.round(boss.maxHp * DEFLECT.dmg));
  hitTarget(boss, d, { x: boss.x + boss.w / 2 - 10, y: boss.y + boss.h * .4, w: 20, h: 20 }, true);
  if (state === 'play' && boss.hp > 0) boss.exhaust = boss.exMax = DEFLECT.stun;
  if (TH().onDeflect) TH().onDeflect(e);                   // 角色自己的彈刀效果（岩鐵：全畫面震波）
  return true;
}

// ---- 畫 ----
function drawDeflect() {
  if (!boss) return;
  if (yelE) {                                              // 黃光：頭頂上方爆出一顆黃色四角星（亮起的瞬間最大、還有一圈往外擴散的光），之後一閃一閃到這招結束
    const e = yelE, x = e.x + e.w / 2, y = Math.max(46, e.y - 30), age = timer - yelT0;
    g.save(); g.globalCompositeOperation = 'lighter';
    if (age < .32) {
      const k = age / .32, r = 60 + 150 * (1 - (1 - k) * (1 - k)), a = 1 - k;
      const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${YEL2},${.85 * a})`); gr.addColorStop(.4, `rgba(${YEL},${.5 * a})`); gr.addColorStop(1, `rgba(${YEL},0)`);
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
      g.strokeStyle = `rgba(${YEL},${a})`; g.lineWidth = 5 * a + 1; g.beginPath(); g.arc(x, y, r * .85, 0, TAU); g.stroke();
    }
    const gl = g.createRadialGradient(x, y, 0, x, y, 70); gl.addColorStop(0, `rgba(${YEL},.6)`); gl.addColorStop(1, `rgba(${YEL},0)`);
    g.fillStyle = gl; g.beginPath(); g.arc(x, y, 70, 0, TAU); g.fill();
    g.globalCompositeOperation = 'source-over';
    const pulse = .85 + .15 * Math.sin(timer * 40), s = (age < .14 ? 1.7 - age * 5 : 1) * pulse;
    g.lineJoin = 'round'; g.strokeStyle = 'rgba(70,40,0,.85)'; g.lineWidth = 3;
    star4(x, y, 44 * s, 9 * s, 'rgb(255,206,40)', 0, true);         // 實心黃星＋深色描邊：再亮的背景也看得到
    star4(x, y, 20 * s, 5 * s, 'rgb(255,250,215)', 0);
    g.restore();
  }
  if (boss.exhaust > 0) {                                  // 力竭：頭上三顆星星繞圈＋一圈慢慢縮短的黃色計時環
    const b = boss, x = b.x + b.w / 2, y = Math.max(40, b.y - 26), k = boss.exhaust / (boss.exMax || 1);
    g.save();
    for (let i = 0; i < 3; i++) {
      const a = timer * 4 + i * TAU / 3, sx = x + Math.cos(a) * 34, sy = y + Math.sin(a) * 9;
      g.globalCompositeOperation = 'lighter'; star4(sx, sy, 11, 3, `rgba(${YEL2},.95)`);
    }
    g.globalCompositeOperation = 'source-over';
    g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 6; g.beginPath(); g.arc(x, y - 28, 13, 0, TAU); g.stroke();
    g.strokeStyle = `rgba(${YEL},.95)`; g.lineWidth = 4; g.beginPath(); g.arc(x, y - 28, 13, -PI / 2, -PI / 2 + TAU * k); g.stroke();
    g.restore();
  }
}
function star4(x, y, L, w, col, rot = 0, outline = false) {  // 四角星（十字光芒）
  g.fillStyle = col; g.beginPath();
  for (let i = 0; i < 8; i++) { const a = rot + i * PI / 4, r = i % 2 ? w : L; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
  g.closePath(); if (outline) g.stroke(); g.fill();
}
