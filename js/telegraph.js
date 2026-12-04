// =====================================================================
// 前搖（所有 Boss 共用）：出招前一定有「很明顯」的預備動作
//
// 1. 哪些狀態是前搖：照狀態名字判斷（各 Boss 的前搖都叫 tele_xxx、windup、xxx_wind、xxx_aim…）
// 2. 時間：前搖拉長 15%，而且最少 0.5 秒（setBoss／雙子的 setQ／木偶的 setP 都會經過 teleTime）
// 3. 畫面（不用文字、不用輔助線，只靠動作和光）：
//    ・身體往後仰、往下蹲（蓄力的樣子），越接近出手越明顯
//    ・身體一閃一閃發白光，越接近出手閃越快、越亮（只有一隻 Boss 的關卡；雙子、木偶看身後的光）
//    ・身後一團紅光，越接近出手閃得越快
//    ・剛開始前搖：身上閃一下亮光（「叮」一聲）
//    ・出手前 0.15 秒：一圈光環往身上收 → 看到光環收起來就是「要打了」
// 判定、傷害完全不變，只有前搖變長、變明顯
// =====================================================================
const TELE_RE = /^tele_(?!out$)|^windup$|_wind$|_aim$|_prep$|^th_mark$|^dm_cast$|^surface_warn$|^counter_in$|^dash_qi$/;
const TELE_MIN = .5, TELE_STRETCH = 1.15, TELE_COL = '255,80,60';
const isTele = e => !!(e && e.st && TELE_RE.test(e.st) && e.tMax > 0);
function teleTime(st, t) {
  if (!TELE_RE.test(st)) return t;
  if (typeof tone === 'function' && state === 'play') tone(1250, .09, 'triangle', .045, .5);   // 前搖開始：短短一聲「叮」
  return Math.max(TELE_MIN, t * TELE_STRETCH);
}
const teleK = e => clamp(1 - e.t / e.tMax, 0, 1);              // 0＝剛開始前搖 → 1＝馬上出手
function teleActors() {                                       // 會出招的東西：Boss、雙子的夜、傀儡師的木偶
  if (!boss) return [];
  const a = [boss];
  if (boss.moon) a.push(boss.moon);
  if (boss.pups) for (const q of boss.pups) if (q.st !== 'down') a.push(q);
  return a;
}
const teleBox = e => ({ cx: e.x + e.w / 2, cy: e.y + e.h / 2, r: Math.max(e.w, e.h) * .75 });

// Boss 身後的紅光（畫在 Boss 前面）
function drawTeleBack() {
  for (const e of teleActors()) {
    if (!isTele(e) || e.dead || e.fallen) continue;
    const k = teleK(e), { cx, cy, r } = teleBox(e);
    const beat = .55 + .45 * Math.sin(timer * (8 + 22 * k));    // 越接近出手閃越快
    const R = r * (1.2 + .6 * k), a = (.3 + .5 * k) * beat;
    const gr = g.createRadialGradient(cx, cy, R * .15, cx, cy, R);
    gr.addColorStop(0, `rgba(255,235,220,${a * .8})`); gr.addColorStop(.35, `rgba(${TELE_COL},${a * .7})`); gr.addColorStop(1, `rgba(${TELE_COL},0)`);
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.fill();
  }
}
// 開始的閃光、出手前收起來的光環（畫在 Boss 後面＝蓋在 Boss 上）
function drawTeleFront() {
  for (const e of teleActors()) {
    if (!isTele(e) || e.dead || e.fallen) continue;
    const k = teleK(e), el = e.tMax - e.t, { cx, cy, r } = teleBox(e);
    if (el < .22) {                                             // 剛開始：十字閃光
      const f = 1 - el / .22, s = r * (.5 + .7 * f), y = e.y + Math.min(30, e.h * .25);
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = f;
      g.fillStyle = '#fff';
      g.beginPath(); g.moveTo(cx - s, y); g.lineTo(cx, y - 4); g.lineTo(cx + s, y); g.lineTo(cx, y + 4); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(cx, y - s * .7); g.lineTo(cx + 4, y); g.lineTo(cx, y + s * .7); g.lineTo(cx - 4, y); g.closePath(); g.fill();
      g.restore();
    }
    if (e.t < .15) {                                            // 快出手：光環往身上收
      const f = 1 - e.t / .15, R = r * (2.2 - 1.6 * f);
      g.strokeStyle = `rgba(255,240,230,${.35 + .6 * f})`; g.lineWidth = 2 + 5 * f;
      g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke();
    }
  }
}
// 蓄力的姿勢：Boss 往後仰、往下蹲（只套在「一隻 Boss」的關卡；雙子、傀儡師會一起畫木偶，改用光表現就好）
function teleTransform() {
  const b = boss;
  if (!isTele(b) || b.moon || b.pups || b.dead) return false;
  const k = teleK(b), ease = k * k * (3 - 2 * k);
  const ground = b.y + b.h >= GROUND - 4;
  const px = b.x + b.w / 2, py = ground ? b.y + b.h : b.y + b.h / 2;
  const back = -(b.face || 1);                                  // 往「面向的反方向」拉
  g.save(); g.translate(px, py);
  g.rotate(back * .07 * ease);
  g.scale(1 + .05 * ease, 1 - .08 * ease);
  g.translate(-px + back * 10 * ease, -py);
  return true;
}

// 身體發白光：把 Boss 再畫一次到另一張畫布、整個塗成白色，再半透明疊上去（判定不變，只是外觀）
const teleCv = document.createElement('canvas'), teleG = teleCv.getContext('2d');
function drawTeleFlash() {
  const b = boss;
  if (!isTele(b) || b.moon || b.pups || b.dead) return;
  const k = teleK(b), a = (.12 + .5 * k * k) * (.5 + .5 * Math.sin(timer * (10 + 26 * k)));
  if (a < .03) return;
  if (teleCv.width !== cv.width || teleCv.height !== cv.height) { teleCv.width = cv.width; teleCv.height = cv.height; }
  teleG.setTransform(1, 0, 0, 1, 0, 0); teleG.clearRect(0, 0, teleCv.width, teleCv.height);
  teleG.setTransform(g.getTransform());
  const g0 = g; g = teleG;                                      // 暫時讓 Boss 畫在另一張畫布上
  try { const tr = teleTransform(); BD.draw(); if (tr) g.restore(); } finally { g = g0; }
  teleG.setTransform(1, 0, 0, 1, 0, 0); teleG.globalCompositeOperation = 'source-atop';
  teleG.fillStyle = '#fff6ee'; teleG.fillRect(0, 0, teleCv.width, teleCv.height); teleG.globalCompositeOperation = 'source-over';
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = a; g.drawImage(teleCv, 0, 0); g.restore();
}
