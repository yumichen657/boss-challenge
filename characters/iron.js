// =====================================================================
// 角色：岩鐵（重劍士）
// 橘色特效；武器是雙手大劍。慢、痛、硬：血量 12（其他人 8），移動速度 ×0.88
//
// 沒有普攻（使用者：「把普攻拿掉、角色有機制」）：傷害全部來自格擋 → 攻擊鍵和技能鍵都是「格擋」（按住舉劍）
//   → 想打傷害就要去擋 Boss 的攻擊：躲招＝輸出
// 技能「格擋」：按住舉劍擋（最多 1.6 秒），擋住正面的攻擊（劍鬼的血線也擋得住）；
//   按下的頭 0.22 秒內被打中＝「完美格擋」：慢動作、打碎附近的攻擊物、立刻放出全畫面震波（4），而且技能不用冷卻
//   一般格擋：擋下不扣血，但會被往後推一點；每擋一下存 1 層「震」（最多 4 層），格擋結束（放開、時間到）時
//     放出全畫面震波：傷害＝2＋2×層數（擋 1 下 4、擋 4 下 10）；沒擋到東西就沒有震波；放開後冷卻 2.5 秒
//   全畫面震波：從岩鐵身上往外擴散，整個畫面的敵人都打得到（飛在空中的 Boss 也是），不會打碎攻擊物
// 奧義「山崩」：天上掉下一把巨劍砸向最近的敵人（落下途中碰到 5，落地爆炸再 5），正中間冒出一根大石柱（3），兩邊一路冒出石柱（每根 2）
// 霸體：第三段下砸被打中照樣扣血，但招式不會被打斷
// =====================================================================
(() => {
const MAIN = '251,146,60', LIGHT = '254,215,170', WHITE = '255,255,255', ROCK = '120,90,70';
const GUARD = { max: 1.6, perfect: .22, cd: 2.5, push: 160 };
const SHOCK = { base: 2, per: 2, maxStack: 4, perfect: 4 };     // 震波傷害：一般＝2＋2×層數（最多 4 層），完美格擋＝4

// ---- 姿勢（雙手握大劍：後手也伸到劍柄附近）----
Object.assign(POSES, {
  gs1a: pose({ hx: -4, t: PI - .08, aU: -2.2, aL: -2.45, sw: -2.65, bU: -1.9, bL: -2.25, lT: .6, lS: .1, rT: -.5, rS: -.3 }),      // 橫掃：劍拉到背後上方
  gs1b: pose({ hx: 8, t: PI - .45, aU: 1.4, aL: 1.6, sw: 1.75, bU: 1.2, bL: 1.5, lT: .9, lS: .2, rT: -.7, rS: -.4 }),               // 揮到前面
  gs1c: pose({ hx: 6, t: PI - .5, aU: 1.0, aL: .9, sw: .7, bU: .8, bL: .9, lT: .85, lS: .2, rT: -.65, rS: -.4 }),
  gs2a: pose({ hy: -22, t: PI - .3, aU: .3, aL: .2, sw: -1.15, bU: .3, bL: .3, lT: .8, lS: .1, rT: -.6, rS: -.6 }),                 // 上撩：蹲低、劍拖在後下方
  gs2b: pose({ hy: -29, t: PI + .1, aU: 2.8, aL: 2.9, sw: 3.0, bU: 2.6, bL: 2.8, lT: .3, lS: 0, rT: -.4, rS: -.2 }),               // 往上撩到頭頂
  gs2c: pose({ hy: -28, t: PI + .05, aU: 2.6, aL: 2.5, sw: 2.4, bU: 2.4, bL: 2.4, lT: .3, lS: 0, rT: -.4, rS: -.2 }),
  gs3a: pose({ hy: -24, t: PI + .12, aU: 3.0, aL: 3.4, sw: 3.9, bU: 3.0, bL: 3.3, lT: .7, lS: .1, rT: -.6, rS: -.5 }),             // 下砸：劍高舉到頭後面（蓄力）
  gs3b: pose({ hx: 10, hy: -18, t: PI - .75, aU: 1.2, aL: 1.0, sw: .6, bU: 1.1, bL: .9, lT: 1.1, lS: .3, rT: -.9, rS: -1.1 }),    // 砸到地上
  gsAa: pose({ t: PI + .05, aU: 3.0, aL: 3.3, sw: 3.6, bU: 2.9, bL: 3.2, lT: .9, lS: .1, rT: -.3, rS: -1.0 }),                     // 空中：舉劍
  gsAb: pose({ t: PI - .1, aU: .5, aL: .3, sw: .12, bU: .4, bL: .3, lT: .7, lS: .2, rT: -.4, rS: -1.0 }),                          // 劍尖朝下
  gsGuard: pose({ hy: -24, t: PI - .05, aU: .9, aL: 2.4, sw: 3.1, bU: .8, bL: 2.2, lT: .55, lS: .1, rT: -.45, rS: -.3 })          // 格擋：大劍立在面前
});
const IATKS = {
  n1: { keys: [[.16, 'gs1a', 'io'], [.24, 'gs1b', 'out'], [.48, 'gs1c', 'io']], hits: [[.17, .25, 2, 150, -40, 110]], lunge: [.17, .24, 260], cancel: .34, next: 'n2' },
  n2: { keys: [[.12, 'gs2a', 'io'], [.2, 'gs2b', 'out'], [.44, 'gs2c', 'io']], hits: [[.13, .21, 2, 120, -115, 175]], lunge: [.13, .2, 180], cancel: .32, next: 'n3' },
  n3: { keys: [[.14, 'gs3a', 'io'], [.42, 'gs3a', 'lin'], [.48, 'gs3b', 'out'], [.8, 'gs3b', 'io']], hits: [[.43, .5, 4, 150, -30, 90]],
        lunge: [.43, .48, 500], charge: [.1, .42], cancel: .68, next: null, heavy: true, armor: true, shots: [[.48, 'quake']] },
  air: { keys: [[.08, 'gsAa', 'io'], [.16, 'gsAb', 'out'], [.4, 'gsAb', 'io']], hits: [[.1, .32, 2, 90, -10, 110]], cancel: .4, next: null, shots: [[.12, 'plunge']] }
};
function atkSfx(id) { noiseBurst(id === 'n3' ? .25 : .18, .18, 900); tone(id === 'n2' ? 220 : 140, .15, 'triangle', .08, id === 'n2' ? 1.6 : .6); }

// ---- 大劍的畫法：又寬又長的劍身、粗護手、長劍柄 ----
function drawGreatsword(J, col) {
  const [hx, hy] = J.aH, [tx, ty] = J.tip, L = Math.hypot(tx - hx, ty - hy) || 1, dx = (tx - hx) / L, dy = (ty - hy) / L, nx = -dy, ny = dx, normal = col === '#f4f7ff';
  const base = [hx + dx * 4, hy + dy * 4];
  g.lineCap = 'round';
  g.strokeStyle = normal ? '#3b2a20' : col; g.lineWidth = 3.4; g.beginPath(); g.moveTo(hx - dx * 11, hy - dy * 11); g.lineTo(base[0], base[1]); g.stroke();   // 劍柄（雙手握）
  g.fillStyle = normal ? '#d6d3d1' : col; g.beginPath();                                        // 劍身：寬 7，尖端收窄
  g.moveTo(base[0] + nx * 4.2, base[1] + ny * 4.2); g.lineTo(tx - dx * 8 + nx * 3.6, ty - dy * 8 + ny * 3.6); g.lineTo(tx, ty);
  g.lineTo(tx - dx * 8 - nx * 3.6, ty - dy * 8 - ny * 3.6); g.lineTo(base[0] - nx * 4.2, base[1] - ny * 4.2); g.closePath(); g.fill();
  if (normal) {
    g.strokeStyle = '#78716c'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(base[0], base[1]); g.lineTo(tx - dx * 10, ty - dy * 10); g.stroke();   // 劍脊
    g.strokeStyle = `rgba(${MAIN},.85)`; g.lineWidth = 1; g.beginPath(); g.moveTo(base[0] + nx * 4, base[1] + ny * 4); g.lineTo(tx - dx * 8 + nx * 3.4, ty - dy * 8 + ny * 3.4); g.stroke();   // 刃口的橘光
  }
  g.strokeStyle = normal ? '#b45309' : col; g.lineWidth = 3.2; g.beginPath(); g.moveTo(base[0] + nx * 8, base[1] + ny * 8); g.lineTo(base[0] - nx * 8, base[1] - ny * 8); g.stroke();   // 護手
}
function weaponGlow(J) {
  const [hx, hy] = J.aH, [tx, ty] = J.tip;
  g.strokeStyle = `rgba(${MAIN},.9)`; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(hx, hy); g.lineTo(tx, ty); g.stroke();
}

// ---- 震地波、反擊劍氣（主角放出去的東西，存在 player.waves）----
function hitAll(w, box) {                                    // 打中範圍內的敵人（每個目標只算一次），也順便打碎攻擊物
  for (const t of allTargets()) {
    if (w.hit.includes(t) || !overlap(box, t)) continue;
    w.hit.push(t); hitTarget(t, w.dmg, box, w.skill); hitFX(box, w.dmg >= 3, t);
  }
  if (BD.slashHazards) BD.slashHazards(box);
}
function shoot(kind) {
  const p = player;
  if (kind === 'quake') {                                    // 第三段砸地：往前跑的震地波
    const x = p.face > 0 ? p.x + p.w + 40 : p.x - 40, gy = floorBelow(x, p.y + p.h - 4);
    p.waves.push({ type: 'quake', x, y: gy, dir: p.face, life: .55, max: .55, dmg: 1, hit: [] });
    shake = Math.max(shake, 12); SFX.slam(); dust(x, gy, 10); pSpark(x, gy, 14, LIGHT, 600, .9, -PI / 2);
    for (let i = 0; i < 6; i++) parts.push({ x: x + rand(-20, 20), y: gy, vx: p.face * rand(60, 260), vy: rand(-420, -200), life: .6, max: .6, c: ROCK, r: rand(2.5, 5), grav: 1 });
  } else if (kind === 'plunge') { p.vy = 1100; }             // 空中攻擊：往下砸
}
function shockwave(dmg, big) {                              // 全畫面震波：傷害立刻打到整個畫面的敵人，畫面上是一圈一圈往外擴散的橘光＋地面碎石
  const p = player, x = p.x + p.w / 2, y = p.y + p.h / 2;
  hitAll({ hit: [], dmg }, { x: -200, y: -600, w: VW + 400, h: GROUND + 600 });
  p.waves.push({ type: 'shock', x, y, life: .6, max: .6, dmg, big, hit: [] });
  shake = Math.max(shake, big ? 16 : 8 + dmg); SFX.slam(); tone(70 + dmg * 8, .5, 'sawtooth', .12, .5); noiseBurst(.3, .2, 700);
  pFlare(x, y, big ? 260 : 180, MAIN, .3); for (let i = 0; i < 3; i++) pRing(x, y, i ? MAIN : WHITE, i * .07);
  for (let i = 0; i < 14; i++) { const gx = rand(20, VW - 20); parts.push({ x: gx, y: GROUND, vx: rand(-40, 40), vy: rand(-520, -220), life: .7, max: .7, c: ROCK, r: rand(2.5, 5), grav: 1 }); }
  texts.push({ x, y: p.y - 30, t: .8, m: .8, s: `震 ${dmg}`, col: LIGHT, big });
}
function updateWaves(dt) {
  const p = player;
  for (const w of p.waves) {
    w.life -= dt;
    if (w.type === 'quake') { w.x += w.dir * 560 * dt; hitAll(w, { x: w.x - 22, y: w.y - 44, w: 44, h: 44 }); if (Math.random() < .7) parts.push({ x: w.x + rand(-10, 10), y: w.y, vx: rand(-40, 40), vy: rand(-260, -120), life: .4, max: .4, c: ROCK, r: rand(2, 4), grav: 1 }); }
    else if (w.type === 'shock') { /* 傷害在放出來那一下就算了，這裡只是畫面 */ }
    else if (w.type === 'pillar') {                          // 奧義的石柱：時間到才冒出來
      if (w.delay > 0) { w.delay -= dt; w.life = w.max; continue; }
      if (!w.up) { w.up = true; shake = Math.max(shake, 5); dust(w.x, GROUND, 6); tone(90, .2, 'sine', .15, .5); }
      if (w.life > w.max - .2) hitAll(w, { x: w.x - 26, y: GROUND - 150, w: 52, h: 150 });
    } else if (w.type === 'bigsword') {                      // 奧義的巨劍：從天上掉下來
      w.vy += 5200 * dt; w.y += w.vy * dt;
      hitAll(w, { x: w.x - 24, y: w.y - 190, w: 48, h: 190 });
      if (w.y >= GROUND) { w.y = GROUND; impact(w); w.dead = true; }
    }
    if (w.life <= 0 && w.type !== 'bigsword') w.dead = true;
  }
  p.waves = p.waves.filter(w => !w.dead);
}
function impact(w) {                                         // 巨劍落地：範圍傷害＋兩邊一路冒石柱
  const box = { x: w.x - 170, y: GROUND - 220, w: 340, h: 220 };
  hitAll({ hit: [], dmg: 5, skill: true }, box);           // 落地爆炸另外算（落下時打中的目標也會再被炸到）
  shake = 22; SFX.slam(); tone(55, .8, 'sawtooth', .25, .5); noiseBurst(.6, .3, 600);
  pFlare(w.x, GROUND - 40, 300, MAIN, .35); pSpark(w.x, GROUND, 40, LIGHT, 1100, .9, -PI / 2);
  for (let i = 0; i < 3; i++) pRing(w.x, GROUND - 10, i ? MAIN : WHITE, i * .08);
  makeCrack(w.x, GROUND);
  player.waves.push({ type: 'pillar', x: w.x, delay: .05, life: .7, max: .7, dmg: 3, skill: true, hit: [] });   // 正中間的大石柱
  for (let i = 1; i <= 6; i++) for (const s of [-1, 1]) {
    const x = w.x + s * i * 95; if (x < 20 || x > VW - 20) continue;
    player.waves.push({ type: 'pillar', x, delay: .05 + i * .08, life: .7, max: .7, dmg: 2, skill: true, hit: [] });
  }
}
function drawWaves() {
  for (const w of player.waves) {
    const k = clamp(w.life / w.max, 0, 1);
    if (w.type === 'quake') {                                // 震地波：一排往上翹的碎石＋橘光
      g.fillStyle = `rgba(${MAIN},${.45 * k})`; g.beginPath(); g.ellipse(w.x, w.y - 6, 36, 14, 0, 0, TAU); g.fill();
      g.fillStyle = `rgba(90,62,45,${k})`;
      for (let i = -2; i <= 2; i++) { const x = w.x + i * 11, h = 26 - Math.abs(i) * 7; g.beginPath(); g.moveTo(x - 6, w.y); g.lineTo(x, w.y - h); g.lineTo(x + 6, w.y); g.fill(); }
    } else if (w.type === 'shock') {                         // 全畫面震波：三圈往外擴散到整個畫面的橘色光環＋地面一條亮線
      const u = 1 - k, R = 40 + u * 1600;
      g.lineWidth = w.big ? 10 : 7;
      for (let i = 0; i < 3; i++) { const r = R - i * 70; if (r <= 0) continue; g.strokeStyle = `rgba(${i ? MAIN : LIGHT},${(.75 - i * .2) * k})`; g.beginPath(); g.arc(w.x, w.y, r, 0, TAU); g.stroke(); }
      g.fillStyle = `rgba(${MAIN},${.5 * k})`; g.fillRect(w.x - R, GROUND - 3, R * 2, 6);
    } else if (w.type === 'pillar' && w.delay <= 0) {        // 石柱：從地面冒出來，再慢慢沉回去
      const up = EASE.out(clamp((w.max - w.life) / .12, 0, 1)) * Math.min(1, w.life / .25), h = 150 * up;
      g.fillStyle = '#5b4636'; g.beginPath(); g.moveTo(w.x - 24, GROUND); g.lineTo(w.x - 16, GROUND - h); g.lineTo(w.x, GROUND - h - 18 * up); g.lineTo(w.x + 16, GROUND - h); g.lineTo(w.x + 24, GROUND); g.closePath(); g.fill();
      g.strokeStyle = `rgba(${MAIN},${.8 * up})`; g.lineWidth = 2; g.beginPath(); g.moveTo(w.x - 4, GROUND); g.lineTo(w.x + 3, GROUND - h * .5); g.lineTo(w.x - 2, GROUND - h * .9); g.stroke();   // 裂縫裡的岩漿光
    } else if (w.type === 'bigsword') {                      // 巨劍：劍尖朝下，比整個人大好幾倍
      g.save(); g.translate(w.x, w.y);
      const gr = g.createLinearGradient(0, -260, 0, 0); gr.addColorStop(0, `rgba(${MAIN},0)`); gr.addColorStop(1, `rgba(${MAIN},.5)`);
      g.fillStyle = gr; g.fillRect(-30, -420, 60, 420);                                         // 落下的光痕
      g.fillStyle = '#e7e5e4'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-20, -40); g.lineTo(-20, -190); g.lineTo(20, -190); g.lineTo(20, -40); g.closePath(); g.fill();
      g.strokeStyle = `rgb(${MAIN})`; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -6); g.lineTo(0, -185); g.stroke();
      g.fillStyle = '#b45309'; g.fillRect(-46, -200, 92, 12);                                   // 護手
      g.fillStyle = '#3b2a20'; g.fillRect(-7, -260, 14, 60);                                    // 劍柄
      g.restore();
    }
  }
}

