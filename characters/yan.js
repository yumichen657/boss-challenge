// =====================================================================
// 角色：玄燕（刺客・雙匕首）　難度高：血量只有 4 格
// 黑紫色配銀色；特效風格「影」（js/charfx.js 的 shadow）
//
// 核心玩法（「撿匕首」循環）：
//   技能「穿影」：往瞄準的方向衝刺突刺，可以穿過 Boss；刺中 → Boss 前面、後面各插一把匕首
//   撿到匕首：① 下一下普攻變成「影突」（往前衝的強力突刺，3 點）② 技能冷卻立刻歸零 ③ 回 1/3 格血
//   → 理想的一輪：穿影穿過 Boss → 撿背後的匕首 → 影突 → 穿影穿回來 → 撿前面的匕首 → ……
//   匕首插在地上 4 秒就消失；沒撿到，技能就要等滿 5 秒冷卻，傷害立刻掉下來
// 普攻：雙匕首快速四段（1 → 1 → 1＋1 → 突進 2）
// 奧義「燕影決鬥」：衝到 Boss 身邊開始 8 秒決鬥；決鬥中普攻打中 Boss 也會掉匕首（每 0.7 秒最多一把）
//   決鬥結束：瞬移到 Boss 背後「千刃終幕」，傷害＝4＋決鬥中撿到的匕首數（最多 ＋8）
// =====================================================================
(() => {
const MAIN = '139,92,246', DEEP = '46,16,101', LIGHT = '221,214,254', SILVER = '226,232,240', WHITE = '255,255,255';
const YSK = { cd: 5, cap: 1, range: 400, ahead: 300, spd: 2600, through: 110, dmg: 3 };
const DAG = { life: 4.2, heal: 1 / 3, max: 4, empMax: 2, side: 120, fly: .26 };   // side：插在 Boss 邊緣外面多遠（穿過去之後要再走一小段才撿得到）
const DUEL = { time: 8, dropCd: .7, base: 4, maxBonus: 8 };

// ---- 姿勢：雙匕首（前手正握、後手反握）----
Object.assign(POSES, {
  ycast: pose({ hx: 6, hy: -22, t: PI - .7, aU: 1.6, aL: 1.6, sw: 1.6, bU: -1.4, bL: -1.6, lT: 1.1, lS: .4, rT: -1.0, rS: -1.2 }),   // 穿影：整個人壓低往前衝
  ye1: pose({ hx: -4, hy: -24, t: PI + .1, aU: -1.2, aL: -1.4, sw: -1.5, bU: 1.0, bL: 1.3, lT: .6, lS: .1, rT: -.6, rS: -.5 }),     // 影突：往後收
  ye2: pose({ hx: 16, hy: -18, t: PI - .8, aU: 1.57, aL: 1.57, sw: 1.57, bU: -1.6, bL: -1.8, lT: 1.3, lS: .6, rT: -1.3, rS: -1.5 }) // 影突：刺出去
});
const YATKS = {
  n1: { keys: [[.06, 'n1a', 'io'], [.11, 'n1b', 'out'], [.24, 'n1c', 'io']], hits: [[.06, .11, 1, 100, -34, 96]], lunge: [.06, .11, 300], cancel: .14, next: 'n2' },
  n2: { keys: [[.06, 'n2a', 'io'], [.11, 'n2b', 'out'], [.24, 'n2c', 'io']], hits: [[.06, .11, 1, 95, -64, 124]], lunge: [.06, .11, 220], cancel: .14, next: 'n3' },
  n3: { keys: [[.05, 'n3a', 'io'], [.09, 'n3b', 'out'], [.13, 'n3b', 'lin'], [.18, 'n3c', 'out'], [.32, 'n3c', 'io']],
        hits: [[.05, .09, 1, 100, -26, 80], [.13, .18, 1, 110, -26, 80]], lunge: [.13, .18, 380], cancel: .2, next: 'n4' },
  n4: { keys: [[.08, 'n4a', 'io'], [.18, 'n4a', 'lin'], [.23, 'n4b', 'out'], [.46, 'n4c', 'io']], hits: [[.18, .24, 2, 140, -12, 60]],
        lunge: [.18, .23, 1300], cancel: .36, next: null, heavy: true, charge: [.06, .18] },
  air: { keys: [[.05, 'aira', 'io'], [.11, 'airb', 'out'], [.26, 'airb', 'io']], hits: [[.05, .11, 1, 105, -30, 100]], cancel: .24, next: null },
  emp: { keys: [[.05, 'ye1', 'io'], [.1, 'ye2', 'out'], [.3, 'ye2', 'io']], hits: [[.06, .13, 3, 150, -20, 70]], lunge: [.05, .12, 1500], cancel: .22, next: 'n1', heavy: true },   // 影突（撿匕首之後的下一下普攻）
  cast: { keys: [[.04, 'ycast', 'out'], [.18, 'ycast', 'io']], hits: [], cancel: .18, next: null }
};
function atkSfx(id) { noiseBurst(.05, .1, 4200); tone(id === 'emp' ? 380 : 760, .05, 'triangle', .035, 2); }

// ---- 雙匕首的畫法 ----
function knife(x, y, dx, dy, L, col, normal) {                 // 從 (x, y) 往 (dx, dy) 方向的一把匕首
  const nx = -dy, ny = dx;
  g.fillStyle = normal ? '#2a2236' : col; g.beginPath(); g.arc(x - dx * 3, y - dy * 3, 2, 0, TAU); g.fill();   // 柄頭
  g.strokeStyle = normal ? `rgb(${MAIN})` : col; g.lineWidth = 2; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x + nx * 3.5, y + ny * 3.5); g.lineTo(x - nx * 3.5, y - ny * 3.5); g.stroke();   // 護手（紫色）
  g.fillStyle = normal ? `rgb(${SILVER})` : col; g.beginPath();   // 刀身：微微彎的單刃
  g.moveTo(x + nx * 2, y + ny * 2); g.quadraticCurveTo(x + dx * L * .6 + nx * 2.6, y + dy * L * .6 + ny * 2.6, x + dx * L, y + dy * L);
  g.lineTo(x - nx * 1.6, y - ny * 1.6); g.closePath(); g.fill();
  if (normal) { g.strokeStyle = `rgba(${MAIN},.8)`; g.lineWidth = .8; g.beginPath(); g.moveTo(x + dx * 3, y + dy * 3); g.lineTo(x + dx * L * .8, y + dy * L * .8); g.stroke(); }
}
function drawDaggers(J, col) {
  const normal = col === '#f4f7ff', p = player;
  let [hx, hy] = J.aH, dx = J.tip[0] - hx, dy = J.tip[1] - hy;
  if (J === p.J && !p.atk && !p.pierce) { dx = p.face * .8; dy = .6; }     // 平常：刀尖朝前下方
  const L = Math.hypot(dx, dy) || 1;
  knife(hx, hy, dx / L, dy / L, 26, col, normal);
  // 後手：反握，刀身沿著前臂往後
  const [bx, by] = J.bH, [ex, ey] = J.bE; let ux = ex - bx, uy = ey - by; const M = Math.hypot(ux, uy) || 1; ux /= M; uy /= M;
  knife(bx, by, ux * .85 + p.face * .15, uy * .85 + .15, 20, normal ? col : col, normal);
}
function weaponGlow(J) {
  if (!(player.emp > 0)) return;                                // 有「影突」可以用：前手的匕首發紫光
  const [hx, hy] = J.aH, [tx, ty] = J.tip;
  g.strokeStyle = `rgba(${MAIN},.95)`; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx + (tx - hx) * .9, hy + (ty - hy) * .9); g.stroke();
}

