// =====================================================================
// 角色：楓（雙扇）—— 打完第 16 關加入的第 8 個角色
// 橘紅色特效（風：飛舞的楓葉）；武器是兩把鐵扇：動作快、範圍中等
//
// 普攻四段：右扇切（1）→ 雙扇交錯（1＋1）→ 旋身雙扇（2，前後都打得到）→ 扇風（2＋往前推的一道風 1）
// 技能「颯」：長按拖動選位置，放開 → 兩把扇子像迴旋鏢一樣飛過去再飛回來（去、回各打 1；存 2 層，每 5.5 秒回 1 層）
// 特殊機制「乘風」（躲了就有效果、不用另外按鍵）：
//   在空中擦彈（跳過、貼著攻擊飛過去）→ 馬上回復二段跳＋1 層「風勢」（最多 5 層，6 秒沒加就散掉）；黃光彈刀＋2 層
//   每層風勢：普攻傷害 +10%、移動 +6%；滿 5 層 → 下一次落地放「落楓旋」（周圍 170 內 4 點），風勢歸 0
// 奧義「千葉楓嵐」：Boss 身邊捲起楓葉旋風 2.4 秒（每 0.2 秒 1 點）＋最後一記 5 點
// =====================================================================
(() => {
const MAIN = '249,115,22', LIGHT = '254,215,170', RED = '220,38,38', WHITE = '255,255,255';
const FSK = { cd: 5.5, cap: 2, range: 500, ahead: 280, sp: 1300, dmg: 1 };
const WIND = { max: 5, keep: 6, atk: .1, spd: .06, spin: 4, r: 170 };
const STORM = { t: 2.4, every: .2, fin: 5 };

const FATKS = {
  n1: { keys: [[.06, 'sp3a', 'io'], [.12, 'sp3b', 'out'], [.26, 'sp3b', 'io']], hits: [[.07, .13, 1, 104, -48, 86]], lunge: [.07, .12, 240], cancel: .18, next: 'n2' },
  n2: { keys: [[.05, 'sp1a', 'io'], [.1, 'sp1b', 'out'], [.15, 'sp3a', 'io'], [.2, 'sp3b', 'out'], [.34, 'sp3b', 'io']],
        hits: [[.06, .11, 1, 100, -44, 74], [.16, .21, 1, 108, -52, 90]], lunge: [.16, .2, 220], cancel: .27, next: 'n3' },
  n3: { keys: [[.08, 'sp3a', 'io'], [.18, 'sp3b', 'out'], [.38, 'sp3b', 'io']], hits: [[.09, .18, 2, 120, -60, 104]], shots: [[.1, 'back']], cancel: .28, next: 'n4' },
  n4: { keys: [[.1, 'sp4a', 'io'], [.24, 'sp4a', 'lin'], [.3, 'sp4b', 'out'], [.54, 'sp4b', 'io']], hits: [[.26, .32, 2, 140, -50, 80]], lunge: [.26, .3, 500], shots: [[.28, 'gust']], cancel: .42, next: null, heavy: true },
  air: { keys: [[.06, 'spAirA', 'io'], [.13, 'spAirB', 'out'], [.3, 'spAirB', 'io']], hits: [[.08, .24, 1, 110, -20, 110]], cancel: .3, next: null },
  cast: { keys: [[.06, 'sp1a', 'out'], [.14, 'sp1b', 'out'], [.26, 'sp1b', 'io']], hits: [], cancel: .2, next: null }
};
function atkSfx(id) { noiseBurst(.06, .1, 4200); tone(id === 'n4' ? 520 : 860, .05, 'triangle', .035, 1.4); }

// ---- 鐵扇：打開的半圓扇面（扇骨＋紅色扇面），手上一把，揮的時候背後那隻手再一把 ----
function fanShape(x, y, ang, r, col, normal) {
  g.save(); g.translate(x, y); g.rotate(ang);
  g.fillStyle = normal ? `rgb(${MAIN})` : col; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, -.9, .9); g.closePath(); g.fill();
  if (normal) { g.fillStyle = `rgb(${RED})`; g.beginPath(); g.arc(0, 0, r, -.9, .9); g.arc(0, 0, r * .62, .9, -.9, true); g.closePath(); g.fill();
    g.strokeStyle = '#3b2314'; g.lineWidth = 1.5; for (let i = -3; i <= 3; i++) { const a = i * .3; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); g.stroke(); } }
  g.restore();
}
function drawFans(J, col) {
  const p = player, normal = col === '#f4f7ff', live = J === p.J;
  if (live && p.boom && p.boom.some(f => !f.done)) return;       // 扇子丟出去了：手上沒有
  const [hx, hy] = J.aH, ang = Math.atan2(J.tip[1] - hy, J.tip[0] - hx);
  fanShape(hx, hy, ang, 26, col, normal);
  if (J.aH2) fanShape(J.aH2[0], J.aH2[1], ang + PI * .8, 22, col, normal);
}
function weaponGlow(J) { const [hx, hy] = J.aH; g.fillStyle = `rgba(${MAIN},.5)`; g.beginPath(); g.arc(hx, hy, 34, 0, TAU); g.fill(); }
function chargePt(J) { return J.aH; }

