// =====================================================================
// 角色：白芷（法杖・治癒）
// 金色特效；武器是法杖：揮杖會射出短距離的光球（中距離，不用貼著 Boss 砍）
//
// 普攻四段：光球（1）→ 光球（1）→ 上下兩顆光球（1＋1）→ 蓄力光槍（3，穿透、射得比較遠）
// 空中攻擊：往前下方射一顆光球（2）
// 技能「聖域」：長按拖動選位置，放開 → 在那裡的地面（或平台）放一個治療陣
//   站在陣裡每 2 秒回 1 滴血，一個陣最多回 3 滴、存在 6 秒；只有 1 層，冷卻 15 秒
//   要躲招又要回到陣裡：回血有代價
// 奧義「天恩」：立刻回 3 滴血＋一層「光之護盾」（10 秒內擋下一次攻擊）＋每個敵人頭上落下光柱（3）
//   奧義充能是其他角色的 0.8 倍
// =====================================================================
(() => {
const MAIN = '250,204,21', LIGHT = '254,240,138', WHITE = '255,255,255', HEAL = '134,239,172';
const ZSK = { cd: 18, cap: 1, range: 380, ahead: 220, r: 95, life: 6, every: 2, heals: 2 };
const ORB = { spd: 950, life: .34 };

// 揮杖的動作借用劍的姿勢；傷害全部來自光球（hits 留空），shots 決定什麼時候射
const ZATKS = {
  n1: { keys: [[.08, 'n1a', 'io'], [.14, 'n1b', 'out'], [.3, 'n1c', 'io']], hits: [], shots: [[.12, 'orb']], cancel: .18, next: 'n2' },
  n2: { keys: [[.07, 'n2a', 'io'], [.13, 'n2b', 'out'], [.3, 'n2c', 'io']], hits: [], shots: [[.11, 'orb']], cancel: .18, next: 'n3' },
  n3: { keys: [[.07, 'n3a', 'io'], [.13, 'n3b', 'out'], [.36, 'n3c', 'io']], hits: [], shots: [[.12, 'orb2']], cancel: .24, next: 'n4' },
  n4: { keys: [[.1, 'n4a', 'io'], [.27, 'n4a', 'lin'], [.32, 'n4b', 'out'], [.6, 'n4c', 'io']], hits: [], shots: [[.3, 'lance']], charge: [.08, .27], cancel: .48, next: null, heavy: true },
  air: { keys: [[.06, 'aira', 'io'], [.13, 'airb', 'out'], [.3, 'airb', 'io']], hits: [], shots: [[.1, 'orbDown']], cancel: .3, next: null }
};
function atkSfx(id) { tone(id === 'n4' ? 520 : 880, .08, 'sine', .05, 1.6); tone(1320, .06, 'triangle', .03, 1.2); }

// ---- 法杖：手握在中間，頂端是一顆發光的寶珠 ----
function drawStaff(J, col) {
  const p = player, normal = col === '#f4f7ff', live = J === p.J;
  const [hx, hy] = J.aH;
  let dx = J.tip[0] - hx, dy = J.tip[1] - hy;
  if (live && !p.atk) { dx = p.face * .25; dy = -1; }          // 平常：杖立在身邊
  const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
  const tx = hx + dx * 50, ty = hy + dy * 50;
  g.lineCap = 'round';
  g.strokeStyle = normal ? '#8a6a3a' : col; g.lineWidth = 3; g.beginPath(); g.moveTo(hx - dx * 26, hy - dy * 26); g.lineTo(tx, ty); g.stroke();
  if (normal) {
    g.strokeStyle = `rgb(${MAIN})`; g.lineWidth = 2; g.beginPath(); g.arc(tx + dx * 8, ty + dy * 8, 9, 0, TAU); g.stroke();   // 杖頭的金環
    const gr = g.createRadialGradient(tx + dx * 8, ty + dy * 8, 0, tx + dx * 8, ty + dy * 8, 14); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.5, `rgba(${LIGHT},.9)`); gr.addColorStop(1, `rgba(${MAIN},0)`);
    g.fillStyle = gr; g.beginPath(); g.arc(tx + dx * 8, ty + dy * 8, 14, 0, TAU); g.fill();
  } else { g.fillStyle = col; g.beginPath(); g.arc(tx + dx * 8, ty + dy * 8, 6, 0, TAU); g.fill(); }
}
function weaponGlow(J) { const [x, y] = chargePt(J); g.fillStyle = `rgba(${MAIN},.9)`; g.beginPath(); g.arc(x, y, 10, 0, TAU); g.fill(); }
function chargePt(J) { const [hx, hy] = J.aH, [tx, ty] = J.tip, L = Math.hypot(tx - hx, ty - hy) || 1; return [hx + (tx - hx) / L * 58, hy + (ty - hy) / L * 58]; }

// ---- 光球 ----
function hitAll(w, box) {
  for (const t of allTargets()) {
    if (w.hit.includes(t) || !overlap(box, t)) continue;
    w.hit.push(t); hitTarget(t, w.dmg, box, w.skill); hitFX(box, w.dmg >= 3, t);
    if (!w.pierce) { w.life = 0; break; }                      // 一般光球打中就消失；光槍會穿透
  }
}
function shoot(kind) {
  const p = player, x = p.x + p.w / 2 + p.face * 30, y = p.y + p.h / 2 - 10;
  const orb = (vy, dmg = 1) => p.orbs.push({ x, y, vx: p.face * ORB.spd, vy, life: ORB.life, max: ORB.life, dmg, hit: [], r: 11 });
  if (kind === 'orb') orb(0);
  else if (kind === 'orb2') { orb(-170); orb(170); }
  else if (kind === 'orbDown') { p.orbs.push({ x, y, vx: p.face * 700, vy: 620, life: .36, max: .36, dmg: 2, hit: [], r: 13 }); }
  else if (kind === 'lance') {                                   // 蓄力光槍：比較長、穿透、射得比較遠
    p.orbs.push({ x, y, vx: p.face * 1300, vy: 0, life: .36, max: .36, dmg: 3, hit: [], r: 16, pierce: true, lance: true });
    pFlare(x, y, 90, MAIN, .15); tone(660, .2, 'triangle', .06, 2);
  }
}
function updateOrbs(dt) {
  const p = player;
  for (const o of p.orbs) {
    o.life -= dt; o.x += o.vx * dt; o.y += o.vy * dt;
    const r = o.lance ? 18 : o.r;
    hitAll(o, o.lance ? { x: o.x - 40, y: o.y - r, w: 80, h: r * 2 } : { x: o.x - r, y: o.y - r, w: r * 2, h: r * 2 });
    if (Math.random() < .5) parts.push({ x: o.x, y: o.y + rand(-5, 5), vx: -o.vx * .1, vy: rand(-20, 20), life: .2, max: .2, c: LIGHT, r: rand(1.5, 2.5) });
    if (o.y > floorBelow(o.x, o.y) && !o.lance) o.life = 0;
    if (o.life <= 0) pSpark(o.x, o.y, 4, LIGHT, 200, PI);
  }
  p.orbs = p.orbs.filter(o => o.life > 0);
}

// ---- 回血 ----
function heal(n, x, y) {
  const p = player, before = p.hp;
  p.hp = Math.min(p.maxHp, p.hp + n);
  const got = p.hp - before; if (got <= 0) return 0;
  texts.push({ x: x ?? p.x + p.w / 2, y: (y ?? p.y) - 14, t: .9, m: .9, s: '+' + got, big: true, col: HEAL });
  for (let i = 0; i < 10; i++) parts.push({ x: p.x + rand(0, p.w), y: p.y + p.h - rand(0, 10), vx: rand(-20, 20), vy: rand(-140, -60), life: .7, max: .7, c: HEAL, r: rand(2, 3.5) });
  pRing(p.x + p.w / 2, p.y + p.h / 2, HEAL); tone(880, .15, 'sine', .06, 1.5); tone(1320, .2, 'sine', .04, 1.3);
  return got;
}

// ---- 技能「聖域」：治療陣 ----
function skillCast(mx, my) {
  const p = player;
  p.charges--; p.atk = null;
  const x = clamp(mx, 40, VW - 40), y = floorBelow(x, my - 30);
  p.sanct = { x, y, t: ZSK.life, pulse: 1.0, left: ZSK.heals };
  pRing(x, y - 6, MAIN); pRing(x, y - 6, WHITE, .08); pSpark(x, y - 6, 16, LIGHT, 400, .9, -PI / 2);
  tone(660, .3, 'sine', .06, 1.5); tone(990, .3, 'sine', .04, 1.5);
}
function inSanct(S) { const p = player; return Math.abs(p.x + p.w / 2 - S.x) < ZSK.r && Math.abs(p.y + p.h - S.y) < 14; }
function updateSanct(dt) {
  const S = player.sanct; if (!S) return;
  S.t -= dt;
  if (inSanct(S)) {
    S.pulse -= dt;
    if (S.pulse <= 0 && S.left > 0) { S.pulse = ZSK.every; if (heal(1)) S.left--; }
  }
  if (Math.random() < dt * 20) parts.push({ x: S.x + rand(-ZSK.r, ZSK.r), y: S.y - 2, vx: 0, vy: rand(-90, -40), life: .8, max: .8, c: S.left > 0 ? LIGHT : '200,200,200', r: rand(1.5, 2.5) });
  if (S.left <= 0) S.t = Math.min(S.t, .5);                    // 三滴都回完了：陣慢慢消失
  if (S.t <= 0) player.sanct = null;
}

// ---- 奧義「天恩」----
function zhiBurst() {
  const p = player;
  p.mp = 0; p.atk = null;
  hitstop = .25; shake = 10; SFX.burst2();
  cutText.innerHTML = '<small>奧 義</small>天恩'; cutText.classList.remove('pink', 'green', 'orange', 'red'); cutText.classList.add('gold');
  cutText.style.transition = 'none'; cutText.style.opacity = 1; cutText.style.transform = 'translateX(-50%) scale(1.15)';
  setTimeout(() => { cutText.style.transition = 'opacity .5s, transform .5s'; cutText.style.opacity = 0; cutText.style.transform = 'translateX(-50%) scale(1)'; }, 650);
  flashEl.style.background = '#fde68a'; flashEl.style.transition = 'none'; flashEl.style.opacity = .55;
  setTimeout(() => { flashEl.style.transition = 'opacity .5s'; flashEl.style.opacity = 0; setTimeout(() => { flashEl.style.background = '#fff'; flashEl.style.transition = ''; }, 520); }, 60);
  heal(3);
  p.ward = 10;                                                 // 光之護盾：10 秒內擋下一次攻擊
  for (const t of allTargets()) p.beams.push({ x: t.x + t.w / 2, t: .45, max: .45, tgt: t, done: false });   // 每個敵人頭上落下光柱
  for (let i = 0; i < 3; i++) pRing(p.x + p.w / 2, p.y + p.h / 2, i % 2 ? WHITE : MAIN, i * .1);
}
function updateBeams(dt) {
  const p = player;
  for (const B of p.beams) {
    B.t -= dt;
    if (!B.done && B.t <= .25) {                                // 光柱落地的瞬間造成傷害
      B.done = true; const t = B.tgt;
      if (allTargets().includes(t)) { const box = { x: t.x, y: t.y, w: t.w, h: t.h }; hitTarget(t, 3, box, true); hitFX(box, true, t); }
      pFlare(B.x, t.y + t.h / 2, 160, MAIN, .25); shake = Math.max(shake, 8); SFX.heavy();
    }
  }
  p.beams = p.beams.filter(B => B.t > 0);
}
function onHurt() {                                             // 光之護盾擋下一次攻擊
  const p = player; if (!(p.ward > 0)) return false;
  p.ward = 0; p.inv = 1.0;
  const x = p.x + p.w / 2, y = p.y + p.h / 2;
  for (let i = 0; i < 2; i++) pRing(x, y, i ? WHITE : MAIN, i * .08);
  for (let i = 0; i < 12; i++) pGlint(x + rand(-26, 26), y + rand(-30, 26), LIGHT);
  texts.push({ x, y: p.y - 16, t: .8, m: .8, s: '護盾', col: MAIN }); tone(1500, .15, 'triangle', .06, .6); shake = Math.max(shake, 6);
  return true;
}

function updateZhi(dt) {
  const p = player;
  if (p.char !== 'zhi') return;
  if (p.charges < ZSK.cap && !p.sanct) { p.chargeT += dt; if (p.chargeT >= ZSK.cd) { p.charges++; p.chargeT = 0; SFX.ready(); } }   // 陣還在的時候不冷卻
  if (p.ward > 0) p.ward -= dt;
  updateOrbs(dt); updateSanct(dt); updateBeams(dt);
}
function drawWorld() {
  const p = player, S = p.sanct;
  if (S) {                                                     // 治療陣：地上一圈金色的光環＋往上飄的光
    const a = Math.min(1, S.t / .5) * (S.left > 0 ? 1 : .4), on = inSanct(S);
    g.save(); g.globalAlpha = a;
    const gr = g.createRadialGradient(S.x, S.y, 0, S.x, S.y, ZSK.r); gr.addColorStop(0, `rgba(${LIGHT},${on ? .35 : .2})`); gr.addColorStop(1, `rgba(${MAIN},0)`);
    g.fillStyle = gr; g.beginPath(); g.ellipse(S.x, S.y, ZSK.r, 22, 0, 0, TAU); g.fill();
    g.strokeStyle = `rgba(${MAIN},.9)`; g.lineWidth = 2.5; g.beginPath(); g.ellipse(S.x, S.y, ZSK.r, 20, 0, 0, TAU); g.stroke();
    g.strokeStyle = `rgba(${LIGHT},.7)`; g.lineWidth = 1.5; g.beginPath(); g.ellipse(S.x, S.y, ZSK.r * .62, 12, 0, 0, TAU); g.stroke();
    for (let i = 0; i < S.left; i++) { const q = timer * 1.5 + i * TAU / ZSK.heals; g.fillStyle = `rgba(${HEAL},.95)`; g.beginPath(); g.arc(S.x + Math.cos(q) * ZSK.r * .8, S.y + Math.sin(q) * 16, 4, 0, TAU); g.fill(); }   // 剩幾滴可以回
    g.restore();
  }
  for (const o of p.orbs) {                                    // 光球、光槍
    if (o.lance) {
      g.save(); g.translate(o.x, o.y); g.scale(Math.sign(o.vx) || 1, 1);
      g.fillStyle = `rgba(${MAIN},.55)`; g.beginPath(); g.moveTo(44, 0); g.lineTo(-50, -14); g.lineTo(-50, 14); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.moveTo(40, 0); g.lineTo(-40, -5); g.lineTo(-40, 5); g.closePath(); g.fill(); g.restore();
    } else {
      glowDot(o.x, o.y, o.r * 1.8, [[0, '255,255,255', 1], [.45, LIGHT, .95], [1, MAIN, 0]]);   // 柔光：特效圖庫（js/fxatlas.js）
    }
  }
  for (const B of p.beams) {                                   // 天恩：從天上落下的光柱
    const t = B.tgt, k = B.t / B.max, w = 70 * (k > .55 ? (1 - k) / .45 : 1);
    const gr = g.createLinearGradient(B.x - w / 2, 0, B.x + w / 2, 0); gr.addColorStop(0, `rgba(${MAIN},0)`); gr.addColorStop(.5, `rgba(255,255,255,${Math.min(1, k * 2)})`); gr.addColorStop(1, `rgba(${MAIN},0)`);
    g.fillStyle = gr; g.fillRect(B.x - w / 2, -50, w, t.y + t.h + 50);
  }
  if (p.ward > 0) {                                            // 光之護盾：身邊一圈轉動的金色光片
    const x = p.x + p.w / 2, y = p.y + p.h / 2, blink = p.ward < 2 ? (Math.floor(timer * 8) % 2 ? .4 : 1) : 1;
    g.save(); g.globalAlpha = blink;
    g.strokeStyle = `rgba(${MAIN},.5)`; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 40, 0, TAU); g.stroke();
    for (let i = 0; i < 4; i++) { const q = timer * 2 + i * PI / 2; g.fillStyle = `rgba(${LIGHT},.9)`; g.beginPath(); g.arc(x + Math.cos(q) * 40, y + Math.sin(q) * 40, 4, 0, TAU); g.fill(); }
    g.restore();
  }
}