// ---- 地上的匕首 ----
function dropDagger(t, side) {                                  // 從 Boss 身上飛出一把匕首，插到 Boss 前面或後面的地上
  const p = player, cx = t.x + t.w / 2, cy = t.y + t.h * .5;
  const x = clamp(cx + side * (t.w / 2 + DAG.side), 30, VW - 30), y = floorBelow(x, Math.max(cy, t.y + t.h - 10));
  p.dags.push({ x0: cx, y0: cy, x, y, t: 0, life: DAG.life, tilt: side * rand(.15, .35) });
  while (p.dags.length > DAG.max) p.dags.shift();
}
function healThird() {
  const p = player; if (p.hp >= p.maxHp) return false;
  p.hp = Math.min(p.maxHp, Math.round((p.hp + DAG.heal) * 3) / 3);   // 用「三分之一」為單位存，不會有 0.3333… 的誤差
  return true;
}
function pickDagger(d) {
  const p = player;
  p.emp = Math.min(DAG.empMax, (p.emp || 0) + 1);
  p.charges = YSK.cap; p.chargeT = 0;                           // 技能冷卻歸零
  const healed = healThird();
  if (p.duel) p.duel.n++;
  const x = d.x, y = d.y - 26;
  pRing(x, y, MAIN); pSpark(x, y, 10, LIGHT, 420, PI); glint(x, y - 10, SILVER, 0, -80, .4);
  texts.push({ x, y: y - 24, t: .7, m: .7, s: healed ? '+⅓' : '影突', col: healed ? '180,255,190' : LIGHT });
  tone(1100, .07, 'triangle', .05, .6); tone(1650, .1, 'sine', .035);
  SFX.ready && SFX.ready();
}
function updateDaggers(dt) {
  const p = player, pb = { x: p.x - 8, y: p.y - 6, w: p.w + 16, h: p.h + 12 };
  for (const d of p.dags) {
    d.t += dt; d.life -= dt;
    if (d.t < DAG.fly) continue;                                // 還在飛：撿不到
    if (!d.landed) { d.landed = true; dust(d.x, d.y, 4); spark(d.x, d.y - 4, 5, SILVER, 260, .8, -PI / 2); tone(1900, .04, 'square', .02); }
    if (overlap(pb, { x: d.x - 16, y: d.y - 54, w: 32, h: 56 })) { d.dead = true; pickDagger(d); continue; }
    if (d.life <= 0) { d.dead = true; pSpark(d.x, d.y - 20, 6, MAIN, 200, PI); }
  }
  p.dags = p.dags.filter(d => !d.dead);
}
function drawDagWorld() {
  const p = player; if (!p || !p.dags) return;
  for (const d of p.dags) {
    let x, y, ang;
    if (d.t < DAG.fly) {                                        // 飛行中：拋物線＋旋轉
      const k = d.t / DAG.fly; x = d.x0 + (d.x - d.x0) * k; y = d.y0 + (d.y - 30 - d.y0) * k - 90 * 4 * k * (1 - k); ang = d.t * 30;
    } else { x = d.x; y = d.y - 30; ang = PI / 2 + d.tilt; }   // 插在地上：刀尖朝下、稍微斜（刀尖插進地裡）
    const blink = d.life < 1.1 && Math.floor(d.life * 10) % 2 === 0;
    if (d.t >= DAG.fly) {                                       // 光暈＋一圈慢慢轉的標記（撿得到）
      const pulse = .75 + .25 * Math.sin(timer * 8 + d.x), a = blink ? .25 : 1;
      const gr = g.createRadialGradient(x, y + 8, 2, x, y + 8, 40); gr.addColorStop(0, `rgba(${MAIN},${.5 * a})`); gr.addColorStop(1, `rgba(${MAIN},0)`);
      g.fillStyle = gr; g.fillRect(x - 40, y - 32, 80, 80);
      g.strokeStyle = `rgba(${LIGHT},${.7 * a * pulse})`; g.lineWidth = 2;
      g.beginPath(); g.ellipse(x, d.y - 2, 26 * pulse, 7 * pulse, 0, timer * 3, timer * 3 + 4.6); g.stroke();
      if (blink) continue;
    }
    g.save(); g.translate(x, y); g.rotate(ang); g.scale(1.45, 1.45);   // 畫大一點：手機上才看得清楚
    // 匕首（刀尖朝 +x）：刀身銀色、護手紫色、柄黑色
    g.fillStyle = `rgb(${SILVER})`; g.beginPath(); g.moveTo(0, -3); g.quadraticCurveTo(14, -3.5, 24, 0); g.lineTo(0, 2.5); g.closePath(); g.fill();
    g.strokeStyle = `rgb(${MAIN})`; g.lineWidth = 2.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, -6); g.lineTo(0, 6); g.stroke();
    g.strokeStyle = '#1c1628'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(-1, 0); g.lineTo(-11, 0); g.stroke();
    g.fillStyle = `rgb(${LIGHT})`; g.beginPath(); g.arc(-12, 0, 2.2, 0, TAU); g.fill();
    g.restore();
  }
  // 決鬥中：Boss 頭上一個紫色的燕紋，數字＝這次決鬥撿到幾把
  const D = p.duel; if (D && D.tgt && allTargets().includes(D.tgt)) {
    const t = D.tgt, x = t.x + t.w / 2, y = t.y - 34 + Math.sin(timer * 4) * 3;
    g.save(); g.translate(x, y);
    g.fillStyle = `rgba(${DEEP},.85)`; g.strokeStyle = `rgb(${MAIN})`; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, -16); g.lineTo(13, -2); g.lineTo(5, 0); g.lineTo(16, 12); g.lineTo(0, 5); g.lineTo(-16, 12); g.lineTo(-5, 0); g.lineTo(-13, -2); g.closePath(); g.fill(); g.stroke();   // 燕子形狀
    g.fillStyle = '#fff'; g.font = '700 13px sans-serif'; g.textAlign = 'center'; g.fillText(String(D.n), 0, 32);
    g.restore();
    // 決鬥剩下的時間：腳下一圈慢慢缺掉的紫環
    const k = D.t / DUEL.time; g.strokeStyle = `rgba(${MAIN},.8)`; g.lineWidth = 3;
    g.beginPath(); g.arc(p.x + p.w / 2, p.y + p.h + 2, 20, -PI / 2, -PI / 2 + TAU * k); g.stroke();
  }
  // 有「影突」：身邊飄著紫色的小刀光（幾層就幾道）
  if (p.emp > 0 && p.J) for (let i = 0; i < p.emp; i++) {
    const a = timer * 5 + i * PI, [hx, hy] = p.J.hip, x = hx + Math.cos(a) * 22, y = hy - 22 + Math.sin(a) * 8;
    g.save(); g.translate(x, y); g.rotate(a + PI / 2); g.fillStyle = `rgba(${LIGHT},.9)`; g.beginPath(); g.moveTo(0, -7); g.lineTo(2, 0); g.lineTo(0, 7); g.lineTo(-2, 0); g.fill(); g.restore();
  }
}