function hitAll(w, box) {
  for (const t of allTargets()) {
    if (w.hit.includes(t) || !overlap(box, t)) continue;
    w.hit.push(t); hitTarget(t, w.dmg, box, w.skill); hitFX(box, w.dmg >= 3, t);
  }
}
function shoot(kind) {
  const p = player;
  if (kind === 'back') hitAll({ hit: [], dmg: 2 }, { x: p.face > 0 ? p.x - 100 : p.x + p.w, y: p.y - 50, w: 100, h: 104 });
  else if (kind === 'gust') p.gusts.push({ x: p.x + p.w / 2 + p.face * 110, y: p.y + p.h / 2 - 6, dir: p.face, life: .38, max: .38, dmg: 1, hit: [] });
}
function updateGusts(dt) {
  const p = player;
  for (const w of p.gusts) {
    w.life -= dt; w.x += w.dir * 820 * dt;
    hitAll(w, { x: w.x - 34, y: w.y - 34, w: 68, h: 68 });
    if (Math.random() < .5) leaf(w.x, w.y + rand(-20, 20), Math.random() < .5 ? MAIN : RED, -w.dir * 80, rand(-60, 20));
    if (w.life <= 0) w.dead = true;
  }
  p.gusts = p.gusts.filter(w => !w.dead);
}

// ---- 乘風 ----
function addWind(n, why) {
  const p = player; if (p.char !== 'feng' || state !== 'play') return;
  p.wind = Math.min(WIND.max, (p.wind || 0) + n); p.windT = WIND.keep;
  texts.push({ x: p.x + p.w / 2, y: p.y - 18, t: .7, m: .7, s: `風 ${p.wind}`, col: LIGHT });
  tone(640 + p.wind * 120, .07, 'triangle', .045);
  for (let i = 0; i < 4; i++) leaf(p.x + p.w / 2, p.y + p.h / 2, i % 2 ? MAIN : RED);
  if (p.wind >= WIND.max) p.spinReady = true;
}
function landSpin() {                                          // 落楓旋：落地時周圍一圈楓葉旋風
  const p = player, x = p.x + p.w / 2, y = p.y + p.h;
  p.spinReady = false; p.wind = 0; p.windT = 0;
  const box = { x: x - WIND.r, y: y - 150, w: WIND.r * 2, h: 160 };
  for (const t of allTargets()) if (overlap(box, t) && !(t === boss && BD.immune && BD.immune(t))) { hitTarget(t, WIND.spin, box, true); hitFX(box, true, t); }
  p.spinFx = .5; shake = Math.max(shake, 8); SFX.slam();
  pRing(x, y - 20, MAIN); pRing(x, y - 20, LIGHT, .06);
  for (let i = 0; i < 18; i++) leaf(x + rand(-60, 60), y - rand(0, 80), i % 2 ? MAIN : RED, rand(-320, 320), rand(-320, -60));
}

