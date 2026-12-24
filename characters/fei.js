// =====================================================================
// 角色：緋羽（長槍）
// 紅色特效；武器是長槍：攻擊距離長，動作快
//
// 普攻四段：突刺（1）→ 二連刺（1＋1）→ 回身橫掃（2，前後都打得到）→ 蓄力貫穿（3＋往前飛的槍風 1）
// 空中攻擊：槍尖朝下往前下方俯衝刺
// 技能「天穿」：長按拖動選位置，放開 → 高高跳向那裡，槍尖朝下刺下去
//   路上碰到敵人：3 點傷害並彈起來（可以接空中攻擊）；落地：周圍 2 點；存 2 層，每 4.5 秒回 1 層
//   很適合打飛在空中的 Boss，也可以拿來跳過地上的攻擊
// 奧義「緋焰百裂」：瞬間貼到最近的敵人身邊，連刺八槍（各 1）＋最後一記重刺（4）
// =====================================================================
(() => {
const MAIN = '239,68,68', LIGHT = '254,202,202', WHITE = '255,255,255';
const FSK = { cd: 4.5, cap: 2, range: 460, ahead: 260, hitDmg: 3, landDmg: 2, dur: .36, arc: 130 };

// ---- 姿勢（角度規則：0 朝下、π/2 朝前、π 朝上；兩隻手都握在槍桿上）----
Object.assign(POSES, {
  sp1a: pose({ hx: -4, t: PI - .15, aU: -.3, aL: 1.45, sw: 1.57, bU: .2, bL: 1.5, lT: .55, lS: .1, rT: -.5, rS: -.3 }),            // 往後收槍
  sp1b: pose({ hx: 9, t: PI - .4, aU: 1.5, aL: 1.57, sw: 1.57, bU: 1.1, bL: 1.5, lT: .95, lS: .2, rT: -.75, rS: -.35 }),            // 刺出去
  sp2b: pose({ hx: 9, t: PI - .32, aU: 1.62, aL: 1.7, sw: 1.72, bU: 1.2, bL: 1.62, lT: .9, lS: .2, rT: -.7, rS: -.35 }),            // 稍微往上刺
  sp3a: pose({ hx: -2, t: PI + .15, aU: -2.0, aL: -2.3, sw: -2.5, bU: -1.6, bL: -2.1, lT: .5, lS: .1, rT: -.6, rS: -.2 }),           // 橫掃：槍舉到背後
  sp3b: pose({ hx: 6, hy: -24, t: PI - .5, aU: 1.3, aL: 1.15, sw: .95, bU: 1.0, bL: 1.1, lT: .95, lS: .25, rT: -.8, rS: -.6 }),     // 掃到前下方
  sp4a: pose({ hx: -8, hy: -21, t: PI - .1, aU: -.6, aL: 1.5, sw: 1.6, bU: -.2, bL: 1.55, lT: .95, lS: .15, rT: -.9, rS: -.8 }),    // 蓄力：重心壓低、槍拉到最後面
  sp4b: pose({ hx: 14, hy: -20, t: PI - .6, aU: 1.55, aL: 1.57, sw: 1.57, bU: 1.2, bL: 1.55, lT: 1.2, lS: .3, rT: -1.0, rS: -.6 }),  // 整個人往前貫穿
  spAirA: pose({ t: PI - .1, aU: 2.3, aL: 2.2, sw: 2.2, bU: 2.0, bL: 2.1, lT: .9, lS: .1, rT: -.3, rS: -1.0 }),                     // 空中：槍舉高
  spAirB: pose({ t: PI - .35, aU: .7, aL: .55, sw: .5, bU: .6, bL: .5, lT: .7, lS: .2, rT: -.4, rS: -1.0 })                         // 槍尖朝前下方
});
const FATKS = {
  n1: { keys: [[.07, 'sp1a', 'io'], [.13, 'sp1b', 'out'], [.3, 'sp1b', 'io']], hits: [[.08, .14, 1, 150, -36, 44]], lunge: [.08, .13, 300], cancel: .18, next: 'n2' },
  n2: { keys: [[.05, 'sp1a', 'io'], [.1, 'sp1b', 'out'], [.15, 'sp1a', 'io'], [.2, 'sp2b', 'out'], [.36, 'sp2b', 'io']],
        hits: [[.06, .11, 1, 150, -36, 44], [.16, .21, 1, 155, -48, 48]], lunge: [.16, .2, 260], cancel: .25, next: 'n3' },
  n3: { keys: [[.1, 'sp3a', 'io'], [.2, 'sp3b', 'out'], [.42, 'sp3b', 'io']], hits: [[.11, .2, 2, 140, -64, 110]], shots: [[.12, 'back']], cancel: .3, next: 'n4' },
  n4: { keys: [[.1, 'sp4a', 'io'], [.3, 'sp4a', 'lin'], [.36, 'sp4b', 'out'], [.64, 'sp4b', 'io']], hits: [[.31, .37, 3, 210, -36, 46]],
        lunge: [.31, .36, 1250], charge: [.08, .3], shots: [[.34, 'gust']], cancel: .5, next: null, heavy: true },
  air: { keys: [[.06, 'spAirA', 'io'], [.13, 'spAirB', 'out'], [.34, 'spAirB', 'io']], hits: [[.08, .3, 2, 100, 0, 110]], shots: [[.08, 'dive']], cancel: .34, next: null },
  fl: { keys: [[.04, 'sp1b', 'out'], [.09, 'sp1a', 'io']], hits: [], cancel: 1, next: null },
  cast: { keys: [[.06, 'spAirA', 'out'], [.2, 'spAirA', 'io']], hits: [], cancel: .2, next: null }
};
function atkSfx(id) { noiseBurst(.07, .12, 3200); tone(id === 'n3' ? 420 : 620, .07, 'triangle', .04, 1.8); }

// ---- 長槍的畫法：手握在槍桿三分之一的地方，前面是槍頭、後面是槍尾 ----
function drawSpear(J, col) {
  const p = player, normal = col === '#f4f7ff', live = J === p.J;
  const [hx, hy] = J.aH;
  let dx = J.tip[0] - hx, dy = J.tip[1] - hy;
  if (live && p.leap) { dx = p.face * .25; dy = 1; }                    // 天穿：槍尖朝下
  else if (live && !p.atk && !p.flurry) { dx = p.face * .35; dy = -1; }   // 平常：槍立在身邊、斜斜朝上
  const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L; const nx = -dy, ny = dx, F = 74, B = 30;
  const tx = hx + dx * F, ty = hy + dy * F;
  g.lineCap = 'round';
  g.strokeStyle = normal ? '#3f1d1d' : col; g.lineWidth = 2.6; g.beginPath(); g.moveTo(hx - dx * B, hy - dy * B); g.lineTo(tx - dx * 10, ty - dy * 10); g.stroke();   // 槍桿
  if (normal) { g.fillStyle = `rgb(${MAIN})`; g.beginPath(); g.moveTo(tx - dx * 12 + nx * 5, ty - dy * 12 + ny * 5); g.lineTo(tx - dx * 4, ty - dy * 4); g.lineTo(tx - dx * 12 - nx * 5, ty - dy * 12 - ny * 5); g.closePath(); g.fill(); }   // 紅纓
  g.fillStyle = normal ? '#f1f5f9' : col; g.beginPath();                                          // 槍頭
  g.moveTo(tx + dx * 14, ty + dy * 14); g.lineTo(tx + nx * 4.5, ty + ny * 4.5); g.lineTo(tx - dx * 6, ty - dy * 6); g.lineTo(tx - nx * 4.5, ty - ny * 4.5); g.closePath(); g.fill();
  if (normal) { g.strokeStyle = '#d6d3d1'; g.lineWidth = 2; g.beginPath(); g.moveTo(hx - dx * B, hy - dy * B); g.lineTo(hx - dx * (B - 4), hy - dy * (B - 4)); g.stroke(); }   // 槍尾的金屬
}
function weaponGlow(J) {
  const [hx, hy] = J.aH, [tx, ty] = J.tip;
  g.strokeStyle = `rgba(${MAIN},.9)`; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx + (tx - hx) * 1.5, hy + (ty - hy) * 1.5); g.stroke();
}
function chargePt(J) { const [hx, hy] = J.aH, [tx, ty] = J.tip; return [hx + (tx - hx) * 1.5, hy + (ty - hy) * 1.5]; }

// ---- 打中範圍內的敵人（每個目標只算一次）----
function hitAll(w, box) {
  for (const t of allTargets()) {
    if (w.hit.includes(t) || !overlap(box, t)) continue;
    w.hit.push(t); hitTarget(t, w.dmg, box, w.skill); hitFX(box, w.dmg >= 3, t);
  }
}
function shoot(kind) {
  const p = player;
  if (kind === 'back') {                                    // 回身橫掃：背後也打得到
    const box = { x: p.face > 0 ? p.x - 110 : p.x + p.w, y: p.y - 50, w: 110, h: 100 };
    hitAll({ hit: [], dmg: 2 }, box);
  } else if (kind === 'gust') {                             // 蓄力貫穿：往前飛的槍風（穿透）
    p.gusts.push({ x: p.x + p.w / 2 + p.face * 120, y: p.y + p.h / 2 - 8, dir: p.face, life: .42, max: .42, dmg: 1, hit: [] });
  } else if (kind === 'dive') { p.vy = 950; p.vx = p.face * 260; }   // 空中攻擊：往前下方俯衝
}
function updateGusts(dt) {
  const p = player;
  for (const w of p.gusts) {
    w.life -= dt; w.x += w.dir * 900 * dt;
    hitAll(w, { x: w.x - 30, y: w.y - 26, w: 60, h: 52 });
    if (Math.random() < .6) parts.push({ x: w.x - w.dir * 20, y: w.y + rand(-18, 18), vx: -w.dir * 120, vy: 0, life: .2, max: .2, c: LIGHT, r: rand(1.5, 2.5) });
    if (w.life <= 0 || w.x < -40 || w.x > VW + 40) w.dead = true;
  }
  p.gusts = p.gusts.filter(w => !w.dead);
}

// ---- 技能「天穿」----
function skillCast(mx, my) {
  const p = player;
  p.charges--; p.atk = null; p.dashT = 0;
  const x1 = clamp(mx - p.w / 2, 8, VW - 8 - p.w), y1 = Math.min(my - p.h * .5, GROUND - p.h);
  p.leap = { x0: p.x, y0: p.y, x1, y1, t: 0, ph: 'arc', hit: [] };
  p.face = x1 >= p.x ? 1 : -1;
  SFX.jump(); tone(500, .15, 'triangle', .06, 2); dust(p.x + p.w / 2, p.y + p.h, 8); pRing(p.x + p.w / 2, p.y + p.h, LIGHT);
}
function leapBox(p) { return { x: p.x - 8, y: p.y + 10, w: p.w + 16, h: p.h + 30 }; }   // 槍尖朝下：腳底下也算
function updateLeap(dt) {
  const p = player, L = p.leap;
  L.t += dt;
  if (L.ph === 'arc') {
    const k = clamp(L.t / FSK.dur, 0, 1);
    p.x = L.x0 + (L.x1 - L.x0) * k; p.y = L.y0 + (L.y1 - L.y0) * EASE.io(k) - FSK.arc * 4 * k * (1 - k);
    if (k >= 1) { L.ph = 'dive'; }
  } else { p.y += 1500 * dt; }
  if (Math.random() < .8) parts.push({ x: p.x + p.w / 2 + rand(-6, 6), y: p.y + rand(0, p.h), vx: rand(-30, 30), vy: -80, life: .25, max: .25, c: MAIN, r: rand(2, 3.5) });
  // 路上刺到敵人：傷害、彈起來
  const box = leapBox(p);
  for (const t of allTargets()) {
    if (L.hit.includes(t) || !overlap(box, t)) continue;
    if (t === boss && BD.immune && BD.immune(t)) continue;
    L.hit.push(t); hitTarget(t, FSK.hitDmg, box, true); hitFX(box, true, t);
    pFlare(p.x + p.w / 2, p.y + p.h, 120, MAIN, .2); pSpark(p.x + p.w / 2, p.y + p.h, 16, LIGHT, 600, PI);
    p.leap = null; p.vy = -460; p.vx = -p.face * 120; p.ground = false; p.jumps = Math.max(p.jumps, 1); p.airLift = true;
    return;
  }
  const fy = floorBelow(p.x + p.w / 2, p.y + p.h - 30);
  if (L.ph === 'dive' && p.y + p.h >= fy) {                 // 落地：周圍的敵人受傷、地面震一下
    p.y = fy - p.h; p.vy = 0; p.vx = 0; p.ground = true; p.jumps = 1; p.leap = null;
    const cx = p.x + p.w / 2, area = { x: cx - 80, y: fy - 70, w: 160, h: 70 };
    hitAll({ hit: L.hit, dmg: FSK.landDmg, skill: true }, area);
    shake = Math.max(shake, 8); SFX.slam(); dust(cx, fy, 14); pSpark(cx, fy, 16, LIGHT, 600, .9, -PI / 2);
    pRing(cx, fy - 4, MAIN); pRing(cx, fy - 4, WHITE, .06);
  }
}

// ---- 奧義「緋焰百裂」----
function burstTarget() {
  const p = player, ts = allTargets(); if (!ts.length) return null;
  const ok = ts.filter(t => !(t === boss && BD.immune && BD.immune(t))), list = ok.length ? ok : ts, px = p.x + p.w / 2;
  return list.reduce((a, t) => Math.abs(t.x + t.w / 2 - px) < Math.abs(a.x + a.w / 2 - px) ? t : a);
}
function feiBurst() {
  const p = player, t = burstTarget();
  p.mp = 0; p.atk = null; p.leap = null; p.dashT = 0;
  hitstop = .3; shake = 12; SFX.burst2();
  cutText.innerHTML = '<small>奧 義</small>緋焰百裂'; cutText.classList.remove('pink', 'green', 'orange', 'gold'); cutText.classList.add('red');
  cutText.style.transition = 'none'; cutText.style.opacity = 1; cutText.style.transform = 'translateX(-50%) scale(1.15)';
  setTimeout(() => { cutText.style.transition = 'opacity .5s, transform .5s'; cutText.style.opacity = 0; cutText.style.transform = 'translateX(-50%) scale(1)'; }, 650);
  flashEl.style.background = '#f87171'; flashEl.style.transition = 'none'; flashEl.style.opacity = .6;
  setTimeout(() => { flashEl.style.transition = 'opacity .5s'; flashEl.style.opacity = 0; setTimeout(() => { flashEl.style.background = '#fff'; flashEl.style.transition = ''; }, 520); }, 60);
  const ox = p.x + p.w / 2, oy = p.y + p.h / 2;
  if (t) {                                                    // 瞬間貼到敵人身邊（留下一道紅色殘影）
    const side = ox < t.x + t.w / 2 ? -1 : 1;
    p.x = clamp(side < 0 ? t.x - p.w - 12 : t.x + t.w + 12, 8, VW - 8 - p.w);
    p.y = Math.min(t.y + t.h / 2 - p.h / 2, GROUND - p.h); p.face = -side;
    bolt(ox, oy, p.x + p.w / 2, p.y + p.h / 2, MAIN, 3, .3, 2);
  }
  p.vx = p.vy = 0;
  p.flurry = { t: 0, n: 0, tgt: t };
  for (let i = 0; i < 3; i++) pRing(p.x + p.w / 2, p.y + p.h / 2, LIGHT, i * .1);
}
function updateFlurry(dt) {
  const p = player, F = p.flurry;
  F.t += dt;
  const ph = F.t % .09;
  p.atk = { id: 'fl', t: ph, from: POSES.sp1a, hit: [], fx: [], shot: [], queued: false, chase: 0, chaseT: 0 };
  const due = Math.min(8, Math.floor((F.t - .05) / .09) + 1);
  while (F.n < due) {                                          // 八連刺
    F.n++;
    const box = { x: p.face > 0 ? p.x + p.w - 10 : p.x - 150, y: p.y - 30, w: 160, h: 100 };
    for (const t of allTargets()) if (overlap(box, t)) { hitTarget(t, 1, box, true); hitFX(box, false, t); }
    const hx = p.x + p.w / 2 + p.face * 40, hy = p.y + p.h / 2 - 8 + rand(-20, 20);
    parts.push({ spike: true, x: hx + p.face * 60, y: hy, ang: p.face > 0 ? 0 : PI, len: rand(180, 260), w: rand(2, 4), life: .12, max: .12 });
    pSpark(hx + p.face * 90, hy, 6, LIGHT, 500, .6, p.face > 0 ? 0 : PI); tone(700 + F.n * 60, .05, 'square', .04);
  }
  if (F.t >= .86 && F.n < 9) {                                 // 最後一記重刺
    F.n = 9;
    const box = { x: p.face > 0 ? p.x + p.w - 10 : p.x - 210, y: p.y - 40, w: 220, h: 120 };
    for (const t of allTargets()) if (overlap(box, t)) { hitTarget(t, 4, box, true); hitFX(box, true, t); }
    const hx = p.x + p.w / 2 + p.face * 60, hy = p.y + p.h / 2 - 8;
    parts.push({ pillar: true, x: hx, y: hy, ang: p.face > 0 ? 0 : PI, len: 420, w: 40, life: .35, max: .35, c: MAIN });
    pFlare(hx + p.face * 120, hy, 260, MAIN, .35); pSpark(hx + p.face * 120, hy, 30, LIGHT, 900, PI); pRing(hx + p.face * 120, hy, WHITE);
    shake = 16; SFX.heavy();
  }
  if (F.t >= 1.0) { p.flurry = null; p.atk = null; p.ground = false; }
}

function updateFei(dt) {
  const p = player;
  if (p.char !== 'fei') return;
  if (p.charges < FSK.cap) { p.chargeT += dt; if (p.chargeT >= FSK.cd) { p.charges++; p.chargeT = 0; SFX.ready(); } } else p.chargeT = 0;
  updateGusts(dt);
}
function drawWorld() {
  for (const w of player.gusts) {                              // 槍風：一道紅白色的尖錐
    const k = clamp(w.life / w.max, 0, 1);
    g.save(); g.translate(w.x, w.y); g.scale(w.dir, 1); g.globalAlpha = Math.min(1, k * 1.6);
    g.fillStyle = `rgba(${MAIN},.45)`; g.beginPath(); g.moveTo(34, 0); g.lineTo(-40, -22); g.lineTo(-24, 0); g.lineTo(-40, 22); g.closePath(); g.fill();
    g.fillStyle = `rgb(${LIGHT})`; g.beginPath(); g.moveTo(30, 0); g.lineTo(-20, -9); g.lineTo(-10, 0); g.lineTo(-20, 9); g.closePath(); g.fill();
    g.restore();
  }
}

CHARACTERS.fei = {
  name: '緋羽',
  fx: 'flame',                                                     // 特效風格（js/charfx.js）
  tag: '紅・長槍突刺',
  desc: '會拿長槍，很酷',
  main: MAIN, deep: '127,29,29',
  scarf: '#dc2626', blade: '#f1f5f9',
  // 外觀（js/body.js）：紅色短外套、暗紅色馬尾
  look: { hair: '#3b1418', hairStyle: 'pony', tie: '#f87171', coat: '#7f1d1d', coat2: '#ef4444', trim: '#fecaca', pants: '#1c1917', boots: '#18181b', belt: '#450a0a', eye: '#b91c1c', tails: 12 },
  speed: 1.06, swLen: 56,
  atks: FATKS, atkSfx, shoot, drawWeapon: drawSpear, weaponGlow, chargePt,
  burstColor: LIGHT, burstIn: [MAIN, '127,29,29'],
  skill: {
    cap: FSK.cap, cd: FSK.cd, range: FSK.range, ahead: FSK.ahead,
    icon: '<path d="M5 19L17 7"/><path d="M14 4h6v6z"/><path d="M8 20l-4-4"/>',
    busy: () => !!player.leap || !!player.flurry,
    cast: skillCast
  },
  init(p) { p.leap = null; p.flurry = null; p.gusts = []; },
  update: updateFei,
  override(dt) {                                              // 天穿、奧義中由角色自己控制位置
    if (player.flurry) { updateFlurry(dt); return true; }
    if (player.leap) { updateLeap(dt); return !!player.leap; }
    return false;
  },
  drawWorld,
  burst: feiBurst
};
})();