// ---- 技能「穿影」：往瞄準的方向衝刺突刺，穿過 Boss ----
function pierceCast(mx, my) {
  const p = player, [cx, cy] = playerCenter();
  p.charges--;
  let dx = mx - cx, dy = my - cy; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
  const L = Math.min(YSK.range, d) + YSK.through;                // 刺過目標再多衝一段 → 穿到 Boss 的另一邊
  const x1 = clamp(cx + dx * L - p.w / 2, 8, VW - 8 - p.w), y1 = Math.min(cy + dy * L - p.h * .45, GROUND - p.h);
  const dist = Math.hypot(x1 - p.x, y1 - p.y);
  p.pierce = { x0: p.x, y0: p.y, x1, y1, t: 0, dur: clamp(dist / YSK.spd, .08, .22), hit: [] };
  if (Math.abs(dx) > .05) p.face = dx > 0 ? 1 : -1;
  p.atk = null; startAtk('cast'); p.dashT = 0; p.vx = p.vy = 0;
  pFlare(cx, cy, 70, MAIN, .2); noiseBurst(.12, .14, 3000); tone(520, .12, 'sawtooth', .05, 2.2);
}
function updatePierce(dt) {
  const p = player, d = p.pierce;
  d.t += dt;
  const k = EASE.out(clamp(d.t / d.dur, 0, 1));
  p.x = d.x0 + (d.x1 - d.x0) * k; p.y = d.y0 + (d.y1 - d.y0) * k;
  if (Math.random() < .9) p.ghosts.push({ J: p.J, life: .16 });
  const box = { x: Math.min(d.x0, p.x) - 8, y: Math.min(d.y0, p.y) - 8, w: Math.abs(p.x - d.x0) + p.w + 16, h: Math.abs(p.y - d.y0) + p.h + 16 };
  for (const t of allTargets()) {
    if (d.hit.includes(t) || !overlap(box, t)) continue;
    d.hit.push(t);
    const hb = { x: clamp(p.x, t.x, t.x + t.w - 20), y: p.y, w: 20, h: p.h }, hp0 = t.hp;
    hitTarget(t, YSK.dmg, hb); hitFX(hb, true, t);
    if (t.hp < hp0) { dropDagger(t, -1); dropDagger(t, 1); }      // 真的刺中（沒被擋、不是無敵）→ 前後各掉一把匕首
  }
  if (BD.slashHazards) BD.slashHazards(box);
  if (d.t >= d.dur) {
    const cx0 = d.x0 + p.w / 2, cy0 = d.y0 + p.h / 2, cx1 = p.x + p.w / 2, cy1 = p.y + p.h / 2;
    parts.push({ cut: true, x: (cx0 + cx1) / 2, y: (cy0 + cy1) / 2, ang: Math.atan2(cy1 - cy0, cx1 - cx0), len: Math.hypot(cx1 - cx0, cy1 - cy0) + 60, life: .2, max: .2 });
    pSpark(cx1, cy1, 10, LIGHT, 500, .6, Math.atan2(cy1 - cy0, cx1 - cx0));
    p.pierce = null; p.vy = p.ground ? 0 : -160; p.vx = p.face * 140; p.jumps = Math.max(p.jumps, 1);
  }
}

