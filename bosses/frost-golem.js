// =====================================================================
// Boss：霜之巨像（frost-golem）
// 整個檔案包在 (() => { ... })() 裡，裡面的函式名稱不會跟別的 Boss 撞名；
// 最後把需要給遊戲用的東西登記到 BOSSES 表
// =====================================================================
(() => {
// 前搖（出招前的準備動作）和後搖（出招後的破綻）秒數；第二階段乘上 0.85
// 難度以劍鬼為標準：前搖、後搖大約是劍鬼的長度，出完招常常直接接下一招
const WINDUP = { charge: .68, icicles: .66, slam: .6, shards: .56, spikes: .64 };
const RECOVER = { charge: .95, icicles: .6, slam: .7, shards: .5, spikes: .65 };
const CHAIN = [.6, .75];                                 // 後搖結束直接接下一招的機率（第一、第二階段）
const PK = () => boss.phase === 2 ? .8 : 1;              // 第二階段前搖、後搖 ×0.8
const ATK_NAME = { charge: '衝撞', icicles: '冰柱雨', slam: '震地', shards: '冰晶彈', spikes: '冰刺' };
const recover = a => setBoss(a === 'charge' ? 'stun' : 'recover', RECOVER[a] * PK());
const ATTACKS1 = ['charge', 'icicles', 'slam', 'shards'];
const ATTACKS2 = ['charge', 'icicles', 'slam', 'shards', 'spikes', 'spikes'];
function pickAttack() {
  const list = (boss.phase === 1 ? ATTACKS1 : ATTACKS2).filter(a => a !== boss.last);
  const a = list[Math.floor(Math.random() * list.length)];
  boss.last = a; return a;
}

function startAtk() { const a = pickAttack(); setBoss('tele_' + a, WINDUP[a] * PK()); }

function updateBoss(dt) {
  const b = boss, p = player, P2 = b.phase === 2, spd = P2 ? 1.1 : 1;
  b.flash -= dt; b.t -= dt * (b.st === 'idle' || b.st === 'walk' ? spd : 1);
  const toP = (p.x + p.w / 2) - (b.x + b.w / 2);
  const faceP = () => { b.face = toP > 0 ? 1 : -1; };
  b.shakeX = 0; b.eye += ((b.st.startsWith('tele') || b.st === 'roar' ? 1 : b.st === 'recover' || b.st === 'stun' ? .1 : .45) - b.eye) * dt * 6;
  if (b.st.startsWith('tele') && !b.sub) { b.sub = 1; SFX.windup(b.tMax); }
  // 後搖時肩膀冒白氣（喘氣）
  if ((b.st === 'recover' || b.st === 'stun') && Math.random() < dt * 14)
    parts.push({ x: b.x + b.w / 2 + rand(-55, 55), y: b.y + 20, vx: rand(-15, 15), vy: rand(-70, -40), life: .9, max: .9, c: '220,235,255', r: rand(5, 10), puff: 1 });

  switch (b.st) {
    case 'intro': if (b.t <= 0) setBoss('idle', .4); break;
    case 'idle': faceP(); if (b.t <= 0) setBoss('walk', rand(.2, .45)); break;
    case 'walk':
      faceP(); b.x += b.face * (P2 ? 150 : 120) * dt; b.x = clamp(b.x, 10, VW - 10 - b.w);
      if (b.t <= 0 || Math.abs(toP) < 90) { const a = pickAttack(); startAtk(); }
      break;

    // ---- 衝撞：後仰蓄力 → 全速衝到牆邊 → 撞牆暈眩 ----
    case 'tele_charge': faceP(); b.shakeX = Math.sin(b.t * 80) * 3; b.arm = -1; if (b.t <= 0) { setBoss('charge', 4); b.vx = b.face * (P2 ? 640 : 540); SFX.dash(); } break;
    case 'charge':
      b.x += b.vx * dt;
      if (Math.random() < .8) dust(b.x + (b.face > 0 ? 0 : b.w), GROUND, 1);
      if (b.x < 10 || b.x + b.w > VW - 10) {
        b.x = clamp(b.x, 10, VW - 10 - b.w); shake = 12; SFX.slam();
        for (let i = 0; i < 3; i++) { const x = rand(40, VW - 40); hazards.push({ type: 'icicle', x, y: -40, vy: 0, warn: .8 + i * .15, active: false, landY: surfaceY(x) }); }
        recover('charge');
      }
      break;
    case 'stun': b.arm *= .95; if (b.t <= 0) setBoss('idle', .2); break;

    // ---- 冰柱雨：舉手 → 地上出現警告 → 冰柱落下 ----
    case 'tele_icicles': b.arm = 1; b.shakeX = Math.sin(b.t * 60) * 1.5; if (b.t <= 0) {
      const n = P2 ? 9 : 7;
      const xs = [p.x + p.w / 2];                         // 一定有一根瞄準玩家
      for (let i = 1; i < n; i++) xs.push(rand(30, VW - 30));
      xs.forEach((x, i) => hazards.push({ type: 'icicle', x, y: -50, vy: 0, warn: .95 + i * (P2 ? .09 : .12), active: false, landY: surfaceY(x) }));
      recover('icicles');
    } break;

    // ---- 震地：蹲下 → 跳到半空追蹤玩家 → 砸下來 → 兩道衝擊波往左右跑 ----
    case 'tele_slam': b.arm = 1; b.shakeX = Math.sin(b.t * 70) * 2; if (b.t <= 0) { setBoss('slam_up', .5); b.vy = -1250; SFX.jump(); } break;
    case 'slam_up':
      b.y += b.vy * dt; b.vy = Math.min(0, b.vy + 2600 * dt);
      b.x += clamp(toP, -1, 1) * Math.min(Math.abs(toP), 600 * dt);   // 在空中追蹤玩家
      b.x = clamp(b.x, 10, VW - 10 - b.w);
      if (b.t <= 0) setBoss('slam_hang', P2 ? .35 : .45);
      break;
    case 'slam_hang': if (b.t > b.tMax * .4) b.x += clamp(toP, -1, 1) * Math.min(Math.abs(toP), 260 * dt); b.x = clamp(b.x, 10, VW - 10 - b.w); if (b.t <= 0) { setBoss('slam_down', 2); b.vy = 1500; } break;
    case 'slam_down':
      b.y += b.vy * dt;
      if (b.y + b.h >= GROUND) {
        b.y = GROUND - b.h; shake = 16; SFX.slam(); dust(b.x + b.w / 2, GROUND, 24);
        const cx = b.x + b.w / 2, sp = P2 ? 400 : 340;
        hazards.push({ type: 'wave', x: cx, dir: -1, sp, h: 38 }, { type: 'wave', x: cx, dir: 1, sp, h: 38 });
        if (P2) setTimeout(() => { if (state === 'play') hazards.push({ type: 'wave', x: cx, dir: -1, sp: 260, h: 30 }, { type: 'wave', x: cx, dir: 1, sp: 260, h: 30 }); }, 600);
        recover('slam');
      }
      break;

    // ---- 冰晶彈：朝玩家方向射出扇形冰晶 ----
    case 'tele_shards': faceP(); b.arm = .5; if (b.t <= 0) {
      const n = P2 ? 6 : 4, base = Math.atan2((p.y + p.h / 2) - (b.y + 60), toP), spread = P2 ? .8 : .6;
      for (let i = 0; i < n; i++) {
        const a = base + (i / (n - 1) - .5) * spread, s = P2 ? 310 : 260;
        hazards.push({ type: 'shard', x: b.x + b.w / 2 + b.face * 50, y: b.y + 60, vx: Math.cos(a) * s, vy: Math.sin(a) * s, rot: a });
      }
      SFX.shatter(); recover('shards');
    } break;

    // ---- 冰刺（第二階段）：從 Boss 腳下開始，冰刺一根接一根往玩家方向冒出來 ----
    case 'tele_spikes': faceP(); b.arm = -.5; b.shakeX = Math.sin(b.t * 90) * 2; if (b.t <= 0) {
      shake = 8; SFX.slam();
      const start = b.x + b.w / 2, dir = b.face;
      for (let i = 1; i < 22; i++) {
        const x = start + dir * (i * 70);
        if (x < 0 || x > VW) break;
        hazards.push({ type: 'spike', x, t: 0, delay: i * .11, warn: .6, up: .4 });
      }
      recover('spikes');
    } break;

    case 'recover': b.arm *= .95; if (b.t <= 0) { if (Math.random() < CHAIN[P2 ? 1 : 0]) { faceP(); startAtk(); } else setBoss('idle', P2 ? .15 : .25); } break;

    // ---- 第二階段：咆哮，把玩家震開，眼睛變紅 ----
    case 'roar':
      b.shakeX = Math.sin(b.t * 90) * 4; shake = Math.max(shake, 5);
      if (b.t < 1.4 && !b.sub) { b.sub = 1; const dx = (p.x + p.w / 2) - (b.x + b.w / 2); p.vx = (dx > 0 ? 1 : -1) * 520; p.vy = -300; p.ground = false;
        for (let i = 0; i < 3; i++) ring(b.x + b.w / 2, b.y + 70, '255,140,160', i * .15); }
      if (b.t <= 0) setBoss('idle', .2);
      break;
    case 'dead': b.shakeX = Math.sin(b.t * 60) * 3; if (Math.random() < .5) shatter(b.x + rand(0, b.w), b.y + rand(0, b.h), 2); break;
  }

  // 只有「衝撞」和「砸下來」時撞到身體才會受傷；平常碰到只會被推開
  const body = { x: b.x + 14, y: b.y + 16, w: b.w - 28, h: b.h - 16 };
  if (overlap(p, body)) {
    if (b.st === 'charge' || b.st === 'slam_down') hurtPlayer(1, b.x + b.w / 2);
    else if (!['dead', 'intro'].includes(b.st) && p.dashT <= 0 && p.y + p.h > b.y + 40) {
      if (p.x + p.w / 2 < b.x + b.w / 2) p.x = Math.min(p.x, body.x - p.w); else p.x = Math.max(p.x, body.x + body.w);
      p.x = clamp(p.x, 8, VW - 8 - p.w);
    }
  }
}

function hzBox(h) {
  if (h.type === 'icicle') return { x: h.x - 10, y: h.y - 34, w: 20, h: 40 };
  if (h.type === 'wave') return { x: h.x - 16, y: GROUND - h.h, w: 32, h: h.h };
  if (h.type === 'spike') { const k = spikeH(h); return { x: h.x - 18, y: GROUND - 74 * k, w: 36, h: 74 * k }; }
  if (h.type === 'shard') return { x: h.x - 8, y: h.y - 8, w: 16, h: 16 };
}
function spikeH(h) {                                  // 冰刺現在冒出來的高度（0～1）
  const t = h.t - h.delay - h.warn;
  if (t < 0) return 0;
  if (t < .08) return t / .08;
  if (t < h.up) return 1;
  return Math.max(0, 1 - (t - h.up) / .15);
}
function updateHazards(dt) {
  for (const h of hazards) {
    if (h.dead) continue;
    if (h.type === 'icicle') {
      if (h.warn > 0) { h.warn -= dt; if (h.warn <= 0) h.active = true; continue; }
      h.vy += 2400 * dt; h.y += h.vy * dt;
      if (h.y >= (h.landY ?? GROUND)) { h.dead = true; shatter(h.x, (h.landY ?? GROUND) - 6, 10); SFX.shatter(); }   // 樓層可以擋冰柱
    } else if (h.type === 'wave') {
      h.x += h.dir * h.sp * dt;
      if (Math.random() < .6) parts.push({ x: h.x, y: GROUND - rand(0, h.h), vx: -h.dir * rand(20, 80), vy: rand(-80, -20), life: .4, max: .4, c: '190,225,255', r: rand(1.5, 3.5) });
      if (h.x < -30 || h.x > VW + 30) h.dead = true;
    } else if (h.type === 'spike') {
      h.t += dt; if (h.t > h.delay + h.warn + h.up + .2) h.dead = true;
    } else if (h.type === 'shard') {
      h.x += h.vx * dt; h.y += h.vy * dt; h.rot += dt * 8;
      if (h.y > GROUND || PLATS.some(pl => h.x > pl.x && h.x < pl.x + pl.w && h.y > pl.y && h.y < pl.y + 18)) { h.dead = true; shatter(h.x, h.y, 5); }
      if (h.x < -40 || h.x > VW + 40 || h.y < -40) h.dead = true;
    }
    const box = hzBox(h);
    if (box && box.h > 0 && (h.type !== 'icicle' || h.active) && overlap(player, box)) { hurtPlayer(1, h.x); if (h.type === 'shard') h.dead = true; }
  }
  hazards = hazards.filter(h => !h.dead);
}

function drawBoss() {
  const b = boss, P2 = b.phase === 2;
  if (b.st === 'dead' && b.t < 1.6) { g.globalAlpha = Math.max(0, b.t / 1.6); }
  // 跳在空中時，地上有影子告訴玩家會砸在哪裡
  if (b.st.startsWith('slam_')) {
    const k = clamp(1 - (GROUND - b.h - b.y) / 500, .2, 1);
    g.fillStyle = `rgba(255,90,120,${.15 + .35 * k})`; g.beginPath(); g.ellipse(b.x + b.w / 2, GROUND + 3, b.w * .6 * k + 20, 7, 0, 0, 7); g.fill();
  }
  const tele = b.st.startsWith('tele'), k = tele ? clamp(1 - b.t / b.tMax, 0, 1) : 0, tired = b.st === 'recover' || b.st === 'stun';
  // 前搖：身上發光的氣場，越接近出手越亮
  if (tele) {
    const ag = g.createRadialGradient(b.x + b.w / 2, b.y + b.h / 2, 20, b.x + b.w / 2, b.y + b.h / 2, 150 + 40 * k);
    const ac2 = b.phase === 2 ? '255,90,120' : '150,210,255';
    ag.addColorStop(0, `rgba(${ac2},${.15 + .35 * k})`); ag.addColorStop(1, `rgba(${ac2},0)`);
    g.fillStyle = ag; g.fillRect(b.x - 140, b.y - 140, b.w + 280, b.h + 280);
    if (b.st === 'tele_charge') {                        // 衝撞路線：地上的紅色箭頭
      const x0 = b.face > 0 ? b.x + b.w : 10, x1 = b.face > 0 ? VW - 10 : b.x;
      g.fillStyle = `rgba(255,80,110,${.12 + .25 * k})`; g.fillRect(x0, GROUND - b.h + 30, x1 - x0, b.h - 30);
    }
  }
  const sqY = tele ? 1 - .1 * k : tired ? .95 + .012 * Math.sin(timer * 3) : 1, sqX = tele ? 1 + .06 * k : 1;
  g.save(); g.translate(b.x + b.w / 2 + b.shakeX, b.y + b.h); g.scale(b.face * sqX, sqY);
  if (tele) g.rotate(-.08 * k);                         // 前搖時往後仰
  const body = b.flash > 0 ? '#ffffff' : null;
  const iceA = P2 ? '#7fa6e6' : '#8fc3f0', iceB = P2 ? '#3c4f9c' : '#4f7fc4';
  const gr = g.createLinearGradient(-60, -170, 60, 0); gr.addColorStop(0, body || iceA); gr.addColorStop(1, body || iceB);
  // 腿
  g.fillStyle = body || '#46689f'; g.fillRect(-46, -40, 30, 40); g.fillRect(16, -40, 30, 40);
  // 身體（大塊冰岩）
  g.fillStyle = gr; g.beginPath();
  g.moveTo(-58, -40); g.lineTo(-64, -120); g.lineTo(-40, -158); g.lineTo(0, -170); g.lineTo(42, -156); g.lineTo(64, -118); g.lineTo(56, -40); g.closePath(); g.fill();
  // 身上的裂紋和反光
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(-30, -150); g.lineTo(-18, -110); g.lineTo(-30, -80); g.moveTo(20, -140); g.lineTo(10, -100); g.stroke();
  g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.moveTo(-50, -118); g.lineTo(-36, -150); g.lineTo(-26, -146); g.lineTo(-40, -110); g.fill();
  // 肩膀上的冰晶
  g.fillStyle = body || (P2 ? '#b9a8ff' : '#d4ecff');
  [[-52, -138, -1], [50, -136, 1]].forEach(([x, y, s]) => { g.beginPath(); g.moveTo(x, y); g.lineTo(x + s * 14, y - 36); g.lineTo(x + s * 22, y + 2); g.fill(); g.beginPath(); g.moveTo(x + s * 4, y + 4); g.lineTo(x + s * 2, y - 24); g.lineTo(x + s * 12, y + 4); g.fill(); });
  // 手臂（舉起、往後、往前）
  const armY = -110 - b.arm * 40;
  g.fillStyle = body || '#5d86c8';
  g.save(); g.translate(58, -120); g.rotate(-b.arm * .9 + .2); g.fillRect(-10, 0, 22, 70); g.fillStyle = body || '#a6d2ff'; g.fillRect(-14, 62, 30, 24); g.restore();
  g.save(); g.translate(-58, -120); g.rotate(b.arm * .9 - .2); g.fillStyle = body || '#5d86c8'; g.fillRect(-12, 0, 22, 70); g.fillStyle = body || '#a6d2ff'; g.fillRect(-16, 62, 30, 24); g.restore();
  // 眼睛：蓄力時變亮，第二階段變紅
  const ec = P2 ? '255,90,120' : '200,240,255';
  const eg = g.createRadialGradient(20, -134, 0, 20, -134, 26 * b.eye + 6);
  eg.addColorStop(0, `rgba(${ec},${.9 * b.eye})`); eg.addColorStop(1, `rgba(${ec},0)`);
  g.fillStyle = eg; g.fillRect(-20, -170, 80, 80);
  g.fillStyle = `rgb(${ec})`; g.fillRect(10, -138, 22, 6); g.fillRect(-14, -138, 14, 6);
  g.restore(); g.globalAlpha = 1;
  // 前搖：頭上的「！」和招式名稱
  if (tele) {
    const bx = b.x + b.w / 2, by = b.y - 30 - Math.abs(Math.sin(timer * 12)) * 8, a = b.st.slice(5);
    g.textAlign = 'center'; g.font = `900 ${84 + 30 * k}px system-ui`;
    g.lineWidth = 8; g.strokeStyle = 'rgba(10,15,35,.85)'; g.strokeText('！', bx, by);
    g.fillStyle = b.phase === 2 ? '#ff6f8a' : '#ffe48a'; g.fillText('！', bx, by);
    g.font = '900 32px system-ui'; g.lineWidth = 6; g.strokeText(ATK_NAME[a] || '', bx, by - 96); g.fillStyle = '#eef4ff'; g.fillText(ATK_NAME[a] || '', bx, by - 96);
  }
  // 後搖：頭上的「…」，代表現在是攻擊的好機會
  if (b.st === 'recover') { g.textAlign = 'center'; g.font = '900 52px system-ui'; g.fillStyle = 'rgba(220,235,255,.8)'; g.fillText('…', b.x + b.w / 2, b.y - 20); }
  // 暈眩時頭上轉圈圈
  if (b.st === 'stun') for (let i = 0; i < 3; i++) { const a = timer * 6 + i * 2.1; g.fillStyle = '#ffe48a'; g.beginPath(); g.arc(b.x + b.w / 2 + Math.cos(a) * 30, b.y - 10 + Math.sin(a) * 8, 4, 0, 7); g.fill(); }
}

function drawHazards() {
  for (const h of hazards) {
    if (h.type === 'icicle') {
      if (h.warn > 0) {                               // 地上的紅色警告，越接近掉落閃越快
        const a = .35 + .35 * Math.sin(timer * (14 + 20 / Math.max(.1, h.warn)));
        const ly = h.landY ?? GROUND;
        g.fillStyle = `rgba(255,80,110,${a})`; g.fillRect(h.x - 16, ly - 3, 32, 5);
        g.fillStyle = `rgba(255,80,110,${a * .25})`; g.fillRect(h.x - 2, 0, 4, ly);
        continue;
      }
      g.fillStyle = '#d9f0ff'; g.beginPath(); g.moveTo(h.x - 10, h.y - 36); g.lineTo(h.x + 10, h.y - 36); g.lineTo(h.x, h.y + 6); g.fill();
      g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(h.x - 3, h.y - 34, 3, 24);
    } else if (h.type === 'wave') {
      const gr = g.createLinearGradient(0, GROUND - h.h, 0, GROUND); gr.addColorStop(0, 'rgba(220,240,255,.95)'); gr.addColorStop(1, 'rgba(120,180,240,.7)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(h.x - 22, GROUND);
      g.lineTo(h.x - 10, GROUND - h.h * .7); g.lineTo(h.x - 2, GROUND - h.h); g.lineTo(h.x + 6, GROUND - h.h * .6); g.lineTo(h.x + 22, GROUND); g.fill();
    } else if (h.type === 'spike') {
      const t = h.t - h.delay;
      if (t > 0 && t < h.warn) {                       // 冒出來之前，地面先出現裂縫
        g.strokeStyle = `rgba(255,90,120,${.4 + .4 * Math.sin(timer * 40)})`; g.lineWidth = 2;
        g.beginPath(); g.moveTo(h.x - 16, GROUND + 1); g.lineTo(h.x - 4, GROUND - 2); g.lineTo(h.x + 6, GROUND + 2); g.lineTo(h.x + 16, GROUND - 1); g.stroke();
      }
      const k = spikeH(h);
      if (k > 0) {
        g.fillStyle = '#cfe9ff'; g.beginPath(); g.moveTo(h.x - 18, GROUND); g.lineTo(h.x - 4, GROUND - 74 * k); g.lineTo(h.x + 2, GROUND - 50 * k); g.lineTo(h.x + 8, GROUND - 66 * k); g.lineTo(h.x + 18, GROUND); g.fill();
        g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.moveTo(h.x - 10, GROUND); g.lineTo(h.x - 4, GROUND - 70 * k); g.lineTo(h.x - 2, GROUND); g.fill();
      }
    } else if (h.type === 'shard') {
      g.save(); g.translate(h.x, h.y); g.rotate(h.rot);
      g.fillStyle = '#e6f4ff'; g.beginPath(); g.moveTo(12, 0); g.lineTo(0, 6); g.lineTo(-12, 0); g.lineTo(0, -6); g.fill();
      g.restore();
      const gr = g.createRadialGradient(h.x, h.y, 0, h.x, h.y, 16); gr.addColorStop(0, 'rgba(170,220,255,.4)'); gr.addColorStop(1, 'rgba(170,220,255,0)');
      g.fillStyle = gr; g.fillRect(h.x - 16, h.y - 16, 32, 32);
    }
  }
}


// 被打的時候：血量剩一半進入第二階段（咆哮、清掉場上的攻擊）
function onDamage(b) {
  if (b.hp <= b.maxHp / 2 && b.phase === 1) { b.phase = 2; setBoss('roar', 1.6); hazards = hazards.filter(h => h.type === 'wave'); SFX.roar(); }
}
// 主角揮劍打到冰柱、冰晶彈 → 打碎
function slashHazards(hb) {
  for (const hz of hazards) if ((hz.type === 'icicle' || hz.type === 'shard') && !hz.dead && hz.active !== false && overlap(hb, hzBox(hz))) { hz.dead = true; shatter(hz.x, hz.y, 8); inkSplash(hz.x, hz.y, player.face, 6, false); SFX.shatter(); }
}
function create() {
  return { x: 1080, y: GROUND - 172, w: 132, h: 172, vx: 0, vy: 0, face: -1, hp: 80, maxHp: 80, phase: 1,
    st: 'intro', t: 1.2, flash: 0, last: '', shakeX: 0, eye: .4, arm: 0, combo: 0 };
}

BOSSES['frost-golem'] = {
  name: '霜之巨像', name2: '霜之巨像・暴走',      // 第二階段的名字
  create, update: updateBoss, updateHazards, draw: drawBoss, drawHazards, hzBox, onDamage, slashHazards,
  hint: b => b.phase === 2 ? '提示：冰刺會一根接一根冒出來，往反方向跑或用衝刺穿過去' : '提示：衝撞可以二段跳越過，或用衝刺從它身上穿過去'
};
})();