// ---- 技能「格擋」----
function guardPress() {
  const p = player;
  p.atk = null; p.guard = { t: 0, blocked: 0 };
  tone(300, .08, 'square', .05, 1.4);
}
function guardEnd() {
  const p = player, G = p.guard; if (!G) return;
  if (!G.perfect) {
    p.charges = 0; p.chargeT = 0;                            // 完美格擋過：不用冷卻
    if (G.blocked > 0) shockwave(SHOCK.base + SHOCK.per * Math.min(SHOCK.maxStack, G.blocked));   // 一般格擋結束：擋下幾次（層數）震波就多痛
  }
  p.guard = null;
}
function onHurt(dmg, fromX) {
  const p = player, G = p.guard; if (!G) return false;
  const px = p.x + p.w / 2, front = fromX === undefined || Math.abs(fromX - px) < 30 || Math.sign(fromX - px) === p.face;
  if (!front) return false;                                  // 背後打來的擋不住
  if (G.t <= GUARD.perfect) {                                // ---- 完美格擋 ----
    G.perfect = true; p.inv = .5; dodgeSlow = .4;
    const x = px + p.face * 22, y = p.y + p.h * .4;
    texts.push({ x, y: p.y - 18, t: .9, m: .9, s: '完美格擋', col: LIGHT, big: true });
    pFlare(x, y, 180, MAIN, .3); pFlare(x, y, 90, WHITE, .2); pSpark(x, y, 28, LIGHT, 900, PI);
    for (let i = 0; i < 3; i++) pRing(x, y, i ? MAIN : WHITE, i * .07);
    if (BD.slashHazards) BD.slashHazards({ x: px - 140, y: p.y - 110, w: 280, h: 220 });   // 打碎身邊的攻擊物
    shockwave(SHOCK.perfect, true);                           // 完美格擋：立刻放全畫面震波
    tone(1800, .1, 'square', .06, .6); tone(900, .25, 'triangle', .08, .5); shake = Math.max(shake, 10);
    p.charges = 1; p.mp = Math.min(100, p.mp + 15);
    guardEnd();
  } else {                                                   // ---- 一般格擋：不扣血、往後推、格擋時間被扣掉一點 ----
    p.inv = .35; p.vx = -p.face * GUARD.push; G.t += .35; G.blocked++;   // 存 1 點反擊（格擋結束時放出去）
    const x = px + p.face * 20, y = p.y + p.h * .4;
    pSpark(x, y, 12, LIGHT, 500, .8, p.face > 0 ? PI : 0); pFlare(x, y, 70, MAIN, .15);
    texts.push({ x, y: p.y - 12, t: .6, m: .6, s: `震 ×${Math.min(SHOCK.maxStack, G.blocked)}`, col: LIGHT });
    tone(700, .08, 'square', .05, .5); shake = Math.max(shake, 5);
  }
  return true;
}