// ---- 奧義「燕影決鬥」----
function burstTarget() {
  const p = player, ts = allTargets(); if (!ts.length) return null;
  const ok = ts.filter(t => !(t === boss && BD.immune && BD.immune(t))), list = ok.length ? ok : ts, px = p.x + p.w / 2;
  return list.reduce((a, t) => Math.abs(t.x + t.w / 2 - px) < Math.abs(a.x + a.w / 2 - px) ? t : a);
}
function yanBurst() {
  const p = player, t = burstTarget();
  p.mp = 0; p.atk = null; p.pierce = null; p.dashT = 0;
  hitstop = .3; shake = 12; SFX.burst2();
  cutText.innerHTML = '<small>奧 義</small>燕影決鬥'; cutText.classList.remove('pink', 'green', 'orange', 'red', 'gold'); cutText.classList.add('violet');
  cutText.style.transition = 'none'; cutText.style.opacity = 1; cutText.style.transform = 'translateX(-50%) scale(1.15)';
  setTimeout(() => { cutText.style.transition = 'opacity .5s, transform .5s'; cutText.style.opacity = 0; cutText.style.transform = 'translateX(-50%) scale(1)'; cutText.classList.remove('violet'); }, 650);
  flashEl.style.background = '#8b5cf6'; flashEl.style.transition = 'none'; flashEl.style.opacity = .55;
  setTimeout(() => { flashEl.style.transition = 'opacity .5s'; flashEl.style.opacity = 0; setTimeout(() => { flashEl.style.background = '#fff'; flashEl.style.transition = ''; }, 520); }, 60);
  const ox = p.x + p.w / 2, oy = p.y + p.h / 2;
  if (t) {                                                       // 瞬間貼到 Boss 身邊（留下一道黑紫色的影子）
    const side = ox < t.x + t.w / 2 ? -1 : 1;
    p.x = clamp(side < 0 ? t.x - p.w - 14 : t.x + t.w + 14, 8, VW - 8 - p.w);
    p.y = Math.min(Math.max(p.y, t.y + t.h - p.h), GROUND - p.h); p.face = -side;
    for (let i = 0; i < 6; i++) { const u = i / 6; p.ghosts.push({ J: p.J, life: .2 - u * .1 }); }
    parts.push({ cut: true, x: (ox + p.x + p.w / 2) / 2, y: (oy + p.y + p.h / 2) / 2, ang: Math.atan2(p.y + p.h / 2 - oy, p.x + p.w / 2 - ox), len: Math.abs(p.x + p.w / 2 - ox) + 40, life: .25, max: .25 });
  }
  p.vx = p.vy = 0;
  p.duel = { t: DUEL.time, n: 0, cd: 0, tgt: t, hp: t ? t.hp : 0, side: 1 };
  for (let i = 0; i < 3; i++) pRing(p.x + p.w / 2, p.y + p.h / 2, LIGHT, i * .1);
  pFlare(p.x + p.w / 2, p.y + p.h / 2, 220, MAIN, .4);
}
function duelFinish() {                                          // 決鬥結束：瞬移到 Boss 背後「千刃終幕」
  const p = player, D = p.duel; p.duel = null;
  const t = D.tgt && allTargets().includes(D.tgt) ? D.tgt : burstTarget(); if (!t) return;
  const dmg = DUEL.base + Math.min(DUEL.maxBonus, D.n), bf = BD.immune && t === boss && BD.immune(t);
  const back = t === boss && boss.face ? -boss.face : (p.x + p.w / 2 < t.x + t.w / 2 ? 1 : -1);   // Boss 背後那一邊
  const ox = p.x + p.w / 2, oy = p.y + p.h / 2;
  p.x = clamp(back > 0 ? t.x + t.w + 10 : t.x - p.w - 10, 8, VW - 8 - p.w); p.y = Math.min(Math.max(p.y, t.y + t.h - p.h), GROUND - p.h); p.face = -back;
  p.atk = null; p.vx = p.vy = 0; skillInv(.4);
  const cx = t.x + t.w / 2, cy = t.y + t.h / 2, hb = { x: cx - 30, y: cy - 30, w: 60, h: 60 };
  if (!bf) { hitTarget(t, dmg, hb, true); hitFX(hb, true, t); }
  for (let i = 0; i < 8; i++) { const a = i / 8 * PI + rand(-.1, .1); parts.push({ cut: true, x: cx, y: cy, ang: a, len: 220 + i * 10, life: .18 + i * .025, max: .3 }); }
  bolt(ox, oy, p.x + p.w / 2, p.y + p.h / 2, MAIN, 2, .25, 1);
  pFlare(cx, cy, 260, MAIN, .4); pRing(cx, cy, LIGHT); pRing(cx, cy, WHITE, .08); pSpark(cx, cy, 24, SILVER, 900, PI);
  texts.push({ x: cx, y: t.y - 30, t: 1.2, m: 1.2, s: `千刃終幕 ×${D.n}`, col: LIGHT });
  shake = 18; hitstop = Math.max(hitstop, .14); SFX.heavy();
}

