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
//    ・Boss 外輪廓整圈發紅光（角色站在 Boss 身上也看得到 Boss 的外形）
//    ・出手的瞬間：衝擊波光圈＋往外射的光線＋一聲重音（「要打過來了」）
// 另外：角色和 Boss 疊在一起時，角色和揮劍特效會變半透明（看得到後面 Boss 的動作）
// 判定、傷害完全不變，只有前搖變長、變明顯
// =====================================================================
const TELE_RE = /^tele_(?!out$)|^windup$|_wind$|_aim$|_prep$|^th_mark$|^dm_cast$|^surface_warn$|^counter_in$|^dash_qi$/;
const TELE_MIN = .5, TELE_STRETCH = 1.15, TELE_COL = '255,80,60';
const isTele = e => !!(e && e.st && TELE_RE.test(e.st) && e.tMax > 0);
const NOT_RELEASE = /^(dead|stun|fall|fallen|roar|intro|spent|down|revive)/;   // 這些不是「出手」（被打斷、倒下、換階段）
function teleTime(st, t, e) {
  if (e && isTele(e) && !TELE_RE.test(st) && !NOT_RELEASE.test(st) && !e.dead && !e.fallen && state === 'play') teleRelease(e);   // 前搖結束＝出手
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

// Boss 前搖時的畫法（只有一隻 Boss 的關卡；雙子、傀儡師會連木偶一起畫，用身後的光表示就好）：
//   先把 Boss 畫在另一張畫布 A → 複製一張 B 塗成紅色 → B 往 8 個方向各偏一點畫在後面（＝外輪廓）
//   → 畫 A（Boss 本體）→ B 改塗白色、半透明疊上去（身體發白光）。判定不變，只是外觀
const teleA = document.createElement('canvas'), teleAG = teleA.getContext('2d');
const teleB = document.createElement('canvas'), teleBG = teleB.getContext('2d');
function teleSingle() { const b = boss; return isTele(b) && !b.moon && !b.pups && !b.dead; }
function drawBossTele() {                                     // 回傳 true＝已經畫好 Boss（game.js 就不用再畫）
  if (!teleSingle()) return false;
  const b = boss, k = teleK(b);
  for (const c of [teleA, teleB]) if (c.width !== cv.width || c.height !== cv.height) { c.width = cv.width; c.height = cv.height; }
  const M = g.getTransform();
  teleAG.setTransform(1, 0, 0, 1, 0, 0); teleAG.clearRect(0, 0, teleA.width, teleA.height); teleAG.setTransform(M);
  const g0 = g; g = teleAG;
  try { const tr = teleTransform(); BD.draw(); if (tr) g.restore(); } finally { g = g0; }
  const tint = col => { teleBG.setTransform(1, 0, 0, 1, 0, 0); teleBG.globalCompositeOperation = 'copy'; teleBG.drawImage(teleA, 0, 0);
    teleBG.globalCompositeOperation = 'source-atop'; teleBG.fillStyle = col; teleBG.fillRect(0, 0, teleB.width, teleB.height); teleBG.globalCompositeOperation = 'source-over'; };
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  // 外輪廓：紅光，越接近出手越亮、越粗
  tint(`rgb(${TELE_COL})`);
  const r = (3 + 3 * k) * M.a, beat = .6 + .4 * Math.sin(timer * (10 + 24 * k));
  g.globalAlpha = (.55 + .45 * k) * beat;
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.drawImage(teleB, Math.cos(a) * r, Math.sin(a) * r); }
  // Boss 本體
  g.globalAlpha = 1; g.drawImage(teleA, 0, 0);
  // 身體發白光
  const fa = (.12 + .5 * k * k) * (.5 + .5 * Math.sin(timer * (10 + 26 * k)));
  if (fa > .03) { tint('#fff6ee'); g.globalAlpha = fa; g.drawImage(teleB, 0, 0); }
  g.restore();
  return true;
}