// ---- 奧義「山崩」----
function ironBurst() {
  const p = player;
  p.mp = 0; p.atk = null; p.guard = null;
  hitstop = .3; shake = 14; SFX.burst2(); tone(70, 1, 'sawtooth', .2, .5);
  cutText.innerHTML = '<small>奧 義</small>山崩'; cutText.classList.remove('pink', 'green', 'red', 'gold'); cutText.classList.add('orange');
  cutText.style.transition = 'none'; cutText.style.opacity = 1; cutText.style.transform = 'translateX(-50%) scale(1.15)';
  setTimeout(() => { cutText.style.transition = 'opacity .5s, transform .5s'; cutText.style.opacity = 0; cutText.style.transform = 'translateX(-50%) scale(1)'; }, 650);
  flashEl.style.background = '#fdba74'; flashEl.style.transition = 'none'; flashEl.style.opacity = .6;
  setTimeout(() => { flashEl.style.transition = 'opacity .5s'; flashEl.style.opacity = 0; setTimeout(() => { flashEl.style.background = '#fff'; flashEl.style.transition = ''; }, 520); }, 60);
  // 巨劍落在最近的敵人身上（Boss 無敵時改砸分身）
  const ts = allTargets(), ok = ts.filter(t => !(t === boss && BD.immune && BD.immune(t))), list = ok.length ? ok : ts, px = p.x + p.w / 2;
  const t = list.length ? list.reduce((a, c) => Math.abs(c.x + c.w / 2 - px) < Math.abs(a.x + a.w / 2 - px) ? c : a) : null;
  const x = t ? t.x + t.w / 2 : clamp(px + p.face * 260, 60, VW - 60);
  p.waves.push({ type: 'bigsword', x, y: -280, vy: 600, life: 2, max: 2, dmg: 5, skill: true, hit: [] });
  for (let i = 0; i < 3; i++) pRing(px, p.y + p.h / 2, LIGHT, i * .1);
}