CHARACTERS.zhi = {
  name: '白芷',
  fx: 'holy',                                                     // 特效風格（js/charfx.js）
  tag: '金・治癒聖域',
  desc: '選這個都是gay',
  main: MAIN, deep: '133,77,14',
  scarf: '#eab308', blade: '#fef9c3',
  // 外觀（js/body.js）：白色長袍、金色邊、淺金色頭髮
  look: { hair: '#e8d5a8', hairStyle: 'pony', tie: '#facc15', coat: '#f3efe2', coat2: '#eab308', trim: '#fde68a', pants: '#4a3f2e', boots: '#2e271c', belt: '#a16207', eye: '#a16207', tails: 10 },
  atks: ZATKS, atkSfx, shoot, drawWeapon: drawStaff, weaponGlow, chargePt, onHurt,
  burstColor: LIGHT, burstIn: [MAIN, '133,77,14'],
  mpRate: .7,                                                   // 奧義充能 ×0.8（回血很強，所以充得慢一點）
  skill: {
    cap: ZSK.cap, cd: ZSK.cd, range: ZSK.range, ahead: ZSK.ahead,
    icon: '<path d="M12 4v16"/><path d="M4 12h16"/><circle cx="12" cy="12" r="9"/>',
    cast: skillCast
  },
  init(p) { p.orbs = []; p.sanct = null; p.beams = []; p.ward = 0; },
  update: updateZhi,
  drawWorld,
  burst: zhiBurst
};
})();