function updateYan(dt) {
  const p = player;
  if (p.char !== 'yan') return;
  if (p.charges < YSK.cap) { p.chargeT += dt; if (p.chargeT >= YSK.cd) { p.charges++; p.chargeT = 0; SFX.ready(); } } else p.chargeT = 0;
  // 影突：撿到匕首之後的下一下普攻（連段中過了可以接下一段的時間點也可以直接接）
  const want = pressed.attack || (p.atk && p.atk.queued);       // 剛按攻擊，或連段中已經預約了下一下
  if (p.emp > 0 && want && !p.pierce && p.hurtT <= 0 && p.dashT <= 0 && (!p.atk || (p.atk.id !== 'emp' && p.atk.id !== 'cast' && p.atk.t >= AT(p.atk.id).cancel))) {
    p.emp--; p.atk = null; startAtk('emp'); pressed.attack = false;
  }
  updateDaggers(dt);
  if (p.duel) {                                                  // 決鬥中：普攻打中 Boss 也會掉匕首
    const D = p.duel; D.t -= dt; D.cd -= dt;
    const t = D.tgt;
    if (t && allTargets().includes(t)) {
      if (t.hp < D.hp && p.atk && p.atk.id !== 'cast' && D.cd <= 0) { D.cd = DUEL.dropCd; D.side = -D.side; dropDagger(t, D.side); }
      D.hp = t.hp;
    }
    if (Math.random() < dt * 24) parts.push({ x: p.x + rand(0, p.w), y: p.y + rand(6, p.h), vx: rand(-20, 20), vy: rand(-90, -40), life: .45, max: .45, c: MAIN, r: rand(1.5, 3) });
    if (D.t <= 0) duelFinish();
  }
}

