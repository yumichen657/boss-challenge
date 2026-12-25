// =====================================================================
// Boss：鵺・雷獄（nue）—— 第 26 關（非常難）
// 猴臉、虎身、蛇尾的妖怪「鵺」，乘著黑雲在夜裡的清涼殿上空出現。過動：一直跑、一直跳、一招接一招。
//
// 流程：
//   ① 黑雲試煉（開場）：鵺藏在黑雲裡，血條全黑（「？？？」），打不到。黑雲連丟五招（雲爪、落雷、蛇尾、黑雲雨、鵺鳴），
//      撐過五招牠才從雲裡落下來，血條亮起來（1.5 秒），戰鬥正式開始。
//   ② 第一階段：飛撲、壁蹴、蛇尾、雷球、雷走。動作很快，出完招幾乎都直接接下一招。
//      雷影（分身）：本體出招時背上分出一隻雷做的影子一起出招（雷影墜／雷影衝），招式一直疊在一起（照血影的密度）。
//   ③ 雷獄暴走（中間，血量掉到 60%）：全身冒紅雷 18 秒，速度更快、一直出招（多了「百雷撲」連撲五次），背上還會一直朝你劈雷（暴走中彈刀成功，暴走時間少 2 秒）；
//      這段時間牠受到的傷害 ×0.5。時間到牠跳到場中間放「雷獄崩」，接著力竭 4 秒（傷害 ×1.3），然後進入第二階段。
//   ④ 第二階段：多了雷籠、雷鳴；背上每 3.4 秒朝你劈一道雷；每一下扣 2 點。
//   ⑤ 鵺鳴・終焉（最後，血量歸 0）：鵺變回黑雲，22 秒的最後暴走（打不到），撐完就贏。
// 規則：每一招都從牠身上（或牠化成的黑雲、伸出來的雲手、蛇尾）出來；前搖只用動作表現；沒有小彈幕。
// =====================================================================
(() => {
const BEAST = { w: 150, h: 110 }, CLOUD = { x: VW / 2, y: 360 };   // 雲的高度：手機畫面最上面約是 y＝190（再往下是血條和狀態文字），雲要整團看得到
const CHAIN = [.82, .92];
const WINDUP = { rush: .55, pounce: .5, wall: .45, tail: .5, orb: .55, zig: .55, cage: .6, storm: .55 };
const RECOVER = { rush: .35, pounce: .35, wall: .3, tail: .32, orb: .3, zig: .35, cage: .35, storm: .3 };
const BZ = { t: 18, take: .5, spent: 4, spentTake: 1.3, markEvery: 2.4 };
const RAGE_T = 23.2, HP = 520;
const VIO = '170,130,255', BOLT = '220,230,255', RED = '255,70,60', GOLD = '255,210,120';
const P2 = () => boss.phase === 2;
const BERSERK = () => !!(boss.bz && !boss.bz.done && !boss.bz.pending);
const DMG = () => (boss.phase === 2 || BERSERK() || boss.rage) ? 2 : 1;
const PK = () => (P2() ? .82 : 1) * (BERSERK() ? .85 : 1);
const ATK1 = ['pounce', 'wall', 'tail', 'orb', 'zig'];
const ATK2 = ['pounce', 'wall', 'tail', 'orb', 'zig', 'cage', 'storm'];
const cx = () => boss.x + boss.w / 2, cy = () => boss.y + boss.h / 2;
const pcx = () => player.x + player.w / 2;
const cloudX = () => boss.cloudX ?? CLOUD.x;
const EMIT = () => typeof glowCv !== 'undefined' && g.canvas === glowCv;   // 現在是不是在畫「發光層」

// ---------------------------------------------------------------------
// 劇本（開場試煉、最後暴走）：[時間, 動作, 參數]。動作在 act() 裡
// ---------------------------------------------------------------------
const SCRIPTS = {
  trial: [
    [0, 'say', 1],
    [1.0, 'claw', { from: 1, hi: false }], [2.3, 'mark'],         // ① 雲爪：從右邊貼地掃過來（跳）；同時一道落雷（疊招）
    [3.2, 'say', 2], [3.2, 'mark'], [3.75, 'mark'], [4.3, 'mark'],  // ② 落雷三連：每一道都對準你當下的位置
    [6.0, 'say', 3], [6.0, 'tail', { from: -1, hi: true }], [6.6, 'mark'], [7.3, 'tail', { from: -1, hi: false }],   // ③ 蛇尾：先頭上（別跳）、再貼地（跳）
    [9.0, 'say', 4], [9.0, 'halves'], [10.3, 'halves'], [10.0, 'claw', { from: 1, hi: false }], [11.6, 'halves'],   // ④ 黑雲雨：你站的那一邊落雷，跨到另一邊；中間再一隻貼地雲爪
    [13.6, 'say', 5], [13.6, 'screech'], [15.6, 'mark'], [16.1, 'mark'],   // ⑤ 鵺鳴：頭上的音波、再貼地的音波；接著兩道落雷
    [16.4, 'descend'], [17.4, 'barOn'], [19.0, 'fight']
  ],
  rage: [
    [0, 'toCloud'],
    [1.6, 'claw', { from: 1, hi: true }], [2.0, 'mark'], [2.7, 'claw', { from: 1, hi: false }],          // 同一邊：先頭上（別跳）、再貼地（跳）
    [4.2, 'mark'], [4.65, 'mark'], [5.1, 'mark'], [5.55, 'mark'], [6.0, 'mark'],
    [7.0, 'halves'], [8.0, 'halves'], [9.0, 'halves'],
    [10.2, 'tail', { from: 1, hi: true }], [11.1, 'tail', { from: 1, hi: false }], [11.5, 'mark'], [12.4, 'tail', { from: 1, hi: true }],   // 都從同一邊來：低→高之間留 1.3 秒（跳起來來得及落地）
    [13.4, 'screech'], [14.6, 'mark'], [15.4, 'screech'],
    [17.0, 'bolts', { from: -1, hi: false }], [18.4, 'bolts', { from: -1, hi: true }], [19.0, 'mark'], [19.6, 'bolts', { from: 1, hi: false }],
    [20.6, 'gapRain', 0], [21.9, 'gapRain', 1],
    [RAGE_T, 'end']
  ]
};
function runScript(dt) {
  const b = boss, S = b.scr; if (!S) return;
  S.t += dt; const ev = SCRIPTS[S.name];
  while (S.i < ev.length && ev[S.i][0] <= S.t) { const e = ev[S.i++]; act(e[1], e[2]); }
}
function act(name, a) {
  const b = boss;
  switch (name) {
    case 'say': b.trialN = a; break;
    case 'claw': hazards.push({ type: 'sweep', kind: 'claw', from: a.from, hi: a.hi, warn: .7, t: 0, x: a.from > 0 ? VW + 90 : -90, sp: 1300 }); SFX.windup(.7); break;
    case 'tail': hazards.push({ type: 'sweep', kind: 'tail', from: a.from, hi: a.hi, warn: .6, t: 0, x: a.from > 0 ? VW + 90 : -90, sp: 1500 }); SFX.windup(.6); break;
    case 'bolts': hazards.push({ type: 'sweep', kind: 'beast', from: a.from, hi: a.hi, warn: .55, t: 0, x: 0, sp: 1700 }); SFX.windup(.55); break;
    case 'mark': mark(pcx(), .7, cloudX(), CLOUD.y + 30); break;
    case 'halves': halves(); break;
    case 'gapRain': gapRain(a); break;
    case 'screech': hazards.push({ type: 'screech', x: cloudX(), t: 0, n: 0 }); SFX.roar(); break;
    case 'descend': b.form = 'fall'; b.fallT = 0; b.x = cloudX() - b.w / 2; b.y = CLOUD.y; SFX.dash(); break;
    case 'barOn': b.barT = 0; SFX.charge && SFX.charge(); break;
    case 'fight': b.scr = null; b.trial = false; setBoss('idle', .3); break;
    case 'toCloud': b.form = 'cloud'; b.cloudX = clamp(cx(), 300, VW - 300); b.cloudIn = 0; hazards = hazards.filter(h => h.type === 'bolt'); break;
    case 'end': rageEnd(); break;
  }
}
// 落雷：一顆雷種從（雲／背上）飛到地上，warn 秒後被雷打中（寬 110）
function mark(x, warn, sx, sy) { hazards.push({ type: 'mark', x: clamp(x, 40, VW - 40), sx, sy, t: 0, warn }); }
function halves() {                                            // 黑雲雨：分界在你旁邊 130（往場中間那邊），落在你站的那一邊
  const c = pcx(), split = clamp(c + (c < VW / 2 ? 130 : -130), 200, VW - 200), mine = c < split ? -1 : 1;
  for (let x = mine < 0 ? split - 60 : split + 60; mine < 0 ? x > -40 : x < VW + 40; x += mine * 115) mark(x, 1.0, cloudX(), CLOUD.y + 30);
  boss.split = { x: split, t: 1.0 };
}
function gapRain(k) {                                          // 終焉天雷：整排落雷，只留一個寬 260 的缺口（第二次缺口換到另一邊）
  const b = boss, gap = k === 0 ? clamp(pcx(), 170, VW - 170) : clamp(b.gap0 + (b.gap0 < VW / 2 ? 1 : -1) * 360, 170, VW - 170);
  b.gap0 = gap;
  for (let x = 40; x <= VW - 40; x += 115) if (Math.abs(x - gap) > 135) mark(x, .9, cloudX(), CLOUD.y + 30);
}

// ---------------------------------------------------------------------
// 一般戰鬥（野獸型態）
// ---------------------------------------------------------------------
function pickAttack() {
  const b = boss, list = (BERSERK() ? ATK2.concat(['rush', 'rush']) : P2() ? ATK2 : ATK1).filter(a => a !== b.last);
  const F = window.__forceAtk;
  if (F && (b.fI || 0) < F.length) { b.fI = (b.fI || 0) + 1; return b.last = F[b.fI - 1]; }
  return b.last = list[Math.floor(Math.random() * list.length)];
}
function startAtk(a) {
  const b = boss; a = a || pickAttack();
  b.atk = a; b.face = pcx() > cx() ? 1 : -1;
  if (a === 'pounce') b.left = P2() || BERSERK() ? 3 : 2;
  if (a === 'rush') b.left = 5;
  if (a === 'wall') { b.left = P2() || BERSERK() ? 3 : 2; b.wlo = Math.random() < .5; }
  if (a === 'tail') b.hi = Math.random() < .5;
  if (a === 'zig') { b.left = 3; b.zlo = Math.random() < .5; }
  if (a === 'storm') b.left = 4;
  setBoss('tele_' + a, WINDUP[a] * PK());
  spawnGhost(a);
}
// 雷影（分身）：從鵺的背上分出一隻雷做的影子，跟本體的招式「疊在一起」出（模仿血影一直疊招的壓迫感）。
// 第一階段三招裡有兩招帶一隻，第二階段和暴走每招一隻；分身打不到。
//   雷影墜：飛到你頭上、跟著你走 → 停住（縮起來發亮）→ 直直砸下來 → 往旁邊走開
//   雷影衝：跳到離你遠的場邊、壓低身體 → 貼地衝過全場 → 跳起來
// 雷籠時不出雷影（雷籠本身就要一直跳）；只有本體這招完全不會打頭上（飛撲、雷球、百雷撲）時才出雷影衝，不然一律雷影墜（走開就好），所以不會出現「要跳又不能跳」。
const GHOST_DASH_OK = ['pounce', 'orb', 'rush'];
function spawnGhost(a) {
  const b = boss;
  if (a === 'cage' || b.form !== 'beast' || b.trial || b.rage || hazards.some(h => h.type === 'ghost')) return;
  b.atkN = (b.atkN || 0) + 1;
  if (!P2() && !BERSERK() && b.atkN % 3 === 0) return;           // 第一階段：三招裡有兩招帶雷影
  const mode = GHOST_DASH_OK.includes(a) && Math.random() < .5 ? 'dash' : 'drop';
  const edge = pcx() < VW / 2 ? VW - 90 : 90;
  hazards.push({ type: 'ghost', mode, ph: 'leave', t: 0, x0: cx(), a0: b.air || 0, x: cx(), air: b.air || 0, face: b.face,
    x1: mode === 'drop' ? clamp(pcx(), 90, VW - 90) : edge, a1: mode === 'drop' ? 230 : 0, sp: BERSERK() ? .85 : 1 });
  SFX.blink();
}
function recover(a) { const b = boss; if (BERSERK() || Math.random() < CHAIN[P2() ? 1 : 0]) setBoss('recover', RECOVER[a] * PK()); else setBoss('recover', (RECOVER[a] + .15) * PK()); }
function jumpTo(tx, dur, h, st) { const b = boss; b.j = { x0: b.x, x1: clamp(tx - b.w / 2, 10, VW - 10 - b.w), t: 0, dur, h }; b.face = b.j.x1 >= b.x ? 1 : -1; setBoss(st, dur); }
function stepJump(dt) { const b = boss, J = b.j; J.t += dt; const k = clamp(J.t / J.dur, 0, 1); b.x = J.x0 + (J.x1 - J.x0) * k; b.air = J.h * 4 * k * (1 - k); return k >= 1; }

function update(dt) {
  const b = boss, p = player;
  b.flash -= dt; b.t -= dt;
  b.crouch += ((b.crouchT ?? 0) - b.crouch) * Math.min(1, dt * 14); b.crouchT = 0;
  b.tailA += ((b.tailT ?? .4) - b.tailA) * Math.min(1, dt * 12); b.tailT = .4;
  b.mouth += ((b.mouthT ?? 0) - b.mouth) * Math.min(1, dt * 12); b.mouthT = 0;
  b.run += dt * (Math.abs(b.vxv || 0) > 50 ? 16 : 3);
  b.spark = Math.max(0, b.spark - dt);
  if (b.barT !== undefined && b.barT < 1.5) b.barT += dt;
  const toP = pcx() - cx(), faceP = () => { b.face = toP > 0 ? 1 : -1; };
  if (b.st.startsWith('tele') && !b.sub) { b.sub = 1; SFX.windup(b.tMax); }
  let vx = 0;

  // 開場試煉／最後暴走：跑劇本
  if (b.scr) runScript(dt);
  if (b.form === 'cloud') { b.cloudIn = Math.min(1, (b.cloudIn || 0) + dt); b.air = 0; }
  if (b.form === 'fall') {                                    // 從雲裡落下來
    b.fallT += dt; const k = Math.min(1, b.fallT / .5);
    b.y = CLOUD.y + (GROUND - b.h - CLOUD.y) * k * k; b.air = 0;
    if (k >= 1) { b.form = 'beast'; b.y = GROUND - b.h; shake = 16; SFX.slam(); dust(cx(), GROUND, 24); for (let i = 0; i < 4; i++) ring(cx(), GROUND - 40, VIO, i * .1); setBoss('roar_in', 1.5); }
  }
  // 雷獄暴走
  if (BERSERK()) {
    b.bz.t = timer - b.bz.t0; b.bz.mk -= dt;   // 用真實時間算：彈刀讓牠力竭的那 3 秒也算在暴走時間裡（不會越彈刀暴走越久）
    if (b.bz.mk <= 0 && b.form === 'beast') { b.bz.mk = BZ.markEvery; mark(pcx(), .75, cx(), b.y + 10); b.spark = .3; }
    if (b.bz.t >= BZ.t && ['idle', 'walk', 'recover', 'hop'].includes(b.st)) { b.bz.done = true; b.air = 0; b.sw = null; b.bolt = 0; b.cling = 0; jumpTo(VW / 2, .5, 260, 'bz_fin_jump'); SFX.dash(); }   // 暴走時間到：跳到場中間放「雷獄崩」，放完才力竭
  }
  // 第二階段：背上每 3.4 秒朝你劈一道雷（籠和雷暴的時候不劈，畫面已經夠滿）
  if (P2() && !b.rage && b.form === 'beast' && !b.dying) {
    b.p2mk = (b.p2mk ?? 2) - dt;
    if (b.p2mk <= 0 && !/cage|storm|roar/.test(b.st)) { b.p2mk = 3.4; mark(pcx(), .8, cx(), b.y + 10); b.spark = .3; }
  }

  if (b.form === 'beast') switch (b.st) {
    case 'intro': case 'trial': break;
    case 'roar_in': b.mouthT = 1; b.tailT = 1.2; shake = Math.max(shake, 4); break;
    case 'idle': faceP(); if (b.t <= 0) setBoss('walk', rand(.08, .2)); break;
    case 'walk': {                                            // 過動：衝過去，或原地左右亂跳
      faceP();
      if (Math.abs(toP) > 280) { vx = b.face * (BERSERK() ? 420 : 340); b.x = clamp(b.x + vx * dt, 10, VW - 10 - b.w); }
      else if (Math.random() < dt * 2.2) { jumpTo(cx() + (Math.random() < .5 ? -1 : 1) * rand(140, 260), .32, 90, 'hop'); break; }
      if (b.t <= 0) startAtk();
      break;
    }
    case 'hop': if (stepJump(dt)) { b.air = 0; setBoss('walk', .05); } break;

    // ---- 飛撲 ----
    case 'tele_pounce': case 'tele_rush': faceP(); b.crouchT = .55; b.tailT = 1.2; if (b.st === 'tele_rush') b.spark = .2; if (b.t <= 0) pounceOff(); break;   // 百雷撲（暴走限定）：連撲五次
    case 'pounce_air': b.crouchT = -.2; if (stepJump(dt)) { b.air = 0; setBoss('pounce_land', .14); shake = 12; SFX.heavy(); dust(cx(), GROUND, 16); spark(cx(), GROUND - 10, 12, BOLT, 600, .9, -PI / 2);
      if (b.atk === 'rush' ? b.left % 2 === 1 : (P2() || BERSERK() || b.left === 1)) for (const d of [-1, 1]) hazards.push({ type: 'wave', x: cx() + d * 120, dir: d, sp: 540, hi: false });   // 落地的雷波往兩邊跑（第一階段只有最後一撲；百雷撲是第 1、3、5 撲）
    } break;
    case 'pounce_land':
      b.crouchT = .4;
      if (hitBox(p, { x: cx() - 110, y: GROUND - 130, w: 220, h: 130 })) hurtPlayer(DMG(), cx());
      if (b.t <= 0) { b.left--; if (b.left > 0) setBoss('pounce_wait', (b.atk === 'rush' ? .2 : .26) * PK()); else recover(b.atk); }
      break;
    case 'pounce_wait': b.crouchT = .55; faceP(); if (b.t <= 0) pounceOff(); break;

    // ---- 壁蹴 ----
    case 'tele_wall': faceP(); b.crouchT = .3; if (b.t <= 0) { b.wallSide = toP > 0 ? -1 : 1; setBoss('wall_run', 3); SFX.dash(); } break;   // 轉身往背後的牆衝
    case 'wall_run': { const wallX = b.wallSide < 0 ? 10 : VW - 10 - b.w; vx = Math.sign(wallX - b.x) * 1000; b.face = Math.sign(vx) || b.face; b.x += vx * dt; if (Math.abs(wallX - b.x) < 18) { b.x = wallX; setBoss('wall_aim', .4 * PK() / 1.15); } break; }
    case 'wall_aim': b.crouchT = b.wlo ? .55 : -.25; b.face = -b.wallSide; b.cling = 1; if (b.t <= 0) { b.cling = 0; b.wdir = -b.wallSide; setBoss('wall_dash', 2); SFX.dash(); } break;   // 貼在牆上：身體壓低＝等一下貼地衝（跳）、挺高＝從頭上飛過（別跳）
    case 'wall_dash': {
      vx = b.wdir * 1350; b.x += vx * dt; b.face = b.wdir;
      if (!b.wlo) { const k = b.wdir > 0 ? (b.x - 10) / (VW - 20 - b.w) : 1 - (b.x - 10) / (VW - 20 - b.w); b.air = 150 + 60 * Math.sin(clamp(k, 0, 1) * PI); } else b.air = 0;
      const box = b.wlo ? { x: b.x + 10, y: GROUND - 90, w: b.w - 20, h: 90 } : { x: b.x + 10, y: GROUND - b.air - b.h + 10, w: b.w - 20, h: b.h - 20 };
      if (hitBox(p, box)) hurtPlayer(DMG(), cx());
      if (Math.random() < .8) parts.push({ x: cx() - b.wdir * 60, y: b.y + rand(0, b.h) - b.air, vx: -vx * .1, vy: 0, life: .3, max: .3, c: VIO, r: rand(2, 4) });
      if (b.x <= 10 || b.x >= VW - 10 - b.w) {
        b.x = clamp(b.x, 10, VW - 10 - b.w); b.air = 0; b.left--; b.wallSide = b.wdir; shake = 6; SFX.slam();
        if (b.left > 0) { b.wlo = !b.wlo; setBoss('wall_aim', .45 * PK() / 1.15); } else recover('wall');
      }
      break;
    }

    // ---- 蛇尾 ----
    case 'tele_tail': faceP(); b.tailT = b.hi ? 2.2 : -.6; b.crouchT = b.hi ? 0 : .3; if (b.t <= 0) { setBoss('tail_go', .22); SFX.swing('n3'); shake = 6; } break;
    case 'tail_go': {
      b.tailT = b.hi ? 1.4 : -1;
      const x0 = b.face > 0 ? cx() - 40 : cx() - 400;
      b.sw = { x: x0, w: 440, hi: b.hi };
      const box = b.hi ? { x: x0, y: GROUND - 240, w: 440, h: 118 } : { x: x0, y: GROUND - 74, w: 440, h: 74 };
      if (hitBox(p, box)) hurtPlayer(DMG(), cx());
      if (b.t <= 0) { b.sw = null; recover('tail'); }
      break;
    }

    // ---- 雷球 ----
    case 'tele_orb': faceP(); b.mouthT = 1; b.crouchT = .2; if (b.t <= 0) { hazards.push({ type: 'orb', x: cx() + b.face * 80, dir: b.face, sp: P2() || BERSERK() ? 520 : 460, life: 2.2, ph: 0 }); SFX.swing('n3'); recover('orb'); } break;

    // ---- 雷走 ----
    case 'tele_zig': b.crouchT = b.zlo ? .5 : -.2; b.spark = .2; if (b.t <= 0) zigGo(); break;
    case 'zig_go': {
      vx = b.zdir * 1600; b.x += vx * dt; b.face = b.zdir; b.air = b.zlo ? 0 : 170; b.bolt = 1;
      const box = b.zlo ? { x: b.x + 10, y: GROUND - 80, w: b.w - 20, h: 80 } : { x: b.x + 10, y: GROUND - 170 - b.h + 10, w: b.w - 20, h: b.h - 20 };
      if (hitBox(p, box)) hurtPlayer(DMG(), cx());
      if (b.x <= 10 || b.x >= VW - 10 - b.w) {
        b.x = clamp(b.x, 10, VW - 10 - b.w); b.left--; b.bolt = 0;
        if (b.left > 0) { b.zlo = !b.zlo; setBoss('zig_turn', .3 * PK()); } else { b.air = 0; recover('zig'); }
      }
      break;
    }
    case 'zig_turn': b.air = b.zlo ? 0 : 170; b.crouchT = b.zlo ? .5 : -.2; b.spark = .2; if (b.t <= 0) zigGo(); break;

    // ---- 雷籠（第二階段）----
    case 'tele_cage': b.crouchT = .3; b.spark = .3; if (b.t <= 0) {
      const c = clamp(pcx(), 460, VW - 460), xs = [c - 420, c - 150, c + 150, c + 420];
      xs.forEach((x, i) => hazards.push({ type: 'pylon', x, sx: cx(), sy: b.y + 20, t: 0, fly: .35, i }));
      hazards.push({ type: 'cage', xs, t: 0, k: 0 }); SFX.blink(); setBoss('cage_go', 9);
    } break;
    case 'cage_go': if (!hazards.some(h => h.type === 'cage')) recover('cage'); break;

    // ---- 雷鳴（第二階段）：背上一直朝你劈雷 ----
    case 'tele_storm': b.mouthT = 1; b.spark = .3; if (b.t <= 0) { b.left--; mark(pcx(), .65, cx(), b.y + 10); setBoss('storm_go', .42 * PK()); } break;
    case 'storm_go': b.mouthT = .6; b.spark = .2; if (b.t <= 0) { if (b.left > 0) { b.left--; mark(pcx(), .65, cx(), b.y + 10); setBoss('storm_go', .42 * PK()); } else recover('storm'); } break;

    case 'recover': if (b.t <= 0) startAtk(); break;
    case 'spent': b.crouchT = .7; b.air = 0; if (Math.random() < .3) parts.push({ x: cx() + rand(-60, 60), y: b.y + rand(0, 40), vx: 0, vy: rand(-80, -30), life: .7, max: .7, c: '150,150,170', r: rand(3, 6) }); if (b.t <= 0) { b.phase = 2; setBoss('roar', 1.4); SFX.roar(); } break;
    case 'roar':
      b.mouthT = 1; b.tailT = 1.4; shake = Math.max(shake, 5);
      if (b.t < 1.1 && !b.sub2) { b.sub2 = 1; p.vx = (toP > 0 ? 1 : -1) * 520; p.vy = -300; p.ground = false; for (let i = 0; i < 3; i++) ring(cx(), cy(), VIO, i * .15); }
      if (b.t <= 0) { b.sub2 = 0; setBoss('idle', .15); }
      break;
    case 'bz_fin_jump': if (stepJump(dt)) { b.air = 0; shake = 12; SFX.slam(); setBoss('tele_bzfin', .75); } break;
    case 'tele_bzfin': b.mouthT = 1; b.tailT = 1.8; b.spark = .3; if (b.t <= 0) { hazards.push({ type: 'screech', x: cx(), t: .6, n: 0 }); mark(pcx(), 1.15, cx(), b.y); mark(pcx() + (pcx() < VW / 2 ? 260 : -260), 1.7, cx(), b.y); SFX.roar(); setBoss('bzfin_go', 1.8); } break;   // 雷獄崩：頭上音波、貼地音波＋兩道落雷
    case 'bzfin_go': b.mouthT = .8; b.spark = .2; if (b.t <= 0) { setBoss('spent', BZ.spent); SFX.shatter(); texts.push({ x: cx(), y: b.y - 30, t: 1.3, m: 1.3, s: '力竭！', col: GOLD, big: true }); } break;
    case 'bz_roar':                                            // 進入雷獄暴走
      b.mouthT = 1; b.tailT = 1.6; b.spark = .3; shake = Math.max(shake, 7);
      if (b.t < .9 && !b.sub2) { b.sub2 = 1; p.vx = (toP > 0 ? 1 : -1) * 560; p.vy = -320; p.ground = false; for (let i = 0; i < 4; i++) ring(cx(), cy(), RED, i * .12); }
      if (b.t <= 0) { b.sub2 = 0; b.bz = { t: 0, mk: 1.0, t0: timer }; setBoss('idle', .1); }
      break;
    case 'dead': b.crouchT = .9; b.air = 0; if (Math.random() < .5) parts.push({ x: cx() + rand(-60, 60), y: b.y + rand(0, b.h), vx: rand(-60, 60), vy: rand(-160, -40), life: .9, max: .9, c: VIO, r: rand(2, 4) }); break;
  }
  b.vxv = vx;
  if (b.form === 'beast') b.y = GROUND - b.h - (b.air || 0);
  {                                                               // 過動的殘影：移動很快時（衝刺、飛撲、壁蹴、雷走）每 0.035 秒留一個影子
    const sp = Math.abs(b.x - (b.px ?? b.x)) / Math.max(dt, 1e-4), vy = Math.abs(b.y - (b.py ?? b.y)) / Math.max(dt, 1e-4); b.px = b.x; b.py = b.y;   // 只看水平速度（百雷撲一直上下跳，算進去會變成一整串往上疊的影子）
    b.trail = b.trail || []; b.trT = (b.trT || 0) - dt;
    if (b.form === 'beast' && sp > 480 && vy < sp * .5 && b.trT <= 0) { b.trT = .035; b.trail.push({ x: b.x, y: b.y, air: b.air || 0, face: b.face, t: .22 }); if (b.trail.length > 5) b.trail.shift(); }
    for (const q of b.trail) q.t -= dt; while (b.trail.length && b.trail[0].t <= 0) b.trail.shift();
  }
  if (b.form === 'cloud') { b.x = cloudX() - b.w / 2; b.y = CLOUD.y - b.h / 2; }

  const body = { x: b.x + 14, y: b.y + 20, w: b.w - 28, h: b.h - 20 };
  if (b.form === 'beast' && !b.air && overlap(p, body) && !['dead', 'pounce_land', 'wall_dash', 'zig_go'].includes(b.st) && p.dashT <= 0) {
    if (pcx() < cx()) p.x = Math.min(p.x, body.x - p.w); else p.x = Math.max(p.x, body.x + body.w);
    p.x = clamp(p.x, 8, VW - 8 - p.w);
  }
}
function pounceOff() { const b = boss; jumpTo(clamp(pcx(), cx() - 620, cx() + 620), .42, 220, 'pounce_air'); SFX.dash(); dust(cx(), GROUND, 10); }
function zigGo() { const b = boss; b.zdir = cx() < VW / 2 ? 1 : -1; setBoss('zig_go', 3); SFX.dash(); shake = 6; }

// ---------------------------------------------------------------------
// 東西
// ---------------------------------------------------------------------
function hzBox(h) {
  if (h.type === 'bolt' && h.act > 0) return { x: h.x - 55, y: 0, w: 110, h: GROUND };
  if (h.type === 'wave') return h.hi ? { x: h.x - 28, y: GROUND - 240, w: 56, h: 118 } : { x: h.x - 24, y: GROUND - 54, w: 48, h: 54 };
  if (h.type === 'sweep' && h.t >= h.warn) return h.kind === 'beast' ? (h.hi ? { x: h.x - 70, y: GROUND - 250, w: 140, h: 110 } : { x: h.x - 70, y: GROUND - 80, w: 140, h: 80 })
    : h.hi ? { x: h.x - 70, y: GROUND - 250, w: 140, h: 126 } : { x: h.x - 70, y: GROUND - 80, w: 140, h: 80 };
  if (h.type === 'orb') return { x: h.x - 30, y: GROUND - 66, w: 60, h: 60 };
  if (h.type === 'ghost' && h.ph === 'act') {
    if (h.mode === 'drop') return h.landed ? { x: h.x - 90, y: GROUND - 110, w: 180, h: 110 } : { x: h.x - 60, y: GROUND - h.air - 100, w: 120, h: 100 };
    return { x: h.x - 65, y: GROUND - 90, w: 130, h: 90 };
  }
  if (h.type === 'cage' && h.fire > 0) return { x: Math.min(h.xs[h.k], h.xs[h.k + 1]), y: GROUND - 60, w: Math.abs(h.xs[h.k + 1] - h.xs[h.k]), h: 60 };
  return null;
}
function updateHazards(dt) {
  const b = boss;
  for (const h of hazards) {
    if (h.dead) continue;
    if (h.type === 'mark') {
      h.t += dt;
      if (h.t >= h.warn) { h.dead = true; hazards.push({ type: 'bolt', x: h.x, act: .08, life: .32, seed: Math.random() * 99, sx: h.sx, sy: h.sy }); SFX.slam(); shake = Math.max(shake, 5); }
    } else if (h.type === 'bolt') { h.act -= dt; h.life -= dt; if (h.life <= 0) h.dead = true; }
    else if (h.type === 'wave') { if (h.delay > 0) { h.delay -= dt; continue; } h.x += h.dir * h.sp * dt; if (h.x < -60 || h.x > VW + 60) h.dead = true; }
    else if (h.type === 'sweep') {
      h.t += dt;
      if (h.t >= h.warn) { h.x -= h.from * h.sp * dt; if ((h.from > 0 && h.x < -120) || (h.from < 0 && h.x > VW + 120)) h.dead = true; }
      else h.x = h.from > 0 ? VW + 60 - 80 * (h.t / h.warn) : -60 + 80 * (h.t / h.warn);
    } else if (h.type === 'orb') {
      h.x += h.dir * h.sp * dt; h.life -= dt; h.ph += dt;
      if (Math.random() < .7) parts.push({ x: h.x + rand(-20, 20), y: GROUND - 36 + rand(-20, 20), vx: rand(-60, 60), vy: rand(-60, 20), life: .25, max: .25, c: BOLT, r: rand(1.5, 3) });
      if (h.life <= 0 || h.x < 40 || h.x > VW - 40) {               // 爆開：兩道貼地雷波往兩邊跑
        h.dead = true; shake = Math.max(shake, 8); SFX.heavy(); ring(h.x, GROUND - 30, BOLT);
        for (const d of [-1, 1]) hazards.push({ type: 'wave', x: h.x + d * 30, dir: d, sp: 560, hi: false });
      }
    } else if (h.type === 'screech') {                              // 鵺鳴：雲脹一下 → 頭上的音波 → 0.6 秒後貼地的音波
      h.t += dt;
      if (h.n === 0 && h.t >= .8) { h.n = 1; for (const d of [-1, 1]) hazards.push({ type: 'wave', x: h.x + d * 40, dir: d, sp: 600, hi: true }); shake = Math.max(shake, 8); }
      if (h.n === 1 && h.t >= 1.4) { h.n = 2; for (const d of [-1, 1]) hazards.push({ type: 'wave', x: h.x + d * 40, dir: d, sp: 600, hi: false }); shake = Math.max(shake, 8); h.dead = true; }
    } else if (h.type === 'ghost') {                               // 雷影
      h.t += dt; const k = h.sp;
      if (h.ph === 'leave') {                                       // 從背上跳出去（0.4 秒，這段碰不到）
        const u = Math.min(1, h.t / (.4 * k)); h.x = h.x0 + (h.x1 - h.x0) * u; h.air = h.a0 + (h.a1 - h.a0) * u + 160 * 4 * u * (1 - u); h.face = h.x1 >= h.x0 ? 1 : -1;
        if (u >= 1) { h.ph = 'wind'; h.t = 0; }
      } else if (h.ph === 'wind') {
        if (h.mode === 'drop') {                                   // 懸在你頭上：前 0.4 秒跟著你、最後 0.25 秒停住縮起來
          if (h.t < .4 * k) h.x += (clamp(pcx(), 90, VW - 90) - h.x) * Math.min(1, dt * 6);
          h.crouch = h.t > .4 * k ? .6 : .2; h.face = pcx() > h.x ? 1 : -1;
          if (h.t >= .65 * k) { h.ph = 'act'; h.t = 0; SFX.dash(); }
        } else { h.face = h.x < VW / 2 ? 1 : -1; h.crouch = .6; if (h.t >= .6 * k) { h.ph = 'act'; h.t = 0; h.dir = h.face; SFX.dash(); } }
      } else if (h.ph === 'act') {
        if (h.mode === 'drop') {
          h.crouch = -.2; h.air = Math.max(0, 230 * (1 - h.t / .17));
          if (h.air <= 0 && !h.landed) { h.landed = 1; h.lt = .12; shake = Math.max(shake, 9); SFX.heavy(); dust(h.x, GROUND, 12); spark(h.x, GROUND - 10, 10, BOLT, 500, .8, -PI / 2); }
          if (h.landed) { h.lt -= dt; if (h.lt <= 0) { h.ph = 'fade'; h.t = 0; } }
        } else { h.crouch = 0; h.run = (h.run || 0) + dt * 16; h.x += h.dir * 1150 * dt; if (h.x < -100 || h.x > VW + 100) h.dead = true; }
      } else if (h.ph === 'fade' && h.t >= .25) h.dead = true;
    } else if (h.type === 'pylon') { h.t += dt; }
    else if (h.type === 'cage') {                                   // 雷籠：相鄰兩根雷柱一對一對連起來（先細線 0.5 秒、再放電 0.15 秒）
      h.t += dt;
      if (h.t > .35) {
        const T = h.t - .35, per = .65, k = Math.floor(T / per), u = T - k * per;
        if (k >= 3) { h.dead = true; for (const q of hazards) if (q.type === 'pylon') q.dead = true; continue; }
        h.k = k; h.fire = u >= .5 ? .15 - (u - .5) : 0; h.warnK = Math.min(1, u / .5);
        if (u >= .5 && !h['f' + k]) { h['f' + k] = 1; SFX.slam(); shake = Math.max(shake, 5); }
      }
    }
    const box = hzBox(h);
    if (box && hitBox(player, box)) hurtPlayer(DMG(), h.x ?? cx());
  }
  hazards = hazards.filter(h => !h.dead);
  if (b.split) { b.split.t -= dt; if (b.split.t <= -.3) b.split = null; }
}

// ---------------------------------------------------------------------
// 繪圖
// ---------------------------------------------------------------------
function boltPath(x0, y0, x1, y1, seed, n, amp) {
  g.beginPath(); g.moveTo(x0, y0);
  for (let i = 1; i < n; i++) { const t = i / n; g.lineTo(x0 + (x1 - x0) * t + Math.sin(seed * 9.1 + i * 7.7) * amp, y0 + (y1 - y0) * t + Math.cos(seed + i * 3.3) * amp * .4); }
  g.lineTo(x1, y1);
}
function drawCloud(x, y, a, eye) {                             // 黑雲：三層雲團（底下被雷光照亮）、垂下來的雲鬚、雲裡的閃電、兩隻紅眼
  const b = boss, fl = Math.sin(timer * 6.3) > .82 || Math.sin(timer * 2.9 + 1) > .97 ? 1 : 0;
  g.save(); g.globalAlpha = a;
  g.strokeStyle = '#120c1c'; g.lineCap = 'round';                // 雲鬚：往下飄的暗色細絲
  for (let i = 0; i < 7; i++) { const ox = (i - 3) * 52 + Math.sin(i * 3.1) * 14, sw = Math.sin(timer * 1.6 + i) * 18, len = 70 + (i % 3) * 30; g.lineWidth = 14 - (i % 3) * 3; g.beginPath(); g.moveTo(x + ox, y + 30); g.quadraticCurveTo(x + ox + sw, y + 30 + len * .6, x + ox + sw * 1.8, y + 30 + len); g.stroke(); }
  for (let i = 0; i < 13; i++) { const ox = Math.cos(i * 2.39) * (150 + (i % 3) * 50), oy = Math.sin(i * 1.9) * 40 - 24 + Math.sin(timer * 1.1 + i) * 6, r = 78 + (i % 4) * 18; g.fillStyle = '#120c1c'; g.beginPath(); g.arc(x + ox, y + oy, r, 0, TAU); g.fill(); }
  for (let i = 0; i < 11; i++) {
    const ox = Math.cos(i * 2.1 + .5) * (110 + (i % 3) * 42), oy = Math.sin(i * 1.7) * 28 + 12 + Math.sin(timer * 1.3 + i) * 6, r = 60 + (i % 4) * 14;
    g.fillStyle = i % 2 ? '#1e152e' : '#271c3a'; g.beginPath(); g.arc(x + ox, y + oy, r, 0, TAU); g.fill();
    g.strokeStyle = `rgba(${VIO},${.22 + .5 * fl})`; g.lineWidth = 4; g.beginPath(); g.arc(x + ox, y + oy, r - 3, PI * .18, PI * .82); g.stroke();   // 雲團底下被雷光照亮的邊
  }
  g.fillStyle = '#0d0815'; g.beginPath(); g.ellipse(x, y + 4, 150, 58, 0, 0, TAU); g.fill();
  if (fl) {                                                       // 雲裡打雷：照亮整團雲＋好幾道閃電
    g.save(); g.globalCompositeOperation = 'lighter'; glowDot(x, y, 260, [[0, VIO, .28], [1, VIO, 0]]);
    g.strokeStyle = `rgba(${BOLT},.85)`; g.lineWidth = 2.5; const sd = Math.floor(timer * 6);
    boltPath(x - 210, y - 30, x + 40, y + 26, sd, 7, 16); g.stroke(); boltPath(x + 200, y - 10, x - 20, y + 40, sd + 3, 6, 14); g.stroke(); g.restore();
  }
  const ea = .7 + .3 * (eye || 0);
  glowDot(x - 28, y + 4, 34, [[0, RED, .65 * ea], [1, RED, 0]]); glowDot(x + 28, y + 4, 34, [[0, RED, .65 * ea], [1, RED, 0]]);
  g.fillStyle = `rgba(255,90,70,${ea})`; g.beginPath(); g.moveTo(x - 44, y - 2); g.lineTo(x - 12, y + 6); g.lineTo(x - 22, y + 11); g.closePath(); g.moveTo(x + 44, y - 2); g.lineTo(x + 12, y + 6); g.lineTo(x + 22, y + 11); g.closePath(); g.fill();
  g.fillStyle = `rgba(255,230,200,${ea})`; g.beginPath(); g.arc(x - 24, y + 6, 1.8, 0, TAU); g.arc(x + 24, y + 6, 1.8, 0, TAU); g.fill();
  g.restore();
}
function cloudLimb(h, y, r0, r1, draw) {                       // 從黑雲伸出來的手臂／蛇身：沿著曲線一段一段畫
  if (EMIT()) return;                                            // 發光層不畫暗色的身體（不然會變成一顆顆發亮的珠子）
  const x0 = cloudX(), y0 = CLOUD.y + 40, mx = (x0 + h.x) / 2, my = CLOUD.y + 200, N = Math.ceil(Math.hypot(h.x - x0, y - y0) / 12);
  for (let i = 0; i <= N; i++) { const t = i / N, u = 1 - t, px = u * u * x0 + 2 * u * t * mx + t * t * h.x, py = u * u * y0 + 2 * u * t * my + t * t * y; draw(px, py, r0 + (r1 - r0) * t, i); }
}
function limb(x0, y0, x1, y1, w0, w1) {                       // 粗細漸變的四肢／尾巴段
  const a = Math.atan2(y1 - y0, x1 - x0), nx = -Math.sin(a), ny = Math.cos(a);
  g.beginPath(); g.moveTo(x0 + nx * w0, y0 + ny * w0); g.lineTo(x1 + nx * w1, y1 + ny * w1);
  g.arc(x1, y1, w1, a + PI / 2, a - PI / 2, true); g.lineTo(x0 - nx * w0, y0 - ny * w0); g.arc(x0, y0, w0, a - PI / 2, a + PI / 2, true); g.fill();
}
function drawGhost(h) {                                        // 雷影：把本體的樣子借來畫成半透明的雷色剪影，外面再繞一圈電光
  const b = boss, keep = { x: b.x, y: b.y, air: b.air, face: b.face, crouch: b.crouch, bolt: b.bolt, run: b.run, vxv: b.vxv, spark: b.spark };
  const a = h.ph === 'fade' ? 1 - h.t / .25 : h.ph === 'leave' ? .5 + .5 * Math.min(1, h.t / .2) : 1;
  b.x = h.x - b.w / 2; b.y = GROUND - b.h - h.air; b.air = h.air; b.face = h.face; b.crouch = h.crouch || 0; b.bolt = 0; b.run = h.run || 0; b.vxv = h.ph === 'act' && h.mode === 'dash' ? 999 : 0; b.spark = 0;
  if (h.air > 0) { g.fillStyle = `rgba(${VIO},${.25 * a})`; g.beginPath(); g.ellipse(h.x, GROUND - 2, 70 + (h.ph === 'wind' ? 20 * Math.min(1, h.t / .4) : 0), 8, 0, 0, TAU); g.fill(); }   // 地上的影子：砸下來的位置
  const lock = h.mode === 'drop' && h.ph === 'wind' && h.t > .4 * h.sp;
  g.globalAlpha = a * (lock ? .8 : .6); drawBeast(lock ? '#e8e0ff' : '#8f70ff'); g.globalAlpha = 1;
  g.save(); g.globalCompositeOperation = 'lighter'; glowDot(h.x, GROUND - h.air - 60, 110, [[0, VIO, .25 * a], [1, VIO, 0]]); g.restore();
  g.strokeStyle = `rgba(${BOLT},${.8 * a})`; g.lineWidth = 2;
  for (let i = 0; i < 3; i++) { const ang = timer * 26 + i * 2.1; boltPath(h.x + Math.cos(ang) * 70, GROUND - h.air - 60 + Math.sin(ang) * 36, h.x + Math.cos(ang + 1.4) * 76, GROUND - h.air - 56 + Math.sin(ang + 1.4) * 40, Math.floor(timer * 20) + i, 4, 9); g.stroke(); }
  Object.assign(b, keep);
}
function drawBeast(wf) {                                        // 鵺：虎身（暗金＋黑紋、肩膀隆起）、猴臉（紅臉白鬃、獠牙）、蛇尾（尾巴尖是會張嘴的蛇頭）
  const b = boss, x = cx(), y = b.y + b.h, cr = b.crouch, sy = 1 - cr * .3, run = b.run;
  const bz = BERSERK() || b.rage, moving = Math.abs(b.vxv || 0) > 50;
  const OUT = wf || '#0b0612', body = wf || (bz ? '#93401f' : '#86622c'), bodyHi = wf || (bz ? '#c86a38' : '#c09048'), belly = wf || '#d8c6a0', stripe = wf || '#140b06';
  const EYE = bz ? RED : GOLD;
  g.save();
  if (!b.air) { g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(x, GROUND - 2, 96, 10, 0, 0, TAU); g.fill(); }
  g.translate(x, y); g.scale(b.face * 1.14, 1.14);                       // 畫得比判定框大一點點，看起來更有壓迫感
  if (b.bolt) g.globalAlpha *= .55;
  g.lineJoin = 'round'; g.lineCap = 'round';
  // ── 蛇尾：一節一節變細，尾巴尖是蛇頭（甩尾時張嘴）
  const ta = b.tailA, sw = Math.sin(timer * 3) * .15;
  const P = [[-70, -76 * sy]], seg = 8, curl = clamp(1 - (ta - .4) / .9, 0, 1);   // 平常：尾巴往上捲、蛇頭從背上探出來；甩尾時拉直
  for (let i = 1; i <= seg; i++) { const k = i / seg, aC = PI * (1.18 + k * .62), aS = PI * (1.06 + k * .08), ang = aC * curl + aS * (1 - curl) + sw * k + Math.sin(timer * 4 - i) * .06; const [px, py] = P[i - 1]; P.push([px + Math.cos(ang) * 17, py + Math.sin(ang) * 17]); }
  for (let i = 0; i < seg; i++) { const w0 = 12 - i * .9, w1 = 12 - (i + 1) * .9; g.fillStyle = OUT; limb(P[i][0], P[i][1], P[i + 1][0], P[i + 1][1], w0 + 2.5, w1 + 2.5); }
  for (let i = 0; i < seg; i++) { const w0 = 12 - i * .9, w1 = 12 - (i + 1) * .9; g.fillStyle = wf || (i % 2 ? '#2e5a34' : '#25492b'); limb(P[i][0], P[i][1], P[i + 1][0], P[i + 1][1], w0, w1); }
  { const [hx, hy] = P[seg], [qx, qy] = P[seg - 1], ha = Math.atan2(hy - qy, hx - qx), jaw = .15 + Math.min(1, ta / 1.4) * .5;
    g.save(); g.translate(hx, hy); g.rotate(ha);
    g.fillStyle = OUT; g.beginPath(); g.ellipse(10, 0, 21, 14, 0, 0, TAU); g.fill();
    g.fillStyle = wf || '#2e5a34'; g.beginPath(); g.moveTo(-4, -10); g.quadraticCurveTo(22, -16, 32, -3 - jaw * 6); g.lineTo(6, 0); g.lineTo(32, 3 + jaw * 10); g.quadraticCurveTo(18, 14, -4, 10); g.closePath(); g.fill();
    g.fillStyle = wf || '#7a1010'; g.beginPath(); g.moveTo(8, 0); g.lineTo(31, -2 - jaw * 6); g.lineTo(31, 2 + jaw * 10); g.closePath(); g.fill();
    g.fillStyle = wf || '#f2ead8'; g.beginPath(); g.moveTo(26, -3 - jaw * 5); g.lineTo(24, 4); g.lineTo(22, -3 - jaw * 4); g.fill();
    g.fillStyle = `rgb(${bz ? RED : '230,220,90'})`; g.beginPath(); g.ellipse(12, -7, 3.2, 2.2, 0, 0, TAU); g.fill();
    g.restore(); }
  // ── 後面那一側的腳（暗一點）
  const leg = (ox, ph, back, far) => {
    const sw2 = Math.sin(run + ph) * (moving ? 16 : 2), lift = moving ? Math.max(0, Math.cos(run + ph)) * 8 : 0;
    const hipY = (back ? -66 : -62) * sy, kx = ox + (back ? -10 : 6) + sw2 * .5, ky = -30 * sy - lift * .4, fx = ox + sw2, fy = -6 - lift;
    const col = far ? (wf || (bz ? '#5e2814' : '#5a421e')) : body;
    g.fillStyle = OUT; limb(ox, hipY, kx, ky, back ? 22 : 17, 12); limb(kx, ky, fx, fy, 12, 10);
    g.fillStyle = col; limb(ox, hipY, kx, ky, back ? 19.5 : 14.5, 9.5); limb(kx, ky, fx, fy, 9.5, 8);
    g.fillStyle = OUT; g.beginPath(); g.ellipse(fx + 5, fy + 1, 14, 7, 0, 0, TAU); g.fill();
    g.fillStyle = far ? (wf || '#b8ab90') : belly; g.beginPath(); g.ellipse(fx + 5, fy, 11.5, 5, 0, 0, TAU); g.fill();
    g.strokeStyle = wf || '#f4f0e6'; g.lineWidth = 2; for (let c = 0; c < 3; c++) { g.beginPath(); g.moveTo(fx + 11 + c * 2, fy + 2 - c * 2); g.lineTo(fx + 19 + c * 2, fy + 4 - c * 2); g.stroke(); }
  };
  leg(-40, 2, true, true); leg(40, 3, false, true);
  // ── 身體：屁股低、肩膀高高隆起，外框＋由上到下的漸層
  const bodyPath = () => { g.beginPath(); g.moveTo(-80, -66 * sy); g.bezierCurveTo(-86, -100 * sy, -40, -104 * sy, 0, -100 * sy); g.bezierCurveTo(30, -98 * sy, 40, -126 * sy, 66, -116 * sy); g.bezierCurveTo(90, -106 * sy, 92, -70 * sy, 78, -52 * sy); g.bezierCurveTo(56, -40 * sy, 10, -44 * sy, -20, -46 * sy); g.bezierCurveTo(-56, -46 * sy, -80, -50 * sy, -80, -66 * sy); g.closePath(); };
  g.lineWidth = 5; g.strokeStyle = OUT; bodyPath(); g.stroke();
  if (wf) g.fillStyle = wf; else { const gr = g.createLinearGradient(0, -124 * sy, 0, -42 * sy); gr.addColorStop(0, bodyHi); gr.addColorStop(.55, body); gr.addColorStop(.85, belly); g.fillStyle = gr; }
  bodyPath(); g.fill();
  g.save(); bodyPath(); g.clip(); g.fillStyle = stripe;                       // 虎紋：一條條彎刀形的黑紋
  for (let i = 0; i < 7; i++) { const sx = -70 + i * 20, top = -112 * sy; g.beginPath(); g.moveTo(sx, top); g.quadraticCurveTo(sx + 12, -84 * sy, sx + 2, -58 * sy); g.lineTo(sx - 4, -62 * sy); g.quadraticCurveTo(sx + 4, -84 * sy, sx - 8, top); g.closePath(); g.fill(); }
  if (!wf) { g.globalCompositeOperation = 'lighter'; g.strokeStyle = `rgba(${bz ? RED : VIO},.55)`; g.lineWidth = 6; g.beginPath(); g.moveTo(-78, -92 * sy); g.bezierCurveTo(-40, -106 * sy, 30, -96 * sy, 66, -120 * sy); g.stroke(); }  // 背上被雷光照到的邊
  g.restore();
  // ── 前面那一側的腳
  leg(-56, 0, true, false); leg(56, 1, false, false);
  // ── 白鬃：從頭頂一路披到肩膀，會隨風飄
  const hx = 84, hy = -104 * sy;
  for (let i = 0; i < 11; i++) {
    const k = i / 10, ang = PI * (.62 + k * .62) + Math.sin(timer * 5 + i * 1.3) * .07 + (moving ? .12 : 0), len = 46 + Math.sin(i * 2.1) * 10 + (1 - Math.abs(k - .5) * 2) * 22;
    const bx0 = hx - 8 + Math.cos(ang - PI) * 6, by0 = hy - 4;
    g.fillStyle = OUT; g.beginPath(); g.moveTo(bx0, by0 - 9); g.quadraticCurveTo(bx0 + Math.cos(ang) * len * .6, by0 + Math.sin(ang) * len * .6 - 10, bx0 + Math.cos(ang) * len, by0 + Math.sin(ang) * len); g.quadraticCurveTo(bx0 + Math.cos(ang) * len * .5, by0 + Math.sin(ang) * len * .5 + 8, bx0, by0 + 9); g.fill();
  }
  for (let i = 0; i < 11; i++) {
    const k = i / 10, ang = PI * (.62 + k * .62) + Math.sin(timer * 5 + i * 1.3) * .07 + (moving ? .12 : 0), len = 42 + Math.sin(i * 2.1) * 10 + (1 - Math.abs(k - .5) * 2) * 22;
    const bx0 = hx - 8 + Math.cos(ang - PI) * 6, by0 = hy - 4;
    g.fillStyle = wf || (i % 2 ? '#ece6da' : '#d8d0c2'); g.beginPath(); g.moveTo(bx0, by0 - 7); g.quadraticCurveTo(bx0 + Math.cos(ang) * len * .6, by0 + Math.sin(ang) * len * .6 - 8, bx0 + Math.cos(ang) * len, by0 + Math.sin(ang) * len); g.quadraticCurveTo(bx0 + Math.cos(ang) * len * .5, by0 + Math.sin(ang) * len * .5 + 6, bx0, by0 + 7); g.fill();
  }
  // ── 猴臉：暗紅的臉、往下壓的粗眉、發光的細眼、兩頰白毛、張嘴露獠牙
  const m = b.mouth;
  g.fillStyle = OUT; g.beginPath(); g.ellipse(hx + 6, hy + 6, 30, 29, 0, 0, TAU); g.fill();
  g.fillStyle = wf || '#a8201a'; g.beginPath(); g.ellipse(hx + 6, hy + 6, 27, 26, 0, 0, TAU); g.fill();
  g.fillStyle = wf || '#7a1410'; g.beginPath(); g.ellipse(hx + 2, hy + 14, 20, 14, 0, 0, TAU); g.fill();                            // 臉頰的陰影
  g.fillStyle = wf || '#e8e2d6'; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(hx - 10, hy + 6 + i * 6); g.lineTo(hx - 26 - i * 3, hy + 14 + i * 9); g.lineTo(hx - 6, hy + 12 + i * 6); g.fill(); }   // 頰毛
  g.fillStyle = wf || '#dcb090'; g.beginPath(); g.ellipse(hx + 20, hy + 17 + m * 3, 15, 10 + m * 5, 0, 0, TAU); g.fill();      // 口鼻
  g.fillStyle = OUT; g.beginPath(); g.moveTo(hx - 10, hy - 14); g.lineTo(hx + 34, hy - 2); g.lineTo(hx + 32, hy + 4); g.lineTo(hx - 8, hy - 6); g.closePath(); g.fill();   // 往下壓的眉骨（看起來在瞪人）
  glowDot(hx + 21, hy + 4, 20, [[0, EYE, .85], [1, EYE, 0]]);
  g.fillStyle = `rgb(${EYE})`; g.beginPath(); g.moveTo(hx + 10, hy + 1); g.lineTo(hx + 30, hy + 5); g.lineTo(hx + 22, hy + 8); g.closePath(); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(hx + 24, hy + 5, 1.6, 0, TAU); g.fill();
  g.fillStyle = OUT; g.beginPath(); g.ellipse(hx + 29, hy + 12, 2.5, 2, 0, 0, TAU); g.fill();                                       // 鼻孔
  if (m > .15) { g.fillStyle = '#2a0606'; g.beginPath(); g.ellipse(hx + 24, hy + 23, 11, 2 + m * 9, 0, 0, TAU); g.fill(); glowDot(hx + 32, hy + 23, 30 * m, [[0, BOLT, .85 * m], [1, BOLT, 0]]); }
  g.fillStyle = wf || '#f6f0e2';                                                                                                     // 獠牙
  g.beginPath(); g.moveTo(hx + 15, hy + 19); g.lineTo(hx + 18, hy + 31 + m * 5); g.lineTo(hx + 21, hy + 19); g.fill();
  g.beginPath(); g.moveTo(hx + 27, hy + 19); g.lineTo(hx + 29, hy + 28 + m * 5); g.lineTo(hx + 32, hy + 19); g.fill();
  g.restore(); g.globalAlpha = 1;
  // ── 雷：全身的電光（暴走時是紅色），身體周圍一圈淡淡的光
  if (!wf && (b.spark > 0 || bz || b.bolt)) {
    const c = bz ? RED : BOLT;
    g.save(); g.globalCompositeOperation = 'lighter'; glowDot(x, y - 74, 120, [[0, c, bz ? .16 : .1], [1, c, 0]]); g.restore();
    g.strokeStyle = `rgba(${c},.9)`; g.lineWidth = 2.2;
    for (let i = 0; i < (bz ? 4 : 2); i++) { const a = timer * 30 + i * 2; boltPath(x + Math.cos(a) * 70, y - 76 + Math.sin(a) * 34, x + Math.cos(a + 1.5) * 80, y - 66 + Math.sin(a + 1.5) * 38, Math.floor(timer * 20) + i, 4, 10); g.stroke(); }
  }
}
function draw() {
  const b = boss, wf = b.flash > .05 ? '#ffffff' : null;   // 被打到的白光只閃前半（0.05 秒），連續被打時不會一直白白的
  if (b.st === 'dead' && b.t < 1.6) g.globalAlpha = Math.max(0, b.t / 1.6);
  if (b.form === 'cloud' || b.form === 'trial') drawCloud(cloudX(), CLOUD.y, b.form === 'cloud' ? (b.cloudIn ?? 1) : 1, b.scr && hazards.some(h => h.type === 'screech') ? 1 : 0);
  else {
    if (b.st === 'pounce_air' && b.j) { const tx = b.j.x1 + b.w / 2, k = clamp(b.j.t / b.j.dur, 0, 1); g.fillStyle = `rgba(10,10,30,${.25 + .35 * k})`; g.beginPath(); g.ellipse(tx, GROUND - 2, 110, 12, 0, 0, TAU); g.fill(); }
    if (b.sw) {                                                  // 蛇尾掃：一彎綠色的殘影
      const y = b.sw.hi ? GROUND - 180 : GROUND - 38, x0 = b.sw.x, x1 = b.sw.x + b.sw.w;
      g.save(); g.globalCompositeOperation = 'lighter';
      const gr = g.createLinearGradient(b.face > 0 ? x0 : x1, 0, b.face > 0 ? x1 : x0, 0); gr.addColorStop(0, 'rgba(120,255,160,.05)'); gr.addColorStop(1, 'rgba(160,255,190,.75)');
      g.fillStyle = gr; g.beginPath(); g.ellipse((x0 + x1) / 2, y, (x1 - x0) / 2, b.sw.hi ? 52 : 38, 0, 0, TAU); g.fill(); g.restore();
    }
    if (b.trail && b.trail.length) {                              // 殘影：用一層淡紫（暴走時淡紅）的剪影畫在後面
      const sx = b.x, sy0 = b.y, sa = b.air, sf = b.face, col = BERSERK() || b.rage ? '#ff6a50' : '#9a80ff';
      for (const q of b.trail) { b.x = q.x; b.y = q.y; b.air = q.air; b.face = q.face; g.globalAlpha = q.t / .22 * .18; drawBeast(col); }
      b.x = sx; b.y = sy0; b.air = sa; b.face = sf; g.globalAlpha = 1;
    }
    drawBeast(null);                                              // 被打到：整隻疊一層半透明的白（不再整隻變全白，暴走的紅色才看得到）
    if (wf) { g.globalAlpha = .22; drawBeast(wf); g.globalAlpha = 1; }
  }
  g.globalAlpha = 1;
}
function drawHazards() {
  const b = boss;
  if (b.split && b.split.t > 0) { const k = 1 - b.split.t; g.strokeStyle = `rgba(${VIO},${.3 + .5 * k})`; g.lineWidth = 3; g.setLineDash([10, 10]); g.beginPath(); g.moveTo(b.split.x, GROUND - 260); g.lineTo(b.split.x, GROUND); g.stroke(); g.setLineDash([]); }
  for (const h of hazards) if (h.type === 'ghost' && !EMIT()) drawGhost(h);
  for (const h of hazards) {
    if (h.type === 'mark') {                                     // 雷種：從雲／背上飛到地上，劈啪作響
      const k = Math.min(1, h.t / .25), x = h.sx + (h.x - h.sx) * k, y = h.sy + (GROUND - 14 - h.sy) * k;
      glowDot(x, y, 30, [[0, VIO, .7], [1, VIO, 0]]); g.fillStyle = '#f0eaff'; g.beginPath(); g.arc(x, y, 6 + Math.sin(timer * 30 + h.x) * 2, 0, TAU); g.fill();
      if (k >= 1) {                                               // 落地後越來越躁動：地上的電紋變亮、往上竄的小電光越來越多
        const w = h.t / h.warn; g.strokeStyle = `rgba(${VIO},${.35 + .5 * w})`; g.lineWidth = 2; boltPath(h.x - 55, GROUND - 2, h.x + 55, GROUND - 2, Math.floor(timer * 20 + h.x), 6, 3); g.stroke();
        g.strokeStyle = `rgba(${BOLT},${.4 + .5 * w})`; g.lineWidth = 1.5;
        for (let i = 0; i < 1 + Math.floor(w * 3); i++) { const sd = Math.floor(timer * 24) + i * 7 + h.x, ox = Math.sin(sd * 2.3) * 40; boltPath(h.x + ox, GROUND - 2, h.x + ox * .6, GROUND - 20 - w * 40 - (sd % 3) * 8, sd, 3, 5); g.stroke(); }
      }
    } else if (h.type === 'bolt') {
      const a = clamp(h.life / .32, 0, 1);
      g.save(); g.globalCompositeOperation = 'lighter';
      g.strokeStyle = `rgba(${VIO},${.5 * a})`; g.lineWidth = 34 * a + 6; boltPath(h.x, -10, h.x, GROUND, h.seed, 9, 24); g.stroke();
      g.strokeStyle = `rgba(${BOLT},${a})`; g.lineWidth = 6 * a + 2; g.stroke();
      if (h.act > 0) glowDot(h.x, GROUND - 10, 90, [[0, BOLT, .8], [1, VIO, 0]]);
      g.restore();
    } else if (h.type === 'wave') {
      if (h.delay > 0) continue;
      if (h.hi) {                                                 // 頭上的音波：三層往前推的弧（最前面最亮）
        const a0 = h.dir > 0 ? -1.25 : PI - 1.25, a1 = h.dir > 0 ? 1.25 : PI + 1.25;
        for (let i = 2; i >= 0; i--) { g.strokeStyle = `rgba(${VIO},${.9 - i * .28})`; g.lineWidth = 8 - i * 2; g.beginPath(); g.ellipse(h.x - h.dir * (20 + i * 18), GROUND - 180, 26 - i * 4, 64 - i * 8, 0, a0, a1); g.stroke(); }
        g.strokeStyle = 'rgba(244,238,255,.95)'; g.lineWidth = 3; g.beginPath(); g.ellipse(h.x - h.dir * 20, GROUND - 180, 26, 64, 0, a0, a1); g.stroke();
      }
      else {                                                      // 貼地雷波：一叢往上竄的電光（鋸齒的尖、紫色光暈、白色的芯）
        const sd = Math.floor(timer * 24 + h.x * .01), j = i => Math.sin(sd * 3.7 + i * 5.1) * 6;
        g.save(); g.globalCompositeOperation = 'lighter'; glowDot(h.x, GROUND - 22, 52, [[0, VIO, .55], [1, VIO, 0]]); g.restore();
        g.fillStyle = `rgba(${VIO},.9)`; g.beginPath(); g.moveTo(h.x - 28, GROUND); g.lineTo(h.x - 18 + j(1), GROUND - 30); g.lineTo(h.x - 10, GROUND - 22); g.lineTo(h.x - 2 + j(2), GROUND - 58); g.lineTo(h.x + 6, GROUND - 26); g.lineTo(h.x + 15 + j(3), GROUND - 40); g.lineTo(h.x + 28, GROUND); g.closePath(); g.fill();
        g.fillStyle = 'rgba(250,246,255,.95)'; g.beginPath(); g.moveTo(h.x - 14, GROUND); g.lineTo(h.x - 4 + j(2) * .6, GROUND - 44); g.lineTo(h.x + 4, GROUND - 18); g.lineTo(h.x + 10 + j(3) * .6, GROUND - 28); g.lineTo(h.x + 16, GROUND); g.closePath(); g.fill();
      }
    } else if (h.type === 'sweep') {                              // 雲爪／蛇尾／雷獸：從黑雲伸出來（或衝過來）
      const y = h.hi ? GROUND - 190 : GROUND - 40, warn = h.t < h.warn, k = warn ? h.t / h.warn : 1;
      if (h.kind === 'claw') {                                    // 雲爪：一條雲做的手臂＋發光的三根爪子
        cloudLimb(h, y, 40, 30, (px, py, r, i) => { g.fillStyle = i % 2 ? '#1e152e' : '#251a36'; g.beginPath(); g.arc(px, py, r, 0, TAU); g.fill(); if (i % 3 === 0) { g.strokeStyle = `rgba(${VIO},.3)`; g.lineWidth = 3; g.beginPath(); g.arc(px, py, r - 2, PI * 1.15, PI * 1.85); g.stroke(); } });
        if (!EMIT()) { g.fillStyle = '#1a1226'; g.beginPath(); g.arc(h.x, y, 52, 0, TAU); g.fill(); g.beginPath(); g.arc(h.x + h.from * 26, y - 22, 34, 0, TAU); g.fill(); }
        g.save(); g.globalCompositeOperation = 'lighter'; glowDot(h.x - h.from * 70, y, 90, [[0, VIO, .35], [1, VIO, 0]]); g.restore();
        for (let i = -1; i <= 1; i++) {
          const bx = h.x - h.from * 34, by = y + i * 22, tx = h.x - h.from * 120, ty = y + i * 30 + 10;
          g.fillStyle = '#efe8ff'; g.beginPath(); g.moveTo(bx, by - 8); g.quadraticCurveTo((bx + tx) / 2, by - 14, tx, ty); g.quadraticCurveTo((bx + tx) / 2, by + 2, bx, by + 8); g.fill();
        }
        if (!warn) { g.strokeStyle = `rgba(${BOLT},.5)`; g.lineWidth = 3; for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(h.x - h.from * 110, y + i * 30 + 10); g.lineTo(h.x + h.from * 160, y + i * 26 + 6); g.stroke(); } }   // 劃過的殘光
      } else if (h.kind === 'tail') {                             // 雲裡伸出的蛇尾：一節一節的蛇身＋張嘴的蛇頭
        cloudLimb(h, y, 22, 16, (px, py, r, i) => { g.fillStyle = '#0b0612'; g.beginPath(); g.arc(px, py, r + 3, 0, TAU); g.fill(); });
        cloudLimb(h, y, 22, 16, (px, py, r, i) => { g.fillStyle = i % 2 ? '#2e5a34' : '#25492b'; g.beginPath(); g.arc(px, py, r, 0, TAU); g.fill(); g.fillStyle = 'rgba(200,230,180,.18)'; g.beginPath(); g.arc(px, py - r * .4, r * .45, 0, TAU); g.fill(); });
        g.save(); g.translate(h.x, y); g.scale(-h.from * 1.6, 1.6);
        g.fillStyle = '#0b0612'; g.beginPath(); g.ellipse(10, 0, 22, 15, 0, 0, TAU); g.fill();
        g.fillStyle = '#2e5a34'; g.beginPath(); g.moveTo(-4, -11); g.quadraticCurveTo(22, -17, 33, -9); g.lineTo(6, 0); g.lineTo(33, 12); g.quadraticCurveTo(18, 15, -4, 11); g.closePath(); g.fill();
        g.fillStyle = '#7a1010'; g.beginPath(); g.moveTo(8, 0); g.lineTo(32, -8); g.lineTo(32, 11); g.closePath(); g.fill();
        g.fillStyle = '#f2ead8'; g.beginPath(); g.moveTo(27, -8); g.lineTo(25, 2); g.lineTo(23, -8); g.moveTo(27, 11); g.lineTo(25, 3); g.lineTo(23, 11); g.fill();
        g.fillStyle = `rgb(${RED})`; g.beginPath(); g.ellipse(12, -7, 3.4, 2.3, 0, 0, TAU); g.fill();
        g.restore();
        if (!warn) { g.save(); g.globalCompositeOperation = 'lighter'; const gr = g.createLinearGradient(h.x, 0, h.x + h.from * 260, 0); gr.addColorStop(0, 'rgba(140,255,170,.45)'); gr.addColorStop(1, 'rgba(140,255,170,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(h.x + h.from * 130, y, 130, h.hi ? 40 : 30, 0, 0, TAU); g.fill(); g.restore(); }
      }
      else { if (!warn) { g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = `rgba(${BOLT},.6)`; g.beginPath(); g.ellipse(h.x, y - 20, 80, 36, 0, 0, TAU); g.fill(); g.strokeStyle = `rgba(${VIO},.9)`; g.lineWidth = 3; boltPath(h.x + h.from * 300, y - 20, h.x, y - 20, Math.floor(timer * 20), 6, 18); g.stroke(); g.restore(); } else { g.fillStyle = `rgba(${BOLT},${.3 + .5 * k})`; g.beginPath(); g.arc(h.from > 0 ? VW - 30 : 30, y - 20, 16 + 10 * k, 0, TAU); g.fill(); } }
      if (warn) { glowDot(h.from > 0 ? VW - 20 : 20, y, 60, [[0, VIO, .25 + .45 * k], [1, VIO, 0]]); }
    } else if (h.type === 'screech') {                            // 鵺鳴：從嘴（雲的中間）一圈圈往外擴的聲波，吼出來的那一下往地面打一道音柱
      const sy = boss.form === 'beast' ? boss.y + 30 : CLOUD.y + 10;
      for (let i = 0; i < 3; i++) { const r = ((h.t * 1.6 + i / 3) % 1), R = 60 + r * 260; g.strokeStyle = `rgba(${VIO},${(1 - r) * .55})`; g.lineWidth = 4; g.beginPath(); g.arc(h.x, sy, R, 0, TAU); g.stroke(); }
      for (const [t0, hi] of [[.8, 1], [1.4, 0]]) { const u = (h.t - t0) / .3; if (u >= 0 && u < 1) { g.save(); g.globalCompositeOperation = 'lighter'; const y1 = hi ? GROUND - 180 : GROUND - 30, gr = g.createLinearGradient(0, sy, 0, y1); gr.addColorStop(0, `rgba(${VIO},0)`); gr.addColorStop(1, `rgba(${BOLT},${.5 * (1 - u)})`); g.fillStyle = gr; g.fillRect(h.x - 46, sy, 92, y1 - sy + 20); g.restore(); } }
    } else if (h.type === 'orb') {
      const y = GROUND - 36 - Math.abs(Math.sin(h.ph * 8)) * 8;
      glowDot(h.x, y, 54, [[0, BOLT, .7], [1, VIO, 0]]); g.fillStyle = '#f4f0ff'; g.beginPath(); g.arc(h.x, y, 24, 0, TAU); g.fill();
      g.strokeStyle = `rgba(${VIO},.9)`; g.lineWidth = 2; for (let i = 0; i < 3; i++) { const a = timer * 20 + i * 2.1; boltPath(h.x, y, h.x + Math.cos(a) * 40, y + Math.sin(a) * 40, Math.floor(timer * 30) + i, 3, 8); g.stroke(); }
    } else if (h.type === 'pylon') {                              // 雷樁：從背上甩出去、插在地上的雷晶柱（頂端一顆跳動的電球）
      const k = Math.min(1, h.t / h.fly), x = h.sx + (h.x - h.sx) * k, y = h.sy + (GROUND - 66 - h.sy) * k - 160 * 4 * k * (1 - k);
      if (k >= 1 && !EMIT()) {
        g.fillStyle = '#0b0612'; g.beginPath(); g.moveTo(h.x - 11, GROUND); g.lineTo(h.x - 5, GROUND - 64); g.lineTo(h.x, GROUND - 74); g.lineTo(h.x + 5, GROUND - 64); g.lineTo(h.x + 11, GROUND); g.closePath(); g.fill();
        g.fillStyle = '#4a3470'; g.beginPath(); g.moveTo(h.x - 7, GROUND); g.lineTo(h.x - 3, GROUND - 62); g.lineTo(h.x, GROUND - 70); g.lineTo(h.x + 3, GROUND - 62); g.lineTo(h.x + 7, GROUND); g.closePath(); g.fill();
        g.strokeStyle = `rgba(${VIO},.8)`; g.lineWidth = 1.5; boltPath(h.x, GROUND - 4, h.x, GROUND - 66, Math.floor(timer * 18 + h.x), 4, 3); g.stroke();
      }
      glowDot(x, y, 30, [[0, BOLT, .85], [1, VIO, 0]]); g.fillStyle = '#f4f0ff'; g.beginPath(); g.arc(x, y, 7 + Math.sin(timer * 40 + h.x) * 1.5, 0, TAU); g.fill();
    } else if (h.type === 'cage' && h.t > .35 && h.k < 3) {
      const x0 = h.xs[h.k], x1 = h.xs[h.k + 1];
      if (h.fire > 0) { g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = `rgba(${BOLT},.95)`; g.lineWidth = 10; for (const yy of [GROUND - 20, GROUND - 42]) { boltPath(x0, yy, x1, yy, Math.floor(timer * 30), 10, 10); g.stroke(); } g.restore(); }
      else { const w = h.warnK || 0; if (Math.sin(timer * (30 + 40 * w)) > -.3) { g.strokeStyle = `rgba(${VIO},${.25 + .6 * w})`; g.lineWidth = 1 + 2 * w; boltPath(x0, GROUND - 30, x1, GROUND - 30, Math.floor(timer * 16), 8, 4 + 6 * w); g.stroke(); } }   // 兩根雷樁之間先閃細細的電弧（越來越粗、越閃越快），再放電
    }
  }
}

function paintBG(c) {                                         // 夜裡的清涼殿：紫黑的天、厚厚的雷雲、宮殿屋頂的剪影
  let gr = c.createLinearGradient(0, 0, 0, GROUND);
  gr.addColorStop(0, '#07040e'); gr.addColorStop(.6, '#1a1030'); gr.addColorStop(1, '#2e2048');
  c.fillStyle = gr; c.fillRect(0, 0, VW, VH);
  for (let i = 0; i < 10; i++) { const x = (i * 173) % VW, y = 60 + (i % 3) * 40, r = 150 + (i % 4) * 40; const cg = c.createRadialGradient(x, y, 10, x, y, r); cg.addColorStop(0, 'rgba(60,40,90,.6)'); cg.addColorStop(1, 'rgba(30,20,50,0)'); c.fillStyle = cg; c.fillRect(x - r, y - r, r * 2, r * 2); }
  c.fillStyle = 'rgba(10,8,18,.95)';                                       // 宮殿屋頂
  c.beginPath(); c.moveTo(80, 600); c.quadraticCurveTo(420, 520, 720, 500); c.quadraticCurveTo(1020, 520, 1360, 600); c.lineTo(1300, 620); c.lineTo(140, 620); c.closePath(); c.fill();
  c.fillRect(180, 620, 1080, 120);
  c.fillStyle = 'rgba(200,60,50,.55)'; for (let x = 220; x < 1240; x += 110) c.fillRect(x, 630, 10, 110);   // 朱紅的柱子
  c.fillStyle = 'rgba(255,200,120,.25)'; for (let x = 270; x < 1200; x += 220) c.fillRect(x, 660, 50, 40);
  gr = c.createLinearGradient(0, GROUND, 0, VH); gr.addColorStop(0, '#2a2236'); gr.addColorStop(1, '#0a0810');
  c.fillStyle = gr; c.fillRect(0, GROUND, VW, VH - GROUND);
  c.fillStyle = 'rgba(200,180,255,.25)'; c.fillRect(0, GROUND, VW, 3);
}
function drawBack() {                                          // 暴走：畫面泛紅；最後暴走：更暗
  const b = boss; if (!b) return;
  if (BERSERK()) { g.fillStyle = `rgba(120,10,10,${.18 + .06 * Math.sin(timer * 6)})`; g.fillRect(0, 0, VW, GROUND); }
  if (b.rage && !b.rage.over) { g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, 0, VW, GROUND); }
  if (b.scr || BERSERK()) { if (Math.sin(timer * 3.1) > .96) { g.fillStyle = 'rgba(200,190,255,.12)'; g.fillRect(0, 0, VW, GROUND); } }
  if (P2() || b.rage) {                                           // 第二階段起下起雷雨：斜斜的雨絲＋遠方天空偶爾一道閃電照亮宮殿
    const fl = Math.sin(timer * 1.7) > .985 || Math.sin(timer * 2.3 + 2) > .99;
    if (fl) { g.fillStyle = 'rgba(190,170,255,.16)'; g.fillRect(0, 0, VW, GROUND); g.strokeStyle = 'rgba(220,210,255,.5)'; g.lineWidth = 2; const sx = 200 + (Math.floor(timer * .7) * 397) % 1040; boltPath(sx, 0, sx + 60, 380, Math.floor(timer), 7, 26); g.stroke(); }
    g.strokeStyle = 'rgba(170,160,220,.22)'; g.lineWidth = 1.2; g.beginPath();
    for (let i = 0; i < 70; i++) { const x = ((i * 211 + timer * 260) % (VW + 200)) - 100, y = ((i * 137 + timer * 1300) % (GROUND + 60)) - 60; g.moveTo(x, y); g.lineTo(x - 10, y + 34); }
    g.stroke();
  }
}

// ---------------------------------------------------------------------
// 血量：60% 進雷獄暴走；0 進鵺鳴・終焉
// ---------------------------------------------------------------------
function onDamage(b) {
  if (b.phase !== 2 && b.hp < b.maxHp * .4) b.hp = Math.ceil(b.maxHp * .4);   // 第二階段開始前，血不會掉到 40% 以下（不會在力竭時直接被打死、跳過第二階段）
  if (!b.bz && b.hp <= b.maxHp * .6 && b.form === 'beast') {
    b.bz = { pending: true }; b.sw = null; b.air = 0; b.bolt = 0; b.cling = 0;
    hazards = hazards.filter(h => h.type === 'mark' || h.type === 'bolt');
    setBoss('bz_roar', 1.3); SFX.roar(); texts.push({ x: cx(), y: b.y - 30, t: 1.4, m: 1.4, s: '雷獄暴走', col: '255,120,100', big: true });
  }
}
function onLethal(b) {
  if (b.rage) return true;
  b.rage = { t: 0 }; b.hp = 0; b.sw = null; b.air = 0; b.bolt = 0; b.bz = { done: true };
  b.scr = { name: 'rage', t: 0, i: 0 }; setBoss('rage', 99);
  SFX.roar(); shake = 16; for (let i = 0; i < 4; i++) ring(cx(), cy(), RED, i * .12);
  texts.push({ x: cx(), y: b.y - 30, t: 1.6, m: 1.6, s: '鵺鳴・終焉', col: '255,120,100', big: true });
  return true;
}
function rageEnd() {
  const b = boss; b.rage.over = true; b.scr = null;
  hazards = [];
  setBoss('dead', 3); state = 'win'; slowmo = .25; endAt = performance.now(); shake = 18; SFX.win(); if (window.recordWin) recordWin();
  for (let i = 0; i < 60; i++) shatter(cloudX() + rand(-150, 150), CLOUD.y + rand(-60, 60), 1);
}
function create() {
  return { x: CLOUD.x - BEAST.w / 2, y: CLOUD.y - BEAST.h / 2, w: BEAST.w, h: BEAST.h, face: -1, hp: HP, maxHp: HP, phase: 1,
    st: 'trial', t: 99, flash: 0, last: '', form: 'cloud', cloudIn: 0, trial: true, trialN: 0, scr: { name: 'trial', t: 0, i: 0 },
    crouch: 0, tailA: .4, mouth: 0, run: 0, spark: 0, air: 0, bz: null };
}

BOSSES['nue'] = {
  deflect: dfl({ tele: ['tele_pounce', 'pounce_wait', 'pounce_air', 'tele_tail'], atk: ['pounce_land', 'tail_go'], rest: b => { b.air = 0; b.sw = null; setBoss('idle', .4); if (BERSERK()) { b.bz.t0 -= 2; texts.push({ x: cx(), y: b.y - 50, t: 1, m: 1, s: '雷獄 −2s', col: GOLD }); } } }),   // 暴走中彈刀：暴走時間少 2 秒
  name: '鵺・雷獄', name2: '鵺・雷獄・第二階段',
  create, update, updateHazards, draw, drawHazards, drawBack, hzBox, onDamage, onLethal,
  paintBG, noSnow: true, band: ['#2a2236', '#0a0810'],
  barFill: b => b.trial ? (b.barT === undefined ? 0 : clamp(b.barT / 1.5, 0, 1)) : 1,
  immune: b => !!b.trial || !!b.rage || b.form !== 'beast',
  dmgMul: b => BERSERK() ? BZ.take : b.st === 'spent' ? BZ.spentTake : 1,
  status: b => b.trial ? (b.trialN ? `黑雲裡有什麼東西……撐過試煉（${Math.min(5, b.trialN)} / 5）` : '黑雲裡有什麼東西……')
    : b.rage ? (b.rage.over ? '' : `鵺鳴・終焉　撐過 ${Math.max(0, RAGE_T - (b.scr ? b.scr.t : RAGE_T)).toFixed(1)}s`)
    : BERSERK() ? `雷獄暴走 ${Math.max(0, BZ.t - (timer - b.bz.t0)).toFixed(1)}s（受到的傷害 ×0.5）`
    : b.st === 'spent' ? `力竭！（受到的傷害 ×1.3）` : '',
  debug: { go: a => { const b = boss; if (b.trial) { b.trial = false; b.scr = null; b.form = 'beast'; b.y = GROUND - b.h; hazards = []; } startAtk(a); } },
  hint: b => b.rage ? '提示：終焉是固定的劇本：雲爪、落雷、黑雲雨、蛇尾、鵺鳴、雷獸、最後兩排天雷各留一個缺口'
    : b.trial ? '提示：開場的黑雲試煉打不到牠，撐過五招血條才會亮：雲爪看高度、落雷看雷種、黑雲雨跨過虛線、鵺鳴先別跳再跳'
    : '提示：鵺很過動，招式一個接一個；壁蹴、雷走看身體壓低（跳）還是挺高（別跳）；血量 60% 會雷獄暴走 18 秒，撐完牠會力竭'
};
})();