// ---- 特殊機制「祈光」（2026-12-25 加；躲了就有效果、不用另外按鍵）----
// 擦彈 → 回復 1/3 格血（每 4 秒最多一次）；黃光彈刀 → 回復 1 格
(() => {
const C = CHARACTERS.zhi, up = C.update, GOLD = '253,224,71';
function heal(n, cdOk) {
  const p = player; if (p.char !== 'zhi' || state !== 'play') return;
  if (cdOk && (p.prayCd || 0) > 0) return;
  if (cdOk) p.prayCd = 4;
  p.hp = Math.min(p.maxHp, p.hp + n);
  texts.push({ x: p.x + p.w / 2, y: p.y - 18, t: .8, m: .8, s: '+' + (n < 1 ? '⅓' : n), col: '160,255,170' });
  pRing(p.x + p.w / 2, p.y + p.h / 2, GOLD); tone(1320, .1, 'sine', .05, 1.5);
}
C.onGraze = () => heal(1 / 3, true);
C.onDeflect = () => heal(1, false);
C.update = dt => { up && up(dt); const p = player; if (p.char === 'zhi' && p.prayCd > 0) p.prayCd -= dt; };
C.desc = '擦彈會回復 1/3 格血（每 4 秒一次），彈刀回 1 格';
})();