CHARACTERS.yan = {
  name: '玄燕',
  fx: 'shadow',                                                  // 特效風格（js/charfx.js）：影
  tag: '紫・刺客（難）',
  desc: '<b style="color:#f87171">高難度：血量只有 4 格</b><br>技能「穿影」：往瞄準方向衝刺突刺，穿過 Boss；刺中會在 Boss 前後各插一把匕首<br>撿匕首：下一下普攻變「影突」（3 點）、技能冷卻歸零、回 1/3 格血<br>奧義「燕影決鬥」：8 秒內普攻也會掉匕首，結束時千刃終幕（撿越多越痛）',
  main: MAIN, deep: DEEP,
  scarf: '#6d28d9', blade: `rgb(${SILVER})`,
  // 外觀（js/body.js）：黑紫色長外套（燕尾）、深色短髮、蒙面
  look: { hair: '#17131f', hairStyle: 'short', tie: '#a78bfa', coat: '#1f1b2e', coat2: '#7c3aed', trim: '#c4b5fd', pants: '#100e18', boots: '#191522', belt: '#4c1d95', eye: '#a78bfa', tails: 17, mask: '#2a2440' },
  maxHp: 4, speed: 1.15, swLen: 28,
  atks: YATKS, atkSfx, drawWeapon: drawDaggers, weaponGlow,
  burstColor: LIGHT, burstIn: [MAIN, DEEP],
  skill: {
    cap: YSK.cap, cd: YSK.cd, range: YSK.range, ahead: YSK.ahead,
    icon: '<path d="M4 20L14 10"/><path d="M14 10l5-6 1 1-6 5"/><path d="M10 6l-3 3"/><path d="M18 14l-3 3"/>',
    busy: () => !!player.pierce,
    cast: pierceCast
  },
  init(p) { p.pierce = null; p.dags = []; p.emp = 0; p.duel = null; },
  update: updateYan,
  override(dt) { if (!player.pierce) return false; updatePierce(dt); return true; },   // 穿影中由角色自己控制位置
  drawWorld: drawDagWorld,
  burst: yanBurst
};
})();