function updateIron(dt) {
  const p = player;
  if (p.char !== 'iron') return;
  const S = CHARACTERS.iron.skill;
  // 攻擊鍵也是格擋：按住舉劍、放開收劍（沒有普攻）
  if (keys.attack && !p.guard && !p.atkGuard && p.charges > 0 && state === 'play' && !cut && p.hurtT <= 0) { guardPress(); p.atkGuard = true; }
  if (p.atkGuard && !keys.attack) { p.atkGuard = false; if (p.guard) guardEnd(); }
  if (!p.guard && !keys.attack) p.atkGuard = false;
  if (p.guard) {
    p.guard.t += dt;
    if (p.atk) guardEnd();                                   // 出手攻擊就收起格擋
    else if (p.guard.t >= GUARD.max) guardEnd();              // 最多擋 1.6 秒
    else if (Math.random() < dt * 20) parts.push({ x: p.x + p.w / 2 + p.face * rand(14, 26), y: p.y + rand(0, p.h), vx: p.face * 40, vy: rand(-30, 30), life: .25, max: .25, c: MAIN, r: rand(1.5, 2.5) });
  } else if (p.charges < S.cap) { p.chargeT += dt; if (p.chargeT >= S.cd) { p.charges++; p.chargeT = 0; SFX.ready(); } }
  updateWaves(dt);
}
function drawWorld() {
  drawWaves();
  const p = player;
  if (p && p.guard) {                                        // 格擋：面前一面橘色的弧形光盾（完美格擋的時間內特別亮）
    const x = p.x + p.w / 2 + p.face * 18, y = p.y + p.h * .45, perfect = p.guard.t <= GUARD.perfect;
    g.save(); g.translate(x, y); g.scale(p.face, 1);
    g.strokeStyle = `rgba(${perfect ? WHITE : MAIN},${perfect ? .95 : .6})`; g.lineWidth = perfect ? 5 : 3;
    g.beginPath(); g.arc(-22, 0, 44, -1.0, 1.0); g.stroke();
    g.fillStyle = `rgba(${MAIN},${perfect ? .3 : .15})`; g.beginPath(); g.arc(-22, 0, 44, -1.0, 1.0); g.arc(-30, 0, 38, .9, -.9, true); g.closePath(); g.fill();
    g.restore();
  }
}