// ---- 出手的瞬間：衝擊波光圈＋往外射的光線（不用亂數：錄影工具重播才會一模一樣）----
const teleFX = [];
function teleRelease(e) {
  const { cx, cy, r } = teleBox(e);
  teleFX.push({ x: cx, y: cy, r, t0: timer, face: e.face || 1 });
  if (teleFX.length > 8) teleFX.shift();
  shake = Math.max(shake, 5);
  if (typeof tone === 'function') { tone(180, .16, 'sawtooth', .06, -.5); tone(900, .1, 'triangle', .05, -.4); }
}
function drawTeleRelease() {
  for (let i = teleFX.length - 1; i >= 0; i--) {
    const f = teleFX[i], age = timer - f.t0, L = .38;
    if (age > L || age < 0) { teleFX.splice(i, 1); continue; }
    const k = age / L, e = 1 - (1 - k) * (1 - k);
    g.save(); g.globalCompositeOperation = 'lighter';
    // 中間一下強光
    if (age < .12) { const a = 1 - age / .12, gr = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 1.4);
      gr.addColorStop(0, `rgba(255,250,240,${a})`); gr.addColorStop(.5, `rgba(${TELE_COL},${a * .6})`); gr.addColorStop(1, `rgba(${TELE_COL},0)`);
      g.fillStyle = gr; g.beginPath(); g.arc(f.x, f.y, f.r * 1.4, 0, TAU); g.fill(); }
    // 兩圈衝擊波
    for (const [d, col] of [[0, '255,245,235'], [.06, TELE_COL]]) {
      const kk = clamp((age - d) / (L - d), 0, 1), R = f.r * (.9 + 2.4 * (1 - (1 - kk) * (1 - kk)));
      g.strokeStyle = `rgba(${col},${(1 - kk) * .9})`; g.lineWidth = 2 + 9 * (1 - kk);
      g.beginPath(); g.arc(f.x, f.y, R, 0, TAU); g.stroke();
    }
    // 往外射的光線（面向的那邊比較長）
    g.strokeStyle = `rgba(255,235,220,${(1 - k) * .9})`; g.lineCap = 'round';
    for (let j = 0; j < 14; j++) {
      const a = j / 14 * TAU + .2, front = Math.cos(a) * f.face > 0 ? 1.5 : 1;
      const r0 = f.r * (.8 + 1.6 * e) * front, r1 = r0 + f.r * (.8 - .6 * k) * front;
      g.lineWidth = 3 * (1 - k) + 1;
      g.beginPath(); g.moveTo(f.x + Math.cos(a) * r0, f.y + Math.sin(a) * r0); g.lineTo(f.x + Math.cos(a) * r1, f.y + Math.sin(a) * r1); g.stroke();
    }
    g.restore();
  }
}

// ---- 角色和 Boss 疊在一起：角色變半透明（另外畫在一張畫布上，再整張半透明貼回去）----
let playerFade = 1, fadeLast = 0;
const fadeCv = document.createElement('canvas'), fadeG = fadeCv.getContext('2d');
function updatePlayerFade() {
  const now = performance.now(), dt = Math.min(.1, (now - fadeLast) / 1000); fadeLast = now;
  const p = player; let over = false;
  if (p && boss && state !== 'title') {
    const a = { x: p.x - 14, y: p.y - 14, w: p.w + 28, h: p.h + 28 };
    over = teleActors().some(e => !e.dead && !e.fallen && e.w > 0 && overlap(a, e));
  }
  playerFade += ((over ? .4 : 1) - playerFade) * Math.min(1, dt * 12);   // 慢慢變淡／變回來（約 0.1 秒）
}
function drawPlayerFaded() {
  if (playerFade > .98) { drawPlayer(); return; }
  if (fadeCv.width !== cv.width || fadeCv.height !== cv.height) { fadeCv.width = cv.width; fadeCv.height = cv.height; }
  const M = g.getTransform();
  fadeG.setTransform(1, 0, 0, 1, 0, 0); fadeG.clearRect(0, 0, fadeCv.width, fadeCv.height); fadeG.setTransform(M);
  const g0 = g; g = fadeG;
  try { drawPlayer(); } finally { g = g0; }
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = playerFade; g.drawImage(fadeCv, 0, 0); g.restore();
}
