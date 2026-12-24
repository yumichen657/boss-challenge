// =====================================================================
// 角色：烈（拳套）—— 打完第 22 關加入的第 10 個角色
// 青綠色特效（岩：碎石、震波）；武器是一對鐵拳套：距離很短，但出拳非常快
//
// 普攻四段：刺拳（1）→ 直拳（1）→ 左右連打（1＋1）→ 崩拳（2＋往前衝的拳風；有「勁」時拳風變大）
// 空中攻擊：往下的鎚拳
// 技能「鐵山靠」：長按拖動選位置，放開 → 用肩膀往那邊衝 360，撞到 3 點（存 2 層，每 5 秒回 1 層）
// 特殊機制「蓄勁」（躲了就有效果、不用另外按鍵）：擦彈 → 1 層「勁」（最多 3 層，10 秒沒加就散掉）；黃光彈刀 → 2 層
//   有勁時，第四段崩拳的拳風變成「勁拳」：3＋每層 3 點、往前衝 360，用掉全部的勁
// 奧義「百裂拳」：瞬間貼到 Boss 身邊連打十二拳（各 1）＋最後一記昇拳（6）
// =====================================================================
(() => {
const MAIN = '20,184,166', LIGHT = '153,246,228', WHITE = '255,255,255';
const RSK = { cd: 5, cap: 2, range: 420, ahead: 260, dist: 360, dur: .24, dmg: 3 };
const JIN = { max: 3, keep: 10, base: 3, per: 3 };

const RATKS = {
  n1: { keys: [[.04, 'sp1a', 'io'], [.08, 'sp1b', 'out'], [.2, 'sp1b', 'io']], hits: [[.05, .09, 1, 72, -40, 46]], lunge: [.05, .08, 200], cancel: .12, next: 'n2' },
  n2: { keys: [[.04, 'sp1a', 'io'], [.09, 'sp2b', 'out'], [.22, 'sp2b', 'io']], hits: [[.05, .1, 1, 78, -46, 50]], lunge: [.05, .09, 240], cancel: .13, next: 'n3' },
  n3: { keys: [[.04, 'sp1a', 'io'], [.08, 'sp1b', 'out'], [.12, 'sp1a', 'io'], [.16, 'sp2b', 'out'], [.3, 'sp2b', 'io']],
        hits: [[.05, .09, 1, 76, -42, 48], [.13, .17, 1, 80, -48, 52]], lunge: [.12, .16, 200], cancel: .2, next: 'n4' },
  n4: { keys: [[.08, 'sp4a', 'io'], [.2, 'sp4a', 'lin'], [.25, 'sp4b', 'out'], [.48, 'sp4b', 'io']], hits: [[.21, .27, 2, 96, -44, 60]], lunge: [.21, .25, 700], shots: [[.24, 'fist']], cancel: .38, next: null, heavy: true },
  air: { keys: [[.05, 'spAirA', 'io'], [.11, 'spAirB', 'out'], [.28, 'spAirB', 'io']], hits: [[.07, .24, 2, 70, 10, 80]], shots: [[.07, 'dive']], cancel: .28, next: null },
  fl: { keys: [[.03, 'sp1b', 'out'], [.07, 'sp1a', 'io']], hits: [], cancel: 1, next: null },
  cast: { keys: [[.05, 'sp4a', 'out'], [.2, 'sp4b', 'io']], hits: [], cancel: .2, next: null }
};
function atkSfx(id) { noiseBurst(.05, .1, 1800); tone(id === 'n4' ? 140 : 260, .06, 'square', .05, .7); }

// ---- 拳套：前手、後手各一個圓圓的鐵拳 ----
function drawFists(J, col) {
  const normal = col === '#f4f7ff';
  for (const H of [J.aH, J.bH]) {
    if (!H) continue;
    g.fillStyle = normal ? '#334155' : col; g.beginPath(); g.arc(H[0], H[1], 8, 0, TAU); g.fill();
    if (normal) { g.strokeStyle = `rgb(${MAIN})`; g.lineWidth = 2.5; g.beginPath(); g.arc(H[0], H[1], 8, -1, 1); g.stroke(); }
  }
}
function weaponGlow(J) { const [hx, hy] = J.aH; g.fillStyle = `rgba(${MAIN},.6)`; g.beginPath(); g.arc(hx, hy, 18, 0, TAU); g.fill(); }
function chargePt(J) { return J.aH; }

function hitAll(w, box) {
  for (const t of allTargets()) {
    if (w.hit.includes(t) || !overlap(box, t)) continue;
    w.hit.push(t); hitTarget(t, w.dmg, box, w.skill); hitFX(box, w.dmg >= 3, t);
  }
}
function shoot(kind) {
  const p = player;
  if (kind === 'fist') {
    const j = p.jin || 0;
    if (j > 0) {                                               // 勁拳：大拳風，用掉全部的勁
      p.fists.push({ x: p.x + p.w / 2 + p.face * 70, y: p.y + p.h / 2 - 6, dir: p.face, life: .4, max: .4, dmg: JIN.base + JIN.per * j, big: true, hit: [], skill: true });
      p.jin = 0; p.jinT = 0; shake = Math.max(shake, 12); SFX.heavy(); pFlare(p.x + p.w / 2 + p.face * 60, p.y + p.h / 2, 200, MAIN, .3);
      texts.push({ x: p.x + p.w / 2, y: p.y - 20, t: .8, m: .8, s: `勁拳 ×${j}`, col: LIGHT });
    } else p.fists.push({ x: p.x + p.w / 2 + p.face * 70, y: p.y + p.h / 2 - 6, dir: p.face, life: .22, max: .22, dmg: 1, hit: [] });
  } else if (kind === 'dive') { p.vy = Math.max(p.vy, 700); }
}
function updateFists(dt) {
  const p = player;
  for (const f of p.fists) {
    f.life -= dt; f.x += f.dir * (f.big ? 900 : 1000) * dt;
    const r = f.big ? 56 : 28; hitAll(f, { x: f.x - r, y: f.y - r, w: r * 2, h: r * 2 });
    if (Math.random() < .5) parts.push({ x: f.x, y: f.y + rand(-r, r) * .6, vx: -f.dir * 120, vy: rand(-30, 30), life: .2, max: .2, c: f.big ? LIGHT : MAIN, r: rand(2, 4) });
    if (f.life <= 0) f.dead = true;
  }
  p.fists = p.fists.filter(f => !f.dead);
}
function addJin(n) {
  const p = player; if (p.char !== 'lie' || state !== 'play') return;
  p.jin = Math.min(JIN.max, (p.jin || 0) + n); p.jinT = JIN.keep;
  texts.push({ x: p.x + p.w / 2, y: p.y - 18, t: .7, m: .7, s: `勁 ${p.jin}`, col: LIGHT });
  tone(300 + p.jin * 120, .1, 'square', .05);
}

// ---- 技能「鐵山靠」----
function skillCast(mx) {
  const p = player; p.charges--; p.atk = null;
  const dir = mx >= p.x + p.w / 2 ? 1 : -1; p.face = dir;
  p.shoulder = { t: 0, dir, x0: p.x, x1: clamp(p.x + dir * Math.min(RSK.dist, Math.abs(mx - p.x - p.w / 2)), 8, VW - 8 - p.w), hit: [] };
  SFX.dash(); dust(p.x + p.w / 2, p.y + p.h, 8);
}
function updateShoulder(dt) {
  const p = player, S = p.shoulder; S.t += dt;
  const k = clamp(S.t / RSK.dur, 0, 1); p.x = S.x0 + (S.x1 - S.x0) * EASE.out(k); p.vx = 0;
  const box = { x: p.face > 0 ? p.x + p.w - 10 : p.x - 30, y: p.y - 4, w: 40, h: p.h + 8 };
  for (const t of allTargets()) {
    if (S.hit.includes(t) || !overlap(box, t)) continue;
    S.hit.push(t); hitTarget(t, RSK.dmg, box, true); hitFX(box, true, t); shake = Math.max(shake, 10);
    p.shoulder = null; p.vx = -S.dir * 260; p.vy = -260; p.ground = false; return false;
  }
  if (Math.random() < .8) parts.push({ x: p.x + p.w / 2 - S.dir * 20, y: p.y + rand(0, p.h), vx: -S.dir * 200, vy: 0, life: .2, max: .2, c: MAIN, r: rand(2, 3) });
  if (k >= 1) { p.shoulder = null; return false; }
  return true;
}

// ---- 奧義「百裂拳」----
function lieBurst() {
  const p = player, t = boss;
  p.mp = 0; p.atk = null; p.shoulder = null;
  hitstop = .25; shake = 12; SFX.burst2();
  cutText.innerHTML = '<small>奧 義</small>百裂拳'; cutText.classList.remove('pink', 'gold', 'red', 'blue', 'orange'); cutText.classList.add('green');
  cutText.style.transition = 'none'; cutText.style.opacity = 1; cutText.style.transform = 'translateX(-50%) scale(1.15)';
  setTimeout(() => { cutText.style.transition = 'opacity .5s, transform .5s'; cutText.style.opacity = 0; cutText.style.transform = 'translateX(-50%) scale(1)'; }, 650);
  flashEl.style.background = '#2dd4bf'; flashEl.style.transition = 'none'; flashEl.style.opacity = .5;
  setTimeout(() => { flashEl.style.transition = 'opacity .5s'; flashEl.style.opacity = 0; setTimeout(() => { flashEl.style.background = '#fff'; flashEl.style.transition = ''; }, 520); }, 60);
  if (t && t.st !== 'dead') {
    const ox = p.x + p.w / 2, side = ox < t.x + t.w / 2 ? -1 : 1;
    p.x = clamp(side < 0 ? t.x - p.w - 10 : t.x + t.w + 10, 8, VW - 8 - p.w); p.y = Math.min(t.y + t.h - p.h, GROUND - p.h); p.face = -side;
  }
  p.vx = p.vy = 0; p.flurry = { t: 0, n: 0 };
}
function updateFlurry(dt) {
  const p = player, F = p.flurry; F.t += dt;
  p.atk = { id: 'fl', t: F.t % .07, from: POSES.sp1a, hit: [], fx: [], shot: [], queued: false, chase: 0, chaseT: 0 };
  const due = Math.min(12, Math.floor(F.t / .07));
  while (F.n < due) {
    F.n++;
    const box = { x: p.face > 0 ? p.x + p.w - 6 : p.x - 110, y: p.y - 30, w: 116, h: 90 };
    for (const t of allTargets()) if (overlap(box, t)) { hitTarget(t, 1, box, true); hitFX(box, false, t); }
    pSpark(p.x + p.w / 2 + p.face * 70, p.y + p.h / 2 + rand(-24, 24), 5, LIGHT, 500, .6, p.face > 0 ? 0 : PI); tone(500 + F.n * 40, .04, 'square', .04);
  }
  if (F.t >= .95 && F.n < 13) {
    F.n = 13;
    const box = { x: p.face > 0 ? p.x + p.w - 10 : p.x - 140, y: p.y - 120, w: 150, h: 180 };
    for (const t of allTargets()) if (overlap(box, t)) { hitTarget(t, 6, box, true); hitFX(box, true, t); }
    p.vy = -600; p.ground = false; pFlare(p.x + p.w / 2, p.y - 40, 240, MAIN, .35); pRing(p.x + p.w / 2, p.y, LIGHT); shake = 16; SFX.heavy();
  }
  if (F.t >= 1.05) { p.flurry = null; p.atk = null; }
}

function updateLie(dt) {
  const p = player;
  if (p.char !== 'lie') return;
  if (p.charges < RSK.cap) { p.chargeT += dt; if (p.chargeT >= RSK.cd) { p.charges++; p.chargeT = 0; SFX.ready(); } } else p.chargeT = 0;
  if (p.jinT > 0) { p.jinT -= dt; if (p.jinT <= 0) p.jin = 0; }
  updateFists(dt);
}
function drawWorld() {
  const p = player;
  for (const f of p.fists) { const k = clamp(f.life / f.max, 0, 1), r = f.big ? 46 : 22; g.fillStyle = `rgba(${f.big ? LIGHT : MAIN},${.5 * k})`; g.beginPath(); g.arc(f.x, f.y, r, 0, TAU); g.fill(); g.strokeStyle = `rgba(${WHITE},${.6 * k})`; g.lineWidth = 2; g.beginPath(); g.arc(f.x, f.y, r, f.dir > 0 ? -1 : PI - 1, f.dir > 0 ? 1 : PI + 1); g.stroke(); }
  if (p.jin > 0) for (let i = 0; i < p.jin; i++) { const a = timer * 5 + i * TAU / 3; g.fillStyle = `rgb(${LIGHT})`; g.beginPath(); g.arc(p.x + p.w / 2 + Math.cos(a) * 24, p.y + p.h / 2 + Math.sin(a) * 10, 4, 0, TAU); g.fill(); }
}

CHARACTERS.lie = {
  name: '烈',
  fx: 'stone',
  tag: '青・拳套蓄勁',
  desc: '擦彈、彈刀會蓄勁，第四段崩拳把勁一口氣打出去',
  main: MAIN, deep: '17,94,89',
  scarf: '#14b8a6', blade: '#99f6e4',
  look: { hair: '#111827', hairStyle: 'short', tie: '#14b8a6', coat: '#134e4a', coat2: '#14b8a6', trim: '#99f6e4', pants: '#1f2937', boots: '#111827', belt: '#0f766e', eye: '#0d9488', tails: 8 },
  speed: 1.08, swLen: 30, maxHp: 10,
  atks: RATKS, atkSfx, shoot, drawWeapon: drawFists, weaponGlow, chargePt,
  burstColor: LIGHT, burstIn: [MAIN, '17,94,89'],
  onGraze() { addJin(1); },
  onDeflect() { addJin(2); },
  skill: {
    cap: RSK.cap, cd: RSK.cd, range: RSK.range, ahead: RSK.ahead,
    icon: '<circle cx="12" cy="12" r="5"/><path d="M4 12h3M17 12h3"/>',
    busy: () => !!player.shoulder || !!player.flurry,
    cast: skillCast
  },
  init(p) { p.fists = []; p.jin = 0; p.jinT = 0; p.shoulder = null; p.flurry = null; },
  update: updateLie,
  override(dt) {
    if (player.flurry) { updateFlurry(dt); return true; }
    if (player.shoulder) return updateShoulder(dt);
    return false;
  },
  drawWorld,
  burst: lieBurst
};
})();