CHARACTERS.iron = {
  name: '岩鐵',
  fx: 'stone',                                                     // 特效風格（js/charfx.js）
  tag: '橘・重劍格擋',
  desc: '沒有普攻：擋下攻擊放出全畫面震波',
  main: MAIN, deep: '124,45,18',
  scarf: '#c2410c', blade: '#e7e5e4',
  look: { hair: '#2b211b', hairStyle: 'short', coat: '#7c2d12', coat2: '#fb923c', trim: '#fde68a', pants: '#292524', boots: '#1c1917', belt: '#57534e', eye: '#9a3412', tails: 6 },
  maxHp: 12, speed: .88, swLen: 62,
  atks: IATKS, atkSfx, shoot, drawWeapon: drawGreatsword, weaponGlow, guardPose: 'gsGuard', onHurt,
  noAtk: true,                                                     // 沒有普攻：攻擊鍵＝格擋
  atkIcon: '<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/><path d="M12 7v10"/>',
  burstColor: LIGHT, burstIn: [MAIN, '124,45,18'],
  skill: {
    hold: true, cap: 1, cd: GUARD.cd, range: 0, ahead: 0,
    icon: '<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/><path d="M12 7v10"/>',
    press: guardPress, release: guardEnd, cast() {}
  },
  init(p) { p.waves = []; p.guard = null; p.atkGuard = false; },
  update: updateIron,
  drawWorld,
  burst: ironBurst
};
})();
