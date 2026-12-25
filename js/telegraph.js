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
  const dodge = typeof DODGE !== 'undefined' && DODGE;           // 躲避模式（沒有彈刀可以解）：前搖再長一點、最少 0.6 秒
  return Math.max(dodge ? .6 : TELE_MIN, t * (dodge ? 1.35 : TELE_STRETCH));
}
const teleK = e => clamp(1 - e.t / e.tMax, 0, 1);              // 0＝剛開始前搖 → 1＝馬上出手

// ---- 離屏畫布：只開「需要的那一塊」 ----
// 以前外輪廓、半透明角色、鏡子投影都先畫在「跟整個螢幕一樣大」的畫布上再貼回來。
// 手機螢幕的實際像素很多（例如 2745×1236＝340 萬像素），前搖外輪廓一幀要整張貼 10 次 → 非常卡。
// 現在只開物體周圍那一塊（通常是螢幕的 1/10～1/5），貼的像素少很多。
function offCanvas() { const c = document.createElement('canvas'); return { c, g: c.getContext('2d'), x: 0, y: 0, w: 0, h: 0 }; }
// box：世界座標的範圍（null＝整個螢幕）。M：世界 → 螢幕像素的轉換。成功的話 o.g 已經清空、設好轉換，可以直接畫
function offBegin(o, box, M) {
  let x0 = 0, y0 = 0, x1 = cv.width, y1 = cv.height;
  if (box) {
    const P = [[box.x, box.y], [box.x + box.w, box.y], [box.x, box.y + box.h], [box.x + box.w, box.y + box.h]].map(([x, y]) => [M.a * x + M.c * y + M.e, M.b * x + M.d * y + M.f]);
    x0 = Math.max(0, Math.floor(Math.min(...P.map(q => q[0])))); x1 = Math.min(cv.width, Math.ceil(Math.max(...P.map(q => q[0]))));
    y0 = Math.max(0, Math.floor(Math.min(...P.map(q => q[1])))); y1 = Math.min(cv.height, Math.ceil(Math.max(...P.map(q => q[1]))));
  }
  if (x1 - x0 < 2 || y1 - y0 < 2) return false;                 // 整塊都在螢幕外
  o.x = x0; o.y = y0; o.w = x1 - x0; o.h = y1 - y0;
  if (o.c.width < o.w || o.c.height < o.h) { o.c.width = Math.max(o.c.width, o.w + 64); o.c.height = Math.max(o.c.height, o.h + 64); }   // 只會變大，不會每幀重開
  o.g.setTransform(1, 0, 0, 1, 0, 0); o.g.globalAlpha = 1; o.g.globalCompositeOperation = 'source-over'; o.g.clearRect(0, 0, o.w, o.h);
  o.g.setTransform(M.a, M.b, M.c, M.d, M.e - x0, M.f - y0);
  return true;
}
function offPut(o, alpha = 1, dx = 0, dy = 0) {                 // 貼回主畫面（螢幕像素座標）
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = alpha; g.drawImage(o.c, 0, 0, o.w, o.h, o.x + dx, o.y + dy, o.w, o.h); g.restore();
}
function offTint(src, dst, col) {                               // dst＝src 的形狀塗成單色
  dst.x = src.x; dst.y = src.y; dst.w = src.w; dst.h = src.h;
  if (dst.c.width < src.w || dst.c.height < src.h) { dst.c.width = Math.max(dst.c.width, src.w + 64); dst.c.height = Math.max(dst.c.height, src.h + 64); }
  const G = dst.g; G.setTransform(1, 0, 0, 1, 0, 0); G.globalAlpha = 1;
  G.globalCompositeOperation = 'copy'; G.drawImage(src.c, 0, 0, src.w, src.h, 0, 0, src.w, src.h);
  G.globalCompositeOperation = 'source-atop'; G.fillStyle = col; G.fillRect(0, 0, src.w, src.h); G.globalCompositeOperation = 'source-over';
}
// 每隻 Boss 前搖時實際畫出去的範圍（量出來的，再多留一點）：[左, 上, 右, 下]；'full'＝那個狀態會畫到很遠（例如地上的衝撞路線）
const TELE_PAD = {
  'frost-golem': { pad: [200, 232, 200, 144], tele_charge: 'full' },
  'blade-demon': { pad: [300, 220, 300, 270] },
  'thunder-hawk': { pad: [250, 200, 250, 480] },
  'magma-scorpion': { pad: [215, 280, 215, 100], surface_warn: 'full' },
  'steam-golem': { pad: [150, 130, 150, 80] },
  'elder-tree': { pad: [320, 210, 320, 90] },
  'mirror-duke': { pad: [220, 180, 240, 160] },
  'ink-sage': { pad: [240, 220, 240, 120] },
};
function padBox(e, pad) { return { x: e.x - pad[0], y: e.y - pad[1], w: e.w + pad[0] + pad[2], h: e.h + pad[1] + pad[3] }; }
function teleBounds(b) {
  const T = TELE_PAD[LEVEL && LEVEL.boss] || {};
  if (T[b.st] === 'full') return null;
  return padBox(b, T.pad || [280, 240, 280, 220]);
}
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
    const sp = SPRA.radial([[0, '255,235,220', .8], [.15, '255,235,220', .8], [.4475, TELE_COL, .7], [1, TELE_COL, 0]]);   // 特效圖庫：柔光只畫一次（js/fxatlas.js）
    if (sp) { SPRA.put(sp, cx, cy, R * 2, R * 2, a); continue; }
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
//   紅色外輪廓＋身體發白光。判定不變，只是外觀
// 省效能（2026-12 改兩次）：以前是「Boss 畫在全解析度的離屏畫布 → 染紅 → 往 8 個方向各貼一次 → 貼本體 → 再染白貼一次」，
//   每一張都是 Boss 周圍一大塊（劍鬼約 660×640 遊戲像素，手機上約 200 萬個點），一幀貼 10 張大圖 → 手機會掉幀
// 現在：
//   A：Boss 的剪影，畫在「一半解析度」的小畫布（像素只有 1/4）
//   B：A 往 8 個方向疊成一圈、染紅（在小畫布上做）→ 放大貼到主畫面一次（外輪廓）
//   Boss 本體直接畫在主畫面（不再繞離屏畫布）
//   A 染白 → 放大貼一次（發白光；光本來就是柔的，半解析度看不出來）
const TELE_RES = .5;
const teleA = offCanvas(), teleB = offCanvas();
function teleSingle() { const b = boss; return isTele(b) && !b.moon && !b.pups && !b.dead; }
function smallFit(o, w, h) { if (o.c.width < w || o.c.height < h) { o.c.width = Math.max(o.c.width, w + 32); o.c.height = Math.max(o.c.height, h + 32); } const G = o.g; G.setTransform(1, 0, 0, 1, 0, 0); G.globalAlpha = 1; G.globalCompositeOperation = 'source-over'; G.clearRect(0, 0, w, h); return G; }
function drawBossTele() {                                     // 回傳 true＝已經畫好 Boss（game.js 就不用再畫）
  if (!teleSingle()) return false;
  const b = boss, k = teleK(b), M = g.getTransform(), S = TELE_RES, box = teleBounds(b);
  // A 的範圍（主畫面像素）→ 小畫布大小
  let x0 = 0, y0 = 0, x1 = cv.width, y1 = cv.height;            // box＝null（'full'）：整個螢幕
  if (box) {
    const P = [[box.x, box.y], [box.x + box.w, box.y], [box.x, box.y + box.h], [box.x + box.w, box.y + box.h]].map(([x, y]) => [M.a * x + M.c * y + M.e, M.b * x + M.d * y + M.f]);
    x0 = Math.max(0, Math.floor(Math.min(...P.map(q => q[0])))); x1 = Math.min(cv.width, Math.ceil(Math.max(...P.map(q => q[0]))));
    y0 = Math.max(0, Math.floor(Math.min(...P.map(q => q[1])))); y1 = Math.min(cv.height, Math.ceil(Math.max(...P.map(q => q[1]))));
  }
  if (x1 - x0 < 4 || y1 - y0 < 4) return false;                // Boss 整個在螢幕外：照平常畫
  const sw = Math.ceil((x1 - x0) * S), sh = Math.ceil((y1 - y0) * S);
  const GA = smallFit(teleA, sw, sh);
  GA.setTransform(M.a * S, M.b * S, M.c * S, M.d * S, (M.e - x0) * S, (M.f - y0) * S);
  const g0 = g, pl = parts.length, hz = hazards, hl = hazards.length; g = GA;
  try { const tr = teleTransform(); BD.draw(); if (tr) g.restore(); } finally { g = g0; }
  if (parts.length > pl) parts.length = pl; if (hazards === hz && hazards.length > hl) hazards.length = hl;   // 畫剪影時如果有順便丟特效，不要多出一份
  // 外輪廓：紅光，越接近出手越亮、越粗
  const r = (3 + 3 * k) * M.a * S, pad = Math.ceil(r) + 1, beat = .6 + .4 * Math.sin(timer * (10 + 24 * k));
  const GB = smallFit(teleB, sw + pad * 2, sh + pad * 2);
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; GB.drawImage(teleA.c, 0, 0, sw, sh, pad + Math.cos(a) * r, pad + Math.sin(a) * r, sw, sh); }
  GB.globalCompositeOperation = 'source-in'; GB.fillStyle = `rgb(${TELE_COL})`; GB.fillRect(0, 0, sw + pad * 2, sh + pad * 2); GB.globalCompositeOperation = 'source-over';
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = (.55 + .45 * k) * beat; g.drawImage(teleB.c, 0, 0, sw + pad * 2, sh + pad * 2, x0 - pad / S, y0 - pad / S, (sw + pad * 2) / S, (sh + pad * 2) / S);
  g.restore();
  // Boss 本體：直接畫在主畫面
  { const tr = teleTransform(); BD.draw(); if (tr) g.restore(); }
  // 身體發白光
  const fa = (.12 + .5 * k * k) * (.5 + .5 * Math.sin(timer * (10 + 26 * k)));
  if (fa > .03) {
    GA.setTransform(1, 0, 0, 1, 0, 0); GA.globalCompositeOperation = 'source-in'; GA.fillStyle = '#fff6ee'; GA.fillRect(0, 0, sw, sh); GA.globalCompositeOperation = 'source-over';
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = fa; g.drawImage(teleA.c, 0, 0, sw, sh, x0, y0, sw / S, sh / S); g.restore();
  }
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
const fadeO = offCanvas();
const PLAYER_PAD = [320, 220, 320, 140];                       // 角色加上武器、特效大概會畫到的範圍
const BODY_PAD = [170, 150, 170, 90];                           // 只有人＋武器（長槍、弓、蓄力光）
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
  // 殘影、劍的殘光本來就是半透明：直接畫（不用進離屏畫布）；離屏畫布只放「人＋武器」，範圍小很多
  const a0 = g.globalAlpha; g.globalAlpha = a0 * playerFade; drawPlayer('fx'); g.globalAlpha = a0;
  if (!offBegin(fadeO, padBox(player, BODY_PAD), g.getTransform())) { drawPlayer('body'); return; }
  const g0 = g; g = fadeO.g;
  try { drawPlayer('body'); } finally { g = g0; }
  offPut(fadeO, playerFade);
}