// ---- 技能「颯」：兩把扇子去回 ----
function skillCast(mx, my) {
  const p = player;
  p.charges--; p.atk = null;
  const ox = p.x + p.w / 2, oy = p.y + p.h / 2 - 8;
  p.face = mx >= ox ? 1 : -1;
  const tx = clamp(mx, 20, VW - 20), ty = clamp(my, 60, GROUND - 20);
  p.boom = [-1, 1].map(s => ({ x: ox, y: oy, tx, ty, s, t: 0, ph: 'out', hit: [], done: false }));
  SFX.swing('n2'); tone(780, .08, 'triangle', .05, 1.4);
}
function updateBoom(dt) {
  const p = player; if (!p.boom) return;
  for (const f of p.boom) {
    if (f.done) continue;
    f.t += dt;
    const ox = p.x + p.w / 2, oy = p.y + p.h / 2 - 8;
    if (f.ph === 'out') {
      const L = Math.hypot(f.tx - f.x, f.ty - f.y), k = Math.min(1, FSK.sp * dt / Math.max(1, L));
      f.x += (f.tx - f.x) * k; f.y += (f.ty - f.y) * k + f.s * Math.sin(f.t * 10) * 3;
      if (L < 12) { f.ph = 'back'; f.hit = []; }
    } else {
      const L = Math.hypot(ox - f.x, oy - f.y), k = Math.min(1, FSK.sp * 1.1 * dt / Math.max(1, L));
      f.x += (ox - f.x) * k; f.y += (oy - f.y) * k;
      if (L < 20) f.done = true;
    }
    hitAll({ hit: f.hit, dmg: FSK.dmg, skill: true }, { x: f.x - 26, y: f.y - 26, w: 52, h: 52 });
    if (Math.random() < .4) leaf(f.x, f.y, f.s > 0 ? MAIN : RED, rand(-40, 40), rand(-40, 40));
  }
  if (p.boom.every(f => f.done)) p.boom = null;
}

// ---- 奧義「千葉楓嵐」----
function fengBurst() {
  const p = player;
  p.mp = 0; p.atk = null;
  hitstop = .22; shake = 12; SFX.burst2();
  cutText.innerHTML = '<small>奧 義</small>千葉楓嵐'; cutText.classList.remove('pink', 'green', 'gold', 'red', 'blue'); cutText.classList.add('orange');
  cutText.style.transition = 'none'; cutText.style.opacity = 1; cutText.style.transform = 'translateX(-50%) scale(1.15)';
  setTimeout(() => { cutText.style.transition = 'opacity .5s, transform .5s'; cutText.style.opacity = 0; cutText.style.transform = 'translateX(-50%) scale(1)'; }, 650);
  flashEl.style.background = '#fb923c'; flashEl.style.transition = 'none'; flashEl.style.opacity = .5;
  setTimeout(() => { flashEl.style.transition = 'opacity .5s'; flashEl.style.opacity = 0; setTimeout(() => { flashEl.style.background = '#fff'; flashEl.style.transition = ''; }, 520); }, 60);
  p.storm = { t: 0, tick: 0, fin: false };
}
function updateStorm(dt) {
  const p = player, S = p.storm, b = boss;
  S.t += dt; S.tick -= dt;
  const ok = b && b.st !== 'dead' && !(BD.immune && BD.immune(b));
  const bx = b.x + b.w / 2, by = b.y + b.h / 2;
  if (S.tick <= 0 && S.t < STORM.t) { S.tick = STORM.every; if (ok) hitTarget(b, 1, { x: bx - 40, y: by - 40, w: 80, h: 80 }, true); }
  for (let i = 0; i < 3; i++) { const a = rand(0, TAU), r = rand(40, 180); leaf(bx + Math.cos(a) * r, by + Math.sin(a) * r * .6, Math.random() < .5 ? MAIN : RED, -Math.sin(a) * 400, Math.cos(a) * 240); }
  if (S.t >= STORM.t && !S.fin) {
    S.fin = true; if (ok) hitTarget(b, STORM.fin, { x: bx - 60, y: by - 60, w: 120, h: 120 }, true);
    pFlare(bx, by, 260, MAIN, .35); pRing(bx, by, LIGHT); shake = 14; SFX.heavy();
  }
  if (S.t >= STORM.t + .1) p.storm = null;
}