// ---- 特殊機制「火痕」（2026-12-25 加；躲了就有效果、不用另外按鍵）----
// 擦彈 → 2.5 秒內走過、衝過的地方留下火痕（黃光彈刀 → 4 秒）；火痕燒 2.5 秒，Boss 踩在上面每 0.5 秒 1 點
(() => {
const C = CHARACTERS.fei, up = C.update, dw = C.drawWorld, R = '239,68,68', Y = '254,202,202';
function charge(t) { const p = player; if (p.char !== 'fei' || state !== 'play') return; p.blaze = Math.max(p.blaze || 0, t); p.lastFx = p.x; tone(400, .12, 'sawtooth', .05, 1.6); }
C.onGraze = () => charge(2.5);
C.onDeflect = () => charge(4);
C.update = dt => {
  up && up(dt);
  const p = player; if (p.char !== 'fei') return;
  p.fireTrail = p.fireTrail || [];
  if (p.blaze > 0) {
    p.blaze -= dt;
    if (p.y + p.h > GROUND - 40 && Math.abs(p.x - (p.lastFx ?? p.x)) >= 40) { p.lastFx = p.x; p.fireTrail.push({ x: p.x + p.w / 2, life: 2.5 }); if (p.fireTrail.length > 24) p.fireTrail.shift(); }
  }
  p.fireTick = (p.fireTick || 0) - dt;
  const b = boss;
  if (p.fireTick <= 0 && b && b.st !== 'dead' && b.y + b.h > GROUND - 30 && p.fireTrail.some(t => t.x > b.x && t.x < b.x + b.w)) {
    p.fireTick = .5; if (!(BD.immune && BD.immune(b))) { const hs = hitstop; hitTarget(b, 1, { x: b.x + b.w / 2 - 20, y: GROUND - 40, w: 40, h: 40 }, true); hitstop = hs; }
  }
  for (const t of p.fireTrail) t.life -= dt;
  p.fireTrail = p.fireTrail.filter(t => t.life > 0);
};
C.drawWorld = () => {
  dw && dw();
  const p = player; if (!p.fireTrail) return;
  for (const t of p.fireTrail) { const a = Math.min(1, t.life / .5); for (let i = 0; i < 2; i++) { const h = 18 + Math.sin(timer * 18 + t.x + i) * 6; g.fillStyle = `rgba(${i ? Y : R},${.75 * a})`; g.beginPath(); g.moveTo(t.x - 16 + i * 8, GROUND); g.quadraticCurveTo(t.x - 6 + i * 4, GROUND - h, t.x + i * 2, GROUND - h - 8); g.quadraticCurveTo(t.x + 6, GROUND - h * .5, t.x + 16 - i * 8, GROUND); g.fill(); } }
};
C.desc = '擦彈後走過的地方留下火痕，Boss 踩到會被燒';
})();