function updateFeng(dt) {
  const p = player;
  if (p.char !== 'feng') return;
  if (p.charges < FSK.cap) { p.chargeT += dt; if (p.chargeT >= FSK.cd) { p.charges++; p.chargeT = 0; SFX.ready(); } } else p.chargeT = 0;
  if (p.windT > 0) { p.windT -= dt; if (p.windT <= 0) { p.wind = 0; p.spinReady = false; } }
  if (p.wind > 0 && p.ground && Math.abs(p.vx) > 10) p.x = clamp(p.x + p.vx * dt * WIND.spd * p.wind, 8, VW - 8 - p.w);   // 風勢：移動變快
  if (p.spinReady && p.ground && !p.wasGround) landSpin();
  p.wasGround = p.ground;
  if (p.spinFx > 0) p.spinFx -= dt;
  updateGusts(dt); updateBoom(dt);
  if (p.storm) updateStorm(dt);
}
function drawWorld() {
  const p = player;
  for (const w of p.gusts) { const k = clamp(w.life / w.max, 0, 1); g.strokeStyle = `rgba(${LIGHT},${.7 * k})`; g.lineWidth = 4; g.beginPath(); g.arc(w.x - w.dir * 20, w.y, 30, w.dir > 0 ? -1 : PI - 1, w.dir > 0 ? 1 : PI + 1); g.stroke(); }
  if (p.boom) for (const f of p.boom) if (!f.done) fanShape(f.x, f.y, f.t * 18 * f.s, 24, '#f4f7ff', true);
  if (p.spinFx > 0) { const k = p.spinFx / .5; g.strokeStyle = `rgba(${MAIN},${k})`; g.lineWidth = 5; g.beginPath(); g.ellipse(p.x + p.w / 2, p.y + p.h - 20, WIND.r * (1.2 - .2 * k), 40, 0, 0, TAU); g.stroke(); }
  if (p.wind > 0) for (let i = 0; i < p.wind; i++) { const a = timer * 4 + i * TAU / p.wind; leafDot(p.x + p.w / 2 + Math.cos(a) * 30, p.y + p.h / 2 + Math.sin(a) * 12); }
}
function leafDot(x, y) { g.fillStyle = `rgb(${MAIN})`; g.beginPath(); g.ellipse(x, y, 5, 2.5, timer * 3, 0, TAU); g.fill(); }

CHARACTERS.feng = {
  name: '楓',
  fx: 'wind',
  tag: '橘・雙扇乘風',
  desc: '在空中擦彈會回復二段跳、累積風勢，滿 5 層落地放落楓旋',
  main: MAIN, deep: '124,45,18',
  scarf: '#ea580c', blade: '#fed7aa',
  look: { hair: '#2a1410', hairStyle: 'pony', tie: '#dc2626', coat: '#9a3412', coat2: '#f97316', trim: '#fed7aa', pants: '#1c1917', boots: '#18181b', belt: '#7c2d12', eye: '#ea580c', tails: 11 },
  speed: 1.06, swLen: 40,
  atks: FATKS, atkSfx, shoot, drawWeapon: drawFans, weaponGlow, chargePt,
  burstColor: LIGHT, burstIn: [MAIN, '124,45,18'],
  dmgMul: fromSkill => fromSkill ? 1 : 1 + WIND.atk * (player.wind || 0),
  onGraze() { const p = player; if (!p.ground) { p.jumps = Math.max(p.jumps, 1); addWind(1); } },
  onDeflect() { addWind(2); },
  skill: {
    cap: FSK.cap, cd: FSK.cd, range: FSK.range, ahead: FSK.ahead,
    icon: '<path d="M12 20L4 9a10 10 0 0116 0z"/><path d="M12 20V8"/>',
    busy: () => false,
    cast: skillCast
  },
  init(p) { p.gusts = []; p.boom = null; p.wind = 0; p.windT = 0; p.spinReady = false; p.storm = null; p.spinFx = 0; p.wasGround = true; },
  update: updateFeng,
  override() { return false; },
  drawWorld,
  burst: fengBurst
};
})();
