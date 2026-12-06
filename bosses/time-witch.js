// =====================================================================
// Boss：時之魔女・刻（第 4 關，非常難）
// 會操控時間的魔女。前搖都靠動作判斷（沒有文字、沒有輔助線），攻擊都做得很大、看得清楚（不放小彈幕）
//
// 招式：
//   時之針：舉杖、背後的時鐘光環變大 → 兩根巨大的時鐘指針半透明浮現，接著以牠為中心旋轉橫掃（轉的時候牠站著不動：可以打）
//   時光球：杖往前指、杖尖聚光 → 射出三顆大大的時光球，飛一段後停住閃一下，再沿原路倒飛回來
//   秒針突刺：你背後先出現一個金色的「未來的牠」→ 0.45 秒後牠真的出現在那裡刺過來（刺完會停一下：輸出時機）
//   時緩：杖往下一點 → 你腳下張開一個藍色的時鐘圈；在圈裡你「所有動作」都變成一半速度（跑、跳、出招都變慢，頭上會出現藍色時鐘）
//   鏡之術：杖往上舉、時鐘光環倒轉 → 牠身邊浮現一個「黑色的你」，用你這個角色的技能打你（每個角色不一樣，前搖都看得到）
//   時停：滴答聲越來越快、畫面慢慢變灰 → 整個世界停住、你不能動，只有牠一邊瞬移一邊在你周圍變出巨大的飛刀
//         → 時間恢復後飛刀一把一把朝你現在的位置射過來（用跑的、跳的或衝刺躲）
//
// 時之回溯：3 秒內被打超過 30 點 → 時間倒流，把這 3 秒受到的傷害回復一半（不能只靠奧義一口氣灌傷害）
//
// 血量剩一半：「時之狹間」14 秒 —— 無敵、在空中一直瞬移出招（每四招一次短時停），結束後力竭跌在地上好幾秒（大破綻）
//   之後是第二階段「時間崩壞」：背景大時鐘碎掉，前搖更短，時停更頻繁、飛刀變四把，突刺連兩次，時緩和鏡之術放完直接接下一招
//
// 所有狀態都存在 boss 物件和 hazards 裡（錄影工具才能存檔／讀檔）
// =====================================================================
(() => {
const GOLD = '255,210,120', AZURE = '130,200,255', WHITE = '255,255,255', VIOLET = '170,140,255', SHADE = '70,40,120';
const HP = 130;
const FLOAT_Y = GROUND - 100;                             // 平常浮在離地 40 的高度（跳起來砍得到）
const STOP_EVERY = [11, 8], STOP_TIME = [2.4, 2.8], KNIVES = [3, 4];   // 各階段幾秒一次時停、時停多久、變出幾把飛刀
const RIFT_TIME = 14;                                     // 時之狹間持續秒數
const HEAL = { win: 3, over: 30 };                        // 時之回溯：win 秒內被打超過 over 點就回一半
const SLOW = .5;                                          // 時緩：主角的時間變成 0.5 倍
const stage = () => boss.stage || 1;
const sp = () => (stage() === 2 ? .75 : 1) * (boss.rift ? .7 : 1);   // 第二階段、時之狹間：前搖、後搖更短
const immune = b => !!b.rift || b.st === 'intro' || b.st === 'rift_in';

function create() {
  return { x: VW - 300, y: FLOAT_Y - 60, w: 64, h: 120, face: -1, hp: HP, maxHp: HP, phase: 1, stage: 1,
    st: 'intro', t: 2, tMax: 2, flash: 0, alpha: 0, last: '', ph: 0,
    staffA: -.6, halo: 1, glow: 0, clockA: 0,            // 杖的角度（0＝朝前）、光環轉速、發光程度、光環指針角度
    stopT: 8, stop: null, crack: 0, after: null, rift: null, riftDone: false,
    dmgLog: [], prevHp: HP, slowT: 0, slowSaid: false };
}
const cx = () => boss.x + boss.w / 2, cy = () => boss.y + boss.h / 2;
const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2;
function faceP() { boss.face = pcx() > cx() ? 1 : -1; }
function setCenter(x, y) { boss.x = x - boss.w / 2; boss.y = y - boss.h / 2; }
const fx = o => hazards.push(Object.assign({ fx: true, life: o.max }, o));
function tick(f = 1) { tone(2200 * f, .03, 'square', .035); }
function chime(f = 1) { tone(880 * f, .6, 'sine', .07, .999); tone(1320 * f, .5, 'sine', .04, .999); }

// ---- 瞬移：淡出 → 換位置 → 淡入，再接 after 指定的狀態 ----
function pickSpot(air) {
  let x, tries = 0;
  do x = rand(200, VW - 200); while (Math.abs(x - pcx()) < 240 && ++tries < 20);
  if (air) return [x, rand(330, 520)];
  const y = Math.random() < .25 && PLATS.length ? (PLATS.find(pl => x > pl.x && x < pl.x + pl.w)?.y ?? GROUND) - 70 : FLOAT_Y;
  return [x, Math.min(y, FLOAT_Y)];
}
function blinkTo(x, y, after, t = .2) {
  const b = boss; b.bx = x; b.by = y; b.after = after;
  fx({ type: 'blinkfx', x: cx(), y: cy(), max: .35 }); SFX.blink();
  setBoss('blink_out', t);
}

function pickAttack() {
  let list = ['hands', 'orbs', 'thrust', 'zone', 'mirror', 'orbs', 'thrust', 'mirror'];
  if (hazards.some(h => h.type === 'zone')) list = list.filter(a => a !== 'zone');   // 場上已經有時緩圈就不再放
  list = list.filter(a => a !== boss.last);
  const a = list[Math.floor(rand(0, list.length))]; boss.last = a; return a;
}
const WIND = { hands: .62, orbs: .5, thrust: .45, zone: .42, mirror: .45 };
function startMove(a) {
  const b = boss; b.move = a;
  if (a === 'thrust') { startThrust(); return; }
  setBoss('windup', WIND[a] * sp());
}
function nextMove(rest) {                                   // 出完一招：休息一下，再挑下一招
  const b = boss;
  if (b.stopT <= 0) { b.stopT = STOP_EVERY[stage() - 1]; setBoss('ts_wind', 1.1); return; }   // 時停時間到了
  setBoss('idle', rest ?? rand(...(stage() === 2 ? [.1, .22] : [.2, .38])));   // 難度：比劍鬼更緊湊（非常難）
}

// ---------------------------------------------------------------------
// 更新
// ---------------------------------------------------------------------
function update(dt) {
  const b = boss, p = player;
  b.flash -= dt; b.ph += dt; b.clockA += dt * b.halo * (b.stop ? 0 : 1);
  const stopped = b.stop && b.stop.t > 0;
  if (!stopped && !b.rift && !['intro', 'ts_wind', 'ts_stop', 'rift_in', 'spent', 'dead'].includes(b.st)) b.stopT -= dt;
  b.dmgLog = b.dmgLog.filter(d => timer - d.t < HEAL.win);
  if (b.rift && !['rift_in'].includes(b.st)) b.rift.t -= dt;
  b.t -= dt;
  let staff = -.6, halo = 1, glow = 0, bob = Math.sin(b.ph * 2) * 5;

  switch (b.st) {
    case 'intro':                                          // 從時鐘裡浮現
      setCenter(VW - 300, FLOAT_Y); faceP(); b.alpha = clamp(1 - b.t / b.tMax, 0, 1); halo = 4; glow = 1;
      if (b.t <= 0) { b.alpha = 1; chime(); for (let i = 0; i < 3; i++) ring(cx(), cy() - 30, GOLD, i * .12); setBoss('idle', .8); }
      break;
    case 'idle':
      { faceP(); const ty = (b.by ?? FLOAT_Y) + bob; setCenter(cx(), cy() + (ty - cy()) * Math.min(1, dt * 3)); }   // 在原地上下飄
      if (b.t <= 0) { const [x, y] = pickSpot(); blinkTo(x, y, 'move'); }   // 每一招之前先瞬移到別的地方
      break;
    case 'blink_out':
      b.alpha = clamp(b.t / b.tMax, 0, 1);
      if (b.t <= 0) { setCenter(b.bx, b.by); faceP(); fx({ type: 'blinkfx', x: cx(), y: cy(), max: .35 }); setBoss('blink_in', .18); }
      break;
    case 'blink_in':
      b.alpha = clamp(1 - b.t / b.tMax, 0, 1); faceP();
      if (b.t <= 0) { b.alpha = 1; if (b.after === 'move') startMove(pickAttack()); else if (b.after === 'rift') riftAct(); else if (b.after) setBoss(b.after, b.afterT || .5); }
      break;

    // ---- 前搖 ----
    case 'windup': {
      const k = clamp(1 - b.t / b.tMax, 0, 1); faceP();
      if (b.move === 'hands') { staff = -2.6; halo = 1 + 5 * k; glow = k; if (!b.handsUp) { b.handsUp = true; castHands(); } }
      else if (b.move === 'orbs') { staff = 0; glow = k; if (Math.random() < dt * 40) { const [tx, ty] = staffTip(); spark(tx + rand(-30, 30), ty + rand(-30, 30), 1, AZURE, 150, PI); } }
      else if (b.move === 'zone') { staff = 1.2; glow = k; halo = .3; }
      else if (b.move === 'mirror') { staff = -1.5; halo = -4; glow = k; if (Math.random() < dt * 8) tick(.8); }
      if (b.t <= 0) {
        b.handsUp = false;
        if (b.move === 'hands') setBoss('channel', 2.2);
        else if (b.move === 'orbs') { fireOrbs(); setBoss('recover', .6 * sp()); }
        else if (b.move === 'zone') { castZone(); stage() >= 2 ? startMove(pickNonPassive()) : setBoss('recover', .6 * sp()); }
        else if (b.move === 'mirror') { castMirror(); stage() >= 2 ? startMove(pickNonPassive()) : setBoss('recover', .7 * sp()); }
      }
      break;
    }
    case 'channel':                                        // 時之針轉動中：牠站著不動（可以冒險靠近打）
      staff = -2.6; halo = 6; glow = 1; faceP();
      if (b.t <= 0) setBoss('recover', .6 * sp());
      break;
    case 'recover':
      faceP(); staff = .3; halo = .5;
      if (b.t <= 0) nextMove();
      break;

    // ---- 秒針突刺 ----
    case 'th_mark':                                        // 未來的牠先出現在你背後
      b.alpha = clamp(b.t / b.tMax, 0, 1) * .6;
      if (Math.random() < dt * 14) tick(1.2);
      if (b.t <= 0) { setCenter(b.tx, b.ty); b.face = b.tdir; b.alpha = 1; flare(cx(), cy(), 120, GOLD, .18); SFX.slash(); setBoss('th_go', .14); }
      break;
    case 'th_go': {                                        // 刺
      staff = 0; glow = 1;
      const hb = { x: b.face > 0 ? cx() : cx() - 170, y: cy() - 30, w: 170, h: 60 };
      if (overlap(p, hb)) hurtPlayer(1, cx());
      if (b.t <= 0) {
        if (b.thLeft > 0) { b.thLeft--; startThrust(true); }   // 第二階段：再刺一次
        else if (b.rift) riftNext(); else setBoss('th_rec', .75 * sp());
      }
      break;
    }
    case 'th_rec': staff = .5; if (b.t <= 0) nextMove(); break;   // 刺完停一下（輸出時機）

    // ---- 時停 ----
    case 'ts_wind': {                                      // 前兆：滴答聲越來越快、畫面慢慢變灰
      const k = clamp(1 - b.t / b.tMax, 0, 1); faceP(); staff = -2.9; halo = 8 * k; glow = k;
      b.tickT = (b.tickT ?? 0) - dt; if (b.tickT <= 0) { tick(1 + k); b.tickT = .22 - .17 * k; }
      if (b.t <= 0) startStop(STOP_TIME[stage() - 1], KNIVES[stage() - 1]);
      break;
    }
    case 'ts_stop': {                                      // 時停中：只有牠在動 —— 瞬移到你周圍，一個位置變一把巨大飛刀
      const s = b.stop; if (!s) { setBoss('recover', .5); break; } s.t -= dt; halo = 0; glow = 1;
      s.next -= dt;
      if (s.next <= 0 && s.placed < s.n) {
        const a = s.base + s.placed / s.n * TAU + rand(-.25, .25), r = rand(250, 320);
        const x = clamp(s.ox + Math.cos(a) * r, 60, VW - 60), y = clamp(s.oy + Math.sin(a) * r * .8, 250, GROUND - 60);
        fx({ type: 'blinkfx', x: cx(), y: cy(), max: .3 }); setCenter(x, y); faceP(); fx({ type: 'blinkfx', x, y, max: .3 });
        staff = 0; b.staffA = 0;
        const k0 = Math.atan2(s.oy - y, s.ox - x);
        hazards.push({ type: 'knife', x: x + Math.cos(k0) * 70, y: y + Math.sin(k0) * 70, ang: k0, placed: true, order: s.placed, wait: 0, spd: 0, life: 4 });
        tone(1500 + s.placed * 120, .1, 'triangle', .06); SFX.blink();
        s.placed++; s.next = (s.t0 - .4) / s.n;
      } else staff = .2;
      if (s.t <= 0) { releaseKnives(); b.stop = null; if (b.rift) riftNext(); else setBoss('recover', 1.0 * sp()); }
      break;
    }

    // ---- 半血：時之狹間 ----
    case 'rift_in':                                        // 升到半空、鐘聲大作，把你震開
      staff = -2.9; halo = -10; glow = 1; setCenter(cx() + (VW / 2 - cx()) * Math.min(1, dt * 3), cy() + (380 - cy()) * Math.min(1, dt * 3)); b.alpha = 1;
      b.bell = (b.bell ?? 0) - dt; if (b.bell <= 0 && b.bells < 12) { chime(.8 + b.bells * .02); ring(cx(), cy() - 30, GOLD); b.bells++; b.bell = .11; }
      if (!b.sub && b.t < 1.0) { b.sub = 1; p.vx = (pcx() > cx() ? 1 : -1) * 520; p.vy = -320; p.ground = false; for (let i = 0; i < 3; i++) ring(cx(), cy(), GOLD, i * .15); }
      if (b.t <= 0) riftNext();
      break;
    case 'rift_rec': staff = .3; if (b.t <= 0) riftNext(); break;
    case 'spent':                                          // 時之狹間結束：力竭跌在地上（大破綻）
      staff = 1.4; halo = .1; b.alpha = 1; setCenter(cx(), cy() + ((GROUND - 50) - cy()) * Math.min(1, dt * 6));
      if (Math.random() < dt * 10) glint(cx() + rand(-30, 30), cy() + rand(-30, 30), GOLD, 0, -40, .5);
      if (b.t <= 0) { b.stopT = 4; nextMove(.3); }
      break;
    case 'dead':
      b.alpha = Math.max(0, b.t / 3); staff = 1.4; halo = -1;
      if (Math.random() < dt * 30) glint(cx() + rand(-50, 50), cy() + rand(-60, 60), GOLD, 0, -50, .6);
      break;
  }
  if (b.stage === 2) b.crack = Math.min(1, b.crack + dt * .8);
  // 時緩：主角在圈裡就變慢（頭上出現藍色時鐘、第一次進去會跳出「減速」）
  const inZone = hazards.some(h => h.type === 'zone' && h.t > 0 && Math.abs(pcx() - h.x) < h.r && p.y + p.h > GROUND - h.r * .9);
  b.slowT = inZone ? Math.min(1, b.slowT + dt * 6) : Math.max(0, b.slowT - dt * 6);
  if (inZone && !b.slowSaid) { b.slowSaid = true; texts.push({ x: pcx(), y: p.y - 20, t: 1, m: 1, s: '減速', col: AZURE }); tone(300, .4, 'sine', .07, .4); }
  if (!inZone) b.slowSaid = false;
  // 姿勢平滑過渡
  const s = 1 - Math.exp(-dt * 12);
  b.staffA += (staff - b.staffA) * s; b.halo += (halo - b.halo) * s; b.glow += (glow - b.glow) * s;
}
function pickNonPassive() { const l = ['hands', 'orbs', 'thrust'].filter(a => a !== boss.last); const a = l[Math.floor(rand(0, l.length))]; boss.last = a; return a; }

// ---------------------------------------------------------------------
// 各招式
// ---------------------------------------------------------------------
function staffTip() { const b = boss, a = b.staffA; return [cx() + b.face * Math.cos(a) * 60, cy() - 10 + Math.sin(a) * 60]; }
function castHands(single) {                                // 時之針：長針（快）＋短針（慢、反方向），從牠身上轉出去
  const b = boss, ax = cx(), ay = cy() - 10, toP = Math.atan2(pcy() - ay, pcx() - ax), dir = Math.random() < .5 ? 1 : -1;
  hazards.push({ type: 'hand', cx: ax, cy: ay, len: 620, wd: 26, ang: toP - dir * 1.9, w: dir * 2.2, warn: .75 * sp(), act: single ? 1.6 : 2.6, life: 4 });
  if (!single) hazards.push({ type: 'hand', cx: ax, cy: ay, len: 360, wd: 34, ang: toP + PI, w: -dir * 1.2, warn: .75 * sp(), act: 2.6, life: 4 });
  chime(.7);
}
function fireOrbs() {                                       // 時光球：三顆（第二階段五顆）大球，飛出去 → 停住 → 沿原路倒飛回來
  const [tx, ty] = staffTip(), n = stage() >= 2 ? 5 : 3, base = Math.atan2(pcy() - ty, pcx() - tx);
  for (let i = 0; i < n; i++) {
    const a = base + (i - (n - 1) / 2) * .42, v = 420;
    hazards.push({ type: 'orb', x: tx, y: ty, vx: Math.cos(a) * v, vy: Math.sin(a) * v, ph: 'out', t: 1.0, life: 4 });
  }
  flare(tx, ty, 160, AZURE, .2); tone(600, .25, 'triangle', .08, 1.6);
}
function startThrust(again) {                               // 秒針突刺：未來的牠先出現在你背後
  const b = boss, behind = -player.face, x = clamp(pcx() + behind * 100, 60, VW - 60), y = clamp(pcy() - 10, 120, FLOAT_Y);
  b.tx = x; b.ty = y; b.tdir = -behind;
  if (!again) b.thLeft = stage();                            // 第一階段連刺兩次、第二階段連刺三次
  fx({ type: 'future', x, y, face: -behind, max: .45 * sp() + .05 });
  SFX.blink(); setBoss('th_mark', .45 * sp());
}
function castZone() {                                       // 時緩：在你腳下張開時鐘圈
  hazards.push({ type: 'zone', x: clamp(pcx(), 160, VW - 160), r: 150, t: 4, life: 4 });
  tone(300, .5, 'sine', .08, .5); tone(150, .8, 'sine', .06, .5);
}
const playerTime = () => boss && boss.slowT > 0 ? 1 - (1 - SLOW) * boss.slowT : 1;   // 給 game.js：主角這一格的時間倍率

// ---- 鏡之術：黑色的你，用你這個角色的技能打你 ----
function castMirror() {
  const b = boss, c = player.char, J = JSON.parse(JSON.stringify(player.J));
  const sx = clamp(cx() + b.face * 60, 60, VW - 60), sy = Math.min(GROUND, cy() + 40);   // 黑影出現在牠身邊
  const m = { type: 'mirror', kind: c, J, jx: player.x, jy: player.y, x: sx, y: sy, face: pcx() > sx ? 1 : -1, t: 0, ph: 'wind', hit: false, life: 3.5 };
  if (c === 'lan') { m.wind = .75; m.x = clamp(sx - m.face * 80, 60, VW - 60); }           // 往後跳開、拉弓
  else if (c === 'iron') { m.wind = .85; }                                                 // 舉起巨劍
  else if (c === 'fei') { m.wind = .6; }                                                   // 蹲低、要跳
  else if (c === 'zhi') { m.wind = .7; m.tx = clamp(pcx(), 60, VW - 60); m.ty = floorBelow(m.tx, player.y + player.h - 20); }   // 腳下浮現金色的圈
  else { m.kind = 'yuan'; m.wind = .7; m.tx = clamp(pcx(), 40, VW - 40); m.ty = clamp(pcy(), 200, GROUND - 30); }   // 在你身上放下印記
  hazards.push(m);
  tone(500, .4, 'sawtooth', .05, .4); tone(250, .5, 'sine', .06, .5);
  for (let i = 0; i < 2; i++) ring(m.x, m.y - 30, VIOLET, i * .1);
}
function updateMirror(h, dt) {
  const p = player;
  h.t += dt;
  if (h.ph === 'wind') {
    if (h.kind === 'fei' && h.t > h.wind * .5 && !h.jumped) { h.jumped = true; h.tx = clamp(pcx(), 60, VW - 60); }   // 跳起來時鎖定你的位置
    if (h.t >= h.wind) { h.ph = 'go'; h.t = 0; launchMirror(h); }
    return;
  }
  if (h.ph === 'go') {
    if (h.kind === 'yuan') {                                // 瞬斬：沿直線衝過印記
      const k = Math.min(1, h.t / .14); h.cx = h.x + (h.ex - h.x) * k; h.cy = h.y - 30 + (h.ey - (h.y - 30)) * k;
      if (segHit(h.x, h.y - 30, h.cx, h.cy, 30)) hurtPlayer(1, h.x);
      if (k >= 1) { h.ph = 'out'; h.t = 0; }
    } else if (h.kind === 'lan') {                          // 爆裂箭：飛到你剛剛的位置爆炸
      const k = Math.min(1, h.t / .3); h.ax = h.x + (h.tx - h.x) * k; h.ay = h.y - 40 + (h.ty - (h.y - 40)) * k;
      if (k >= 1) { h.ph = 'out'; h.t = 0; boom(h.tx, h.ty, 130, VIOLET); }
    } else if (h.kind === 'iron') {                         // 山崩：巨劍砸下去，兩邊送出震波
      if (!h.hit) { h.hit = true; shake = 14; SFX.slam(); boom(h.x + h.face * 70, GROUND - 40, 110, VIOLET); hazards.push({ type: 'wave', x: h.x, dir: -1, life: 2.5 }, { type: 'wave', x: h.x, dir: 1, life: 2.5 }); }
      if (h.t > .3) { h.ph = 'out'; h.t = 0; }
    } else if (h.kind === 'fei') {                          // 天穿：從天上槍尖朝下刺下來
      const k = Math.min(1, h.t / .22); h.cx = h.tx; h.cy = 260 + (GROUND - 40 - 260) * k;
      if (segHit(h.cx, h.cy - 60, h.cx, h.cy + 20, 26)) hurtPlayer(1, h.cx);
      if (k >= 1) { h.ph = 'out'; h.t = 0; boom(h.tx, GROUND - 30, 120, VIOLET); shake = 10; }
    } else if (h.kind === 'zhi') {                          // 聖域反轉：腳下的圈噴出光柱
      if (h.t < .35) { if (overlap(p, { x: h.tx - 100, y: h.ty - 420, w: 200, h: 420 })) hurtPlayer(1, h.tx); }
      else { h.ph = 'out'; h.t = 0; }
    }
    return;
  }
  if (h.t > .4) h.dead = true;
}
function launchMirror(h) {
  if (h.kind === 'yuan') { const dx = h.tx - h.x, dy = h.ty - (h.y - 30), L = Math.hypot(dx, dy) || 1; h.ex = clamp(h.tx + dx / L * 260, 20, VW - 20); h.ey = clamp(h.ty + dy / L * 260, 120, GROUND - 20); SFX.dash(); }
  else if (h.kind === 'lan') { h.tx = clamp(pcx(), 40, VW - 40); h.ty = Math.min(GROUND - 20, pcy()); SFX.slash(); }
  else if (h.kind === 'fei') { SFX.dash(); }
  else if (h.kind === 'zhi') { flare(h.tx, h.ty - 60, 180, VIOLET, .25); SFX.slam(); }
}
function segHit(x0, y0, x1, y1, r) { const p = player; return [[pcx(), p.y + 8], [pcx(), pcy()], [pcx(), p.y + p.h - 8]].some(([qx, qy]) => segDist(qx, qy, x0, y0, x1, y1) < r + 10); }
function boom(x, y, r, c) { hazards.push({ type: 'boom', x, y, r, t: .35, c }); flare(x, y, r * 1.4, c, .25); spark(x, y, 18, c, 600, PI); noiseBurst(.3, .2, 900); }

// ---- 時停 ----
function startStop(t, n) {
  const b = boss;
  b.stop = { t, t0: t, placed: 0, n, base: rand(0, TAU), ox: pcx(), oy: pcy(), next: .2 };
  hazards = hazards.filter(h => h.type !== 'zone' && h.type !== 'mirror');   // 時停時把時緩圈、鏡之術收掉（不會又慢又被飛刀射）
  tone(120, 1.2, 'sawtooth', .12, .3); noiseBurst(.5, .2, 300); shake = 10;
  fx({ type: 'ripple', x: cx(), y: cy(), max: .45 });
  setBoss('ts_stop', t);
}
function releaseKnives() {                                  // 時間恢復：飛刀一把一把射向你「射出那一刻」的位置
  let i = 0;
  for (const h of hazards) if (h.type === 'knife' && h.placed) { h.placed = false; h.wait = .55 + i * .32; h.spd = 850; i++; }
  fx({ type: 'ripple', x: cx(), y: cy(), max: .35 });
  tone(200, .4, 'sawtooth', .1, 2.5);
}

// ---- 時之狹間（半血後 14 秒）----
function riftNext() {
  const b = boss;
  if (b.rift.t <= 0) { b.rift = null; b.riftDone = true; b.stage = 2; b.phase = 2; flare(cx(), cy(), 200, WHITE, .3); setBoss('spent', 4.5); return; }
  const [x, y] = pickSpot(true); blinkTo(x, y, 'rift', .14);
}
function riftAct() {                                        // 每瞬移一次就出一招；每第四招是短時停
  const b = boss; b.rift.n++;
  if (b.rift.n % 4 === 0) { startStop(1.4, 2); return; }
  const opts = ['thrust', 'orbs', 'hands'].filter(a => a !== b.rift.last), a = opts[Math.floor(rand(0, opts.length))]; b.rift.last = a;
  if (a === 'thrust') { startThrust(); b.thLeft = 0; }
  else if (a === 'orbs') { b.staffA = 0; fireOrbs(); setBoss('rift_rec', .55); }
  else { castHands(true); setBoss('rift_rec', .9); }
}

// ---------------------------------------------------------------------
// 攻擊物
// ---------------------------------------------------------------------
function segDist(px, py, x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1, t = clamp(((px - x0) * dx + (py - y0) * dy) / L2, 0, 1);
  return Math.hypot(px - (x0 + dx * t), py - (y0 + dy * t));
}
const ORB_R = 34, KNIFE_L = 230;
function knifeEnds(h) { const dx = Math.cos(h.ang) * KNIFE_L / 2, dy = Math.sin(h.ang) * KNIFE_L / 2; return [h.x - dx, h.y - dy, h.x + dx, h.y + dy]; }
function hzBox(h) {
  if (h.type === 'orb') return { x: h.x - ORB_R + 6, y: h.y - ORB_R + 6, w: ORB_R * 2 - 12, h: ORB_R * 2 - 12 };
  if (h.type === 'wave') return { x: h.x - 20, y: GROUND - 60, w: 40, h: 60 };
  if (h.type === 'boom') return h.t > .2 ? { x: h.x - h.r * .8, y: h.y - h.r * .8, w: h.r * 1.6, h: h.r * 1.6 } : null;
  return null;
}
function updateHazards(dt) {
  const p = player, b = boss, stopped = b.stop && b.stop.t > 0;
  for (const h of hazards) {
    if (h.fx) { h.life -= dt; if (h.life <= 0) h.dead = true; continue; }
    if (stopped && h.type !== 'knife') continue;          // 時停：除了飛刀，全部停住
    if (h.type === 'hand') {
      if (h.warn > 0) { h.warn -= dt; continue; }
      h.act -= dt; h.ang += h.w * dt; if (h.act <= 0) { h.dead = true; continue; }
      const x1 = h.cx + Math.cos(h.ang) * h.len, y1 = h.cy + Math.sin(h.ang) * h.len;
      if (segHit(h.cx, h.cy, x1, y1, h.wd / 2)) hurtPlayer(1, h.cx);
    } else if (h.type === 'orb') {
      h.t -= dt;
      if (h.ph === 'out') { h.x += h.vx * dt; h.y += h.vy * dt; if (h.t <= 0) { h.ph = 'hold'; h.t = .4; tick(1.4); } }
      else if (h.ph === 'hold') { if (h.t <= 0) { h.ph = 'back'; h.t = 1.0; } }
      else { h.x -= h.vx * dt; h.y -= h.vy * dt; if (h.t <= 0) h.dead = true; }   // 倒轉：沿原路飛回去
      if (overlap(p, hzBox(h))) hurtPlayer(1, h.x);
    } else if (h.type === 'knife') {
      if (h.placed) continue;
      if (h.wait > 0) { h.wait -= dt; h.ang = Math.atan2(pcy() - h.y, pcx() - h.x); if (h.wait <= 0) { SFX.slash(); tone(900, .15, 'sawtooth', .06, .5); } continue; }   // 射出前一直轉向你
      h.x += Math.cos(h.ang) * h.spd * dt; h.y += Math.sin(h.ang) * h.spd * dt; h.life -= dt;
      if (h.life <= 0 || h.x < -200 || h.x > VW + 200 || h.y > GROUND + 120 || h.y < -200) h.dead = true;
      const [x0, y0, x1, y1] = knifeEnds(h); if (segHit(x0, y0, x1, y1, 20)) hurtPlayer(1, h.x);
    } else if (h.type === 'zone') {
      h.t -= dt; if (h.t <= 0) h.dead = true;
    } else if (h.type === 'mirror') { updateMirror(h, dt); }
    else if (h.type === 'wave') { h.x += h.dir * 520 * dt; h.life -= dt; if (h.life <= 0 || h.x < -40 || h.x > VW + 40) h.dead = true; if (overlap(p, hzBox(h))) hurtPlayer(1, h.x); }
    else if (h.type === 'boom') { h.t -= dt; if (h.t <= 0) h.dead = true; const bx = hzBox(h); if (bx && overlap(p, bx)) hurtPlayer(1, h.x); }
  }
  hazards = hazards.filter(h => !h.dead);
}
function slashHazards() {}                                 // 魔女的攻擊都很大，砍不掉（要躲）
function onDamage(b) {
  // 時之回溯：3 秒內被打超過 30 點 → 回復這 3 秒傷害的一半
  const d = b.prevHp - b.hp; b.prevHp = b.hp;
  if (d > 0) b.dmgLog.push({ t: timer, d });
  const sum = b.dmgLog.reduce((a, q) => a + q.d, 0);
  if (sum > HEAL.over && b.hp > 0) {
    const back = Math.round(sum / 2);
    b.hp = Math.min(b.maxHp, b.hp + back); b.prevHp = b.hp; b.dmgLog = [];
    texts.push({ x: cx(), y: b.y - 20, t: 1.4, m: 1.4, s: '+' + back, big: true, col: '160,230,255' });
    fx({ type: 'rewindfx', x: cx(), y: cy(), max: .8 }); fx({ type: 'ripple', x: cx(), y: cy(), max: .4 });
    tone(1200, .5, 'sine', .07, .5); tone(600, .6, 'sine', .06, .5); shake = Math.max(shake, 6);
  }
  if (b.stage === 1 && !b.riftDone && !b.rift && b.hp <= HP / 2 && b.hp > 0) {   // 半血：時之狹間
    b.rift = { t: RIFT_TIME, n: 0, last: '' }; b.bells = 0; b.bell = 0; b.stop = null; b.dmgLog = [];
    hazards = hazards.filter(h => h.fx);
    setBoss('rift_in', 1.6); SFX.roar();
  }
}
const freezePlayer = () => !!(boss && boss.stop && boss.stop.t > 0);

// ---------------------------------------------------------------------
// 畫：魔女
// ---------------------------------------------------------------------
function drawClock(x, y, r, a, alpha, glow, ticks = 12) {   // 時鐘：外圈、刻度、兩根指針
  g.save(); g.globalAlpha = alpha;
  if (glow > 0) { const gr = g.createRadialGradient(x, y, r * .3, x, y, r * 1.6); gr.addColorStop(0, `rgba(${GOLD},${.25 * glow})`); gr.addColorStop(1, `rgba(${GOLD},0)`); g.fillStyle = gr; g.fillRect(x - r * 1.6, y - r * 1.6, r * 3.2, r * 3.2); }
  g.strokeStyle = `rgba(${GOLD},.9)`; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
  g.lineWidth = 1.2; g.beginPath(); g.arc(x, y, r * .82, 0, TAU); g.stroke();
  for (let i = 0; i < ticks; i++) { const q = i / ticks * TAU, L = i % 3 ? .08 : .16; g.lineWidth = i % 3 ? 1.5 : 3; g.beginPath(); g.moveTo(x + Math.cos(q) * r * (1 - L), y + Math.sin(q) * r * (1 - L)); g.lineTo(x + Math.cos(q) * r * .98, y + Math.sin(q) * r * .98); g.stroke(); }
  g.lineCap = 'round'; g.strokeStyle = `rgba(${WHITE},.9)`; g.lineWidth = 3;
  g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r * .75, y + Math.sin(a) * r * .75); g.stroke();
  g.lineWidth = 4.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a / 12) * r * .48, y + Math.sin(a / 12) * r * .48); g.stroke();
  g.restore();
}
function drawWitch(x, y, face, W, white, alpha) {
  g.save(); g.translate(x, y); g.globalAlpha = alpha;
  const sway = Math.sin(W.ph * 2.3), f = face;
  drawClock(0, -34, 58 + W.glow * 10, W.clockA * 2, .85 * alpha, W.glow);   // 背後的時鐘光環
  g.scale(f, 1);
  g.fillStyle = white ? '#fff' : '#dfe6f5';                 // 長長的銀髮（往後飄）
  g.beginPath(); g.moveTo(-4, -60); g.quadraticCurveTo(-26, -30 + sway * 4, -22, 10 + sway * 6); g.quadraticCurveTo(-12, -10, 2, -44); g.closePath(); g.fill();
  const hem = 58;                                           // 長袍：上窄下寬、下擺是波浪形，邊緣金色
  const gr = g.createLinearGradient(0, -36, 0, hem); gr.addColorStop(0, white ? '#fff' : '#2a2463'); gr.addColorStop(1, white ? '#fff' : '#141033');
  g.fillStyle = gr; g.beginPath(); g.moveTo(-10, -36); g.lineTo(10, -36);
  g.quadraticCurveTo(22, 10, 30, hem);
  for (let i = 0; i <= 6; i++) { const hx = 30 - i * 10, hy = hem + (i % 2 ? 8 : 0) + Math.sin(W.ph * 3 + i) * 3; g.lineTo(hx, hy); }
  g.quadraticCurveTo(-24, 10, -10, -36); g.closePath(); g.fill();
  if (!white) {
    g.strokeStyle = `rgba(${GOLD},.85)`; g.lineWidth = 2; g.beginPath();
    for (let i = 0; i <= 6; i++) { const hx = 30 - i * 10, hy = hem + (i % 2 ? 8 : 0) + Math.sin(W.ph * 3 + i) * 3; i ? g.lineTo(hx, hy) : g.moveTo(hx, hy); } g.stroke();
    g.beginPath(); g.moveTo(0, -34); g.lineTo(2, hem - 4); g.stroke();
    for (const yy of [-10, 14, 38]) { g.beginPath(); g.arc(1.5, yy, 2.5, 0, TAU); g.stroke(); }
  }
  g.fillStyle = white ? '#fff' : '#f4e7dd'; g.beginPath(); g.arc(4, -48, 10, 0, TAU); g.fill();   // 臉、金色的眼睛
  if (!white) { g.fillStyle = `rgb(${GOLD})`; g.beginPath(); g.ellipse(9, -49, 2, 1.4, 0, 0, TAU); g.fill(); }
  g.fillStyle = white ? '#fff' : '#1b1640';                 // 寬帽簷的魔女帽，帽子上有金色的鐘
  g.beginPath(); g.ellipse(2, -57, 24, 5, -.12, 0, TAU); g.fill();
  g.beginPath(); g.moveTo(-12, -58); g.quadraticCurveTo(-2, -76, -14 + sway * 2, -96); g.quadraticCurveTo(4, -80, 14, -60); g.closePath(); g.fill();
  if (!white) { g.strokeStyle = `rgb(${GOLD})`; g.lineWidth = 2.4; g.beginPath(); g.moveTo(-11, -61); g.lineTo(13, -63); g.stroke(); drawClock(1, -67, 4.5, W.clockA * 6, 1, 0, 4); }
  const a = W.staffA, hx = 8, hy = -22, tx = hx + Math.cos(a) * 62, ty = hy + Math.sin(a) * 62, bx = hx - Math.cos(a) * 22, by = hy - Math.sin(a) * 22;   // 手和杖（杖是一根巨大的時鐘指針）
  g.strokeStyle = white ? '#fff' : '#2a2463'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, -32); g.lineTo(hx, hy); g.stroke();
  g.strokeStyle = white ? '#fff' : '#c9a04a'; g.lineWidth = 3; g.beginPath(); g.moveTo(bx, by); g.lineTo(tx, ty); g.stroke();
  g.fillStyle = white ? '#fff' : `rgb(${GOLD})`;
  const nx = -Math.sin(a), ny = Math.cos(a);
  g.beginPath(); g.moveTo(tx + Math.cos(a) * 14, ty + Math.sin(a) * 14); g.lineTo(tx + nx * 6, ty + ny * 6); g.lineTo(tx - nx * 6, ty - ny * 6); g.closePath(); g.fill();
  g.beginPath(); g.arc(bx, by, 4, 0, TAU); g.fill();
  if (W.glow > .2 && !white) { const gl = g.createRadialGradient(tx, ty, 0, tx, ty, 26 * W.glow); gl.addColorStop(0, `rgba(${WHITE},.9)`); gl.addColorStop(1, `rgba(${AZURE},0)`); g.fillStyle = gl; g.beginPath(); g.arc(tx, ty, 26 * W.glow, 0, TAU); g.fill(); }
  g.fillStyle = white ? '#fff' : '#f4e7dd'; g.beginPath(); g.arc(hx, hy, 3, 0, TAU); g.fill();
  g.restore();
}
function draw() {
  const b = boss;
  if (b.rift) { const gr = g.createRadialGradient(cx(), cy(), 10, cx(), cy(), 110); gr.addColorStop(0, `rgba(255,240,200,${.25 + .12 * Math.sin(b.ph * 12)})`); gr.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = gr; g.fillRect(cx() - 110, cy() - 110, 220, 220); }   // 時之狹間（無敵）：白金色的光
  if (b.stage >= 2 && b.st !== 'dead' && Math.random() < .25) drawWitch(cx() + rand(-8, 8), cy() + rand(-4, 4), b.face, b, false, b.alpha * .3);   // 時間崩壞：身影錯位閃爍
  drawWitch(cx(), cy(), b.face, b, b.flash > 0, b.alpha);
  if (b.slowT > 0 && player) {                              // 時緩中：主角頭上一個藍色的時鐘（指針轉得很慢）
    const x = pcx(), y = player.y - 26;
    g.save(); g.globalAlpha = b.slowT; g.fillStyle = 'rgba(20,40,80,.6)'; g.beginPath(); g.arc(x, y, 15, 0, TAU); g.fill(); g.restore();
    drawClock(x, y, 13, timer * .5, b.slowT, 0, 4);
    g.save(); g.globalAlpha = .18 * b.slowT; g.fillStyle = `rgb(${AZURE})`; g.fillRect(player.x - 6, player.y - 4, player.w + 12, player.h + 6); g.restore();
  }
}

// ---------------------------------------------------------------------
// 畫：攻擊物
// ---------------------------------------------------------------------
function drawKnife(x, y, a, alpha, big) {                   // 巨大的飛刀（長 230）
  const s = big ? 1 : .5;
  g.save(); g.translate(x, y); g.rotate(a); g.globalAlpha = alpha; g.scale(s, s);
  g.fillStyle = `rgba(${GOLD},.28)`; g.beginPath(); g.moveTo(-200, 0); g.lineTo(-40, -26); g.lineTo(-40, 26); g.closePath(); g.fill();
  g.fillStyle = '#ffe9b0'; g.beginPath(); g.moveTo(115, 0); g.lineTo(10, -24); g.lineTo(-60, -10); g.lineTo(-60, 10); g.lineTo(10, 24); g.closePath(); g.fill();
  g.strokeStyle = '#fff7da'; g.lineWidth = 3; g.beginPath(); g.moveTo(110, 0); g.lineTo(-55, 0); g.stroke();
  g.fillStyle = '#b8862e'; g.fillRect(-110, -8, 50, 16); g.fillRect(-66, -30, 12, 60); g.beginPath(); g.arc(-114, 0, 12, 0, TAU); g.fill();
  g.restore();
}
function drawMirror(h) {                                    // 黑色的你：深紫色剪影＋外光；前搖動作依照角色
  const k = h.ph === 'out' ? 1 - h.t / .4 : Math.min(1, h.t / .2);
  let x = h.x, y = h.y;
  if (h.kind === 'fei' && h.ph === 'wind') { const q = clamp(h.t / h.wind, 0, 1); y = h.y - Math.sin(q * PI / 2) * 380; if (h.jumped) x = h.x + (h.tx - h.x) * q; }
  if (h.kind === 'fei' && h.ph !== 'wind') { x = h.tx; y = h.cy ?? GROUND; }
  if (h.kind === 'yuan' && h.ph !== 'wind') { x = h.cx ?? h.ex; y = (h.cy ?? h.ey) + 30; }
  if (h.kind === 'iron' && h.ph === 'wind') y = h.y - Math.sin(clamp(h.t / h.wind, 0, 1) * PI) * 60;   // 舉劍跳起
  const gl = g.createRadialGradient(x, y - 30, 4, x, y - 30, 90); gl.addColorStop(0, `rgba(${VIOLET},${.55 * k})`); gl.addColorStop(1, `rgba(${VIOLET},0)`); g.fillStyle = gl; g.fillRect(x - 90, y - 120, 180, 180);
  g.save(); g.translate(x - (h.jx + player.w / 2), y - (h.jy + player.h));
  g.translate(h.jx + player.w / 2, h.jy + player.h); g.scale(1.25, 1.25); g.translate(-(h.jx + player.w / 2), -(h.jy + player.h));   // 比你大一點，看得清楚
  silhouette(h.J, '200,170,255', .95 * k); g.restore();
  g.strokeStyle = `rgba(${VIOLET},${.8 * k})`; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y - 28, 26, 36, 0, 0, TAU); g.stroke();
  const q = clamp(h.t / (h.wind || 1), 0, 1);
  if (h.ph === 'wind') {                                    // 每個角色的前搖
    if (h.kind === 'yuan') { g.strokeStyle = `rgba(${VIOLET},${.4 + .5 * q})`; g.lineWidth = 3; g.beginPath(); g.arc(h.tx, h.ty, 26 + 10 * Math.sin(timer * 20), 0, TAU); g.stroke(); g.beginPath(); g.moveTo(h.tx - 14, h.ty); g.lineTo(h.tx + 14, h.ty); g.moveTo(h.tx, h.ty - 14); g.lineTo(h.tx, h.ty + 14); g.stroke(); }   // 印記
    else if (h.kind === 'lan') { g.strokeStyle = `rgba(${VIOLET},.9)`; g.lineWidth = 3; g.beginPath(); g.arc(x + h.face * 20, y - 34, 26, -1.2, 1.2); g.stroke(); g.beginPath(); g.moveTo(x + h.face * (20 - 20 * q), y - 34); g.lineTo(x + h.face * 50, y - 34); g.stroke(); }   // 拉弓
    else if (h.kind === 'iron') { g.save(); g.translate(x, y - 50); g.rotate(-h.face * (.4 + 1.2 * q)); g.fillStyle = `rgba(${VIOLET},.85)`; g.fillRect(-6, -110, 12, 110); g.restore(); }   // 舉起巨劍
    else if (h.kind === 'zhi') { g.strokeStyle = `rgba(${VIOLET},${.4 + .5 * q})`; g.lineWidth = 3; g.beginPath(); g.ellipse(h.tx, h.ty, 100, 22, 0, 0, TAU); g.stroke(); g.beginPath(); g.ellipse(h.tx, h.ty, 60 * q, 12 * q, 0, 0, TAU); g.stroke(); }   // 腳下的圈
  } else if (h.ph === 'go') {
    if (h.kind === 'yuan') { g.strokeStyle = `rgba(${VIOLET},.9)`; g.lineWidth = 16; g.lineCap = 'round'; g.beginPath(); g.moveTo(h.x, h.y - 30); g.lineTo(h.cx, h.cy); g.stroke(); }
    else if (h.kind === 'lan' && h.ax) { g.fillStyle = `rgba(${VIOLET},1)`; g.beginPath(); g.arc(h.ax, h.ay, 12, 0, TAU); g.fill(); }
    else if (h.kind === 'zhi') { const gr = g.createLinearGradient(h.tx - 100, 0, h.tx + 100, 0); gr.addColorStop(0, `rgba(${VIOLET},0)`); gr.addColorStop(.5, 'rgba(230,210,255,.95)'); gr.addColorStop(1, `rgba(${VIOLET},0)`); g.fillStyle = gr; g.fillRect(h.tx - 100, h.ty - 420, 200, 420); }
  }
}
function drawHazards(onlyKnives) {
  for (const h of hazards) {
    if (onlyKnives && h.type !== 'knife') continue;
    const k = h.max ? clamp(h.life / h.max, 0, 1) : 1;
    if (h.type === 'hand') {                               // 巨大的時鐘指針：先半透明浮現，再實體化旋轉
      const x1 = h.cx + Math.cos(h.ang) * h.len, y1 = h.cy + Math.sin(h.ang) * h.len, warn = h.warn > 0;
      g.save(); g.lineCap = 'round'; g.globalAlpha = warn ? .2 + .2 * Math.sin(timer * 20) : 1;
      if (!warn) { g.strokeStyle = `rgba(${GOLD},.35)`; g.lineWidth = h.wd + 16; g.beginPath(); g.moveTo(h.cx, h.cy); g.lineTo(x1, y1); g.stroke(); }
      g.strokeStyle = '#ffe2a0'; g.lineWidth = h.wd; g.beginPath(); g.moveTo(h.cx, h.cy); g.lineTo(x1, y1); g.stroke();
      const nx = -Math.sin(h.ang), ny = Math.cos(h.ang), L = h.wd * 1.6;
      g.fillStyle = '#ffe2a0'; g.beginPath(); g.moveTo(x1 + Math.cos(h.ang) * L * 1.4, y1 + Math.sin(h.ang) * L * 1.4); g.lineTo(x1 + nx * L, y1 + ny * L); g.lineTo(x1 - nx * L, y1 - ny * L); g.closePath(); g.fill();
      g.restore();
    } else if (h.type === 'orb') {                          // 時光球：大大的藍白色時鐘；停住時會閃，倒飛時變紫色
      const fl = h.ph === 'hold' ? (Math.floor(timer * 16) % 2 ? 1 : .4) : 1, back = h.ph === 'back';
      const gr = g.createRadialGradient(h.x, h.y, 0, h.x, h.y, ORB_R * 1.4); gr.addColorStop(0, `rgba(255,255,255,${.95 * fl})`); gr.addColorStop(.5, `rgba(${back ? VIOLET : AZURE},${.8 * fl})`); gr.addColorStop(1, `rgba(${AZURE},0)`);
      g.fillStyle = gr; g.beginPath(); g.arc(h.x, h.y, ORB_R * 1.4, 0, TAU); g.fill();
      drawClock(h.x, h.y, ORB_R * .7, timer * (back ? -8 : 8), .8 * fl, 0, 12);
    } else if (h.type === 'knife') {
      drawKnife(h.x, h.y, h.ang, h.placed ? .6 + .4 * Math.sin(timer * 20) : 1, true);
    } else if (h.type === 'zone') {                         // 時緩：地上一個大大的藍色半圓，裡面的時鐘轉得很慢
      const a = Math.min(1, h.t / .4, (4 - h.t) / .3);
      g.save(); g.globalAlpha = a;
      const gr = g.createRadialGradient(h.x, GROUND, 0, h.x, GROUND, h.r); gr.addColorStop(0, `rgba(${AZURE},.1)`); gr.addColorStop(.85, `rgba(${AZURE},.25)`); gr.addColorStop(1, `rgba(${AZURE},.55)`);
      g.fillStyle = gr; g.beginPath(); g.arc(h.x, GROUND, h.r, PI, TAU); g.closePath(); g.fill();
      g.strokeStyle = `rgba(${AZURE},.8)`; g.lineWidth = 3; g.beginPath(); g.arc(h.x, GROUND, h.r, PI, TAU); g.stroke();
      drawClock(h.x, GROUND - h.r * .5, h.r * .36, timer * .25, .65, 0);
      g.restore();
    } else if (h.type === 'mirror') drawMirror(h);
    else if (h.type === 'wave') {
      g.fillStyle = `rgba(${VIOLET},.85)`; g.beginPath(); g.moveTo(h.x - 26, GROUND); g.quadraticCurveTo(h.x - 8, GROUND - 74, h.x + 6, GROUND - 60); g.quadraticCurveTo(h.x + 18, GROUND - 30, h.x + 26, GROUND); g.fill();
    } else if (h.type === 'boom') {
      const q = 1 - h.t / .35, r = h.r * (.5 + .5 * q);
      g.fillStyle = `rgba(200,170,255,${.6 * (1 - q)})`; g.beginPath(); g.arc(h.x, h.y, r, 0, TAU); g.fill();
      g.strokeStyle = `rgba(${VIOLET},${1 - q})`; g.lineWidth = 6; g.beginPath(); g.arc(h.x, h.y, r, 0, TAU); g.stroke();
    } else if (h.type === 'future') {                       // 未來的牠：金色半透明的身影
      g.save(); g.globalAlpha = .55 * k; const W = Object.assign({}, boss, { staffA: 0, glow: 1 });
      drawWitch(h.x, h.y, h.face, W, false, .7); g.restore();
      g.fillStyle = `rgba(${GOLD},${.2 * k})`; g.fillRect(h.x - 40, h.y - 70, 80, 140);
    } else if (h.type === 'blinkfx') {                      // 瞬移：一圈收縮的金色刻度
      g.strokeStyle = `rgba(${GOLD},${k})`; g.lineWidth = 2;
      for (let i = 0; i < 12; i++) { const q = i / 12 * TAU, r = 30 + 40 * k; g.beginPath(); g.moveTo(h.x + Math.cos(q) * r, h.y + Math.sin(q) * r); g.lineTo(h.x + Math.cos(q) * (r + 8), h.y + Math.sin(q) * (r + 8)); g.stroke(); }
    } else if (h.type === 'rewindfx') {                     // 時之回溯：一個倒轉的大時鐘
      drawClock(h.x, h.y - 20, 60 + 40 * (1 - k), -timer * 20, k, k);
    }
  }
}

// ---------------------------------------------------------------------
// 場景：時鐘塔（背景的大時鐘、齒輪、浮在空中的金色粉塵）
// ---------------------------------------------------------------------
const CLK = { x: VW / 2, y: 330, r: 270 };
function paintBG(b) {
  let gr = b.createLinearGradient(0, 0, 0, VH); gr.addColorStop(0, '#0a0718'); gr.addColorStop(.6, '#160f33'); gr.addColorStop(1, '#221848');
  b.fillStyle = gr; b.fillRect(0, 0, VW, VH);
  const gear = (x, y, r, teeth, c) => { b.fillStyle = c; b.beginPath(); for (let i = 0; i < teeth * 2; i++) { const a = i / (teeth * 2) * TAU, rr = i % 2 ? r : r * .86; b.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } b.closePath(); b.fill(); b.fillStyle = '#0d0a20'; b.beginPath(); b.arc(x, y, r * .35, 0, TAU); b.fill(); };
  gear(90, 120, 130, 16, '#1d1640'); gear(VW - 60, 220, 170, 20, '#1b1438'); gear(170, 620, 110, 14, '#1a1336'); gear(VW - 220, 640, 90, 12, '#1d1640');
  gr = b.createRadialGradient(CLK.x, CLK.y, 40, CLK.x, CLK.y, CLK.r); gr.addColorStop(0, 'rgba(60,46,120,.55)'); gr.addColorStop(1, 'rgba(30,22,70,.5)');
  b.fillStyle = gr; b.beginPath(); b.arc(CLK.x, CLK.y, CLK.r, 0, TAU); b.fill();
  b.strokeStyle = 'rgba(255,210,120,.35)'; b.lineWidth = 6; b.beginPath(); b.arc(CLK.x, CLK.y, CLK.r, 0, TAU); b.stroke();
  b.lineWidth = 2; b.beginPath(); b.arc(CLK.x, CLK.y, CLK.r * .86, 0, TAU); b.stroke();
  const ROM = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  b.fillStyle = 'rgba(255,210,120,.4)'; b.font = '700 30px "Noto Serif TC", serif'; b.textAlign = 'center'; b.textBaseline = 'middle';
  ROM.forEach((t, i) => { const a = i / 12 * TAU - PI / 2; b.fillText(t, CLK.x + Math.cos(a) * CLK.r * .73, CLK.y + Math.sin(a) * CLK.r * .73); });
  gr = b.createLinearGradient(0, GROUND, 0, VH); gr.addColorStop(0, '#2c2350'); gr.addColorStop(1, '#130e28');
  b.fillStyle = gr; b.fillRect(0, GROUND, VW, VH - GROUND);
  b.fillStyle = 'rgba(255,210,120,.45)'; b.fillRect(0, GROUND, VW, 2);
  b.strokeStyle = 'rgba(0,0,0,.25)'; b.lineWidth = 1; for (let x = 0; x < VW; x += 80) { b.beginPath(); b.moveTo(x, GROUND); b.lineTo(x - 20, VH); b.stroke(); }
}
const dustP = Array.from({ length: 50 }, () => ({ x: rand(0, VW), y: rand(0, GROUND), s: rand(.5, 1.5), ph: rand(0, TAU) }));
let backT = performance.now();
function drawBack() {
  const b = boss, now = performance.now(), dt = Math.min(.05, (now - backT) / 1000); backT = now;
  const frozen = b && b.stop && b.stop.t > 0, crack = b ? b.crack : 0, rev = b && (b.rift || b.stage >= 2);
  const t = (b ? b.clockA : now / 1000) * (rev ? -1 : 1) * (crack > 0 ? 3 : 1);   // 大時鐘的指針（狹間：倒著轉；崩壞：亂轉）
  g.save(); g.lineCap = 'round';
  g.strokeStyle = 'rgba(255,225,160,.35)'; g.lineWidth = 10; g.beginPath(); g.moveTo(CLK.x, CLK.y); g.lineTo(CLK.x + Math.cos(t * .5 - PI / 2) * 200, CLK.y + Math.sin(t * .5 - PI / 2) * 200); g.stroke();
  g.lineWidth = 16; g.beginPath(); g.moveTo(CLK.x, CLK.y); g.lineTo(CLK.x + Math.cos(t * .04 - PI / 2) * 130, CLK.y + Math.sin(t * .04 - PI / 2) * 130); g.stroke();
  g.fillStyle = 'rgba(255,225,160,.5)'; g.beginPath(); g.arc(CLK.x, CLK.y, 14, 0, TAU); g.fill();
  if (crack > 0) {                                         // 時間崩壞：鐘面裂開
    g.strokeStyle = `rgba(255,240,200,${.6 * crack})`; g.lineWidth = 2.5; g.beginPath();
    for (let i = 0; i < 9; i++) { const a = i * 2.39; let x = CLK.x, y = CLK.y; g.moveTo(x, y); for (let j = 1; j <= 4; j++) { const r = CLK.r * crack * j / 4; x = CLK.x + Math.cos(a + Math.sin(j * 3 + i) * .25) * r; y = CLK.y + Math.sin(a + Math.sin(j * 3 + i) * .25) * r; g.lineTo(x, y); } }
    g.stroke();
  }
  g.restore();
  for (const d of dustP) {                                 // 浮在空中的金色粉塵（時停時也停住）
    if (!frozen) { d.y -= 14 * d.s * dt; d.x += Math.sin(now / 1500 + d.ph) * 6 * dt; if (d.y < -10) { d.y = GROUND; d.x = rand(0, VW); } }
    g.fillStyle = `rgba(${GOLD},${.25 + .25 * Math.sin(now / 400 + d.ph)})`; g.beginPath(); g.arc(d.x, d.y, 1.2 * d.s, 0, TAU); g.fill();
  }
}
function drawPlat(pl) {                                    // 黃銅平台：邊緣有齒輪的齒
  const gr = g.createLinearGradient(0, pl.y, 0, pl.y + 16); gr.addColorStop(0, '#c9a04a'); gr.addColorStop(1, '#6b4f1d');
  g.fillStyle = gr; g.fillRect(pl.x, pl.y, pl.w, 14);
  g.fillStyle = '#ffe2a0'; g.fillRect(pl.x, pl.y, pl.w, 2);
  g.fillStyle = '#5a4218'; for (let x = pl.x + 6; x < pl.x + pl.w - 6; x += 16) g.fillRect(x, pl.y + 14, 8, 5);
}
function drawFront() {                                     // 最上層：時停的灰階（只有魔女和飛刀是彩色的）
  const b = boss; if (!b) return;
  const W0 = -offX - 40, W1 = VW + offX + 40, H0 = -offY - 40, H1 = VH + 300;
  let gray = 0;
  if (b.st === 'ts_wind') gray = .55 * clamp(1 - b.t / b.tMax, 0, 1);
  if (b.stop && b.stop.t > 0) gray = 1;
  if (gray > 0) {
    g.save(); g.globalCompositeOperation = 'saturation'; g.globalAlpha = gray; g.fillStyle = '#808080'; g.fillRect(W0, H0, W1 - W0, H1 - H0); g.restore();
    g.fillStyle = `rgba(30,20,60,${.25 * gray})`; g.fillRect(W0, H0, W1 - W0, H1 - H0);
    if (gray >= 1) { drawHazards(true); draw(); }
  }
  for (const h of hazards) if (h.type === 'ripple') {     // 時停／時間恢復／回溯的瞬間：一圈顏色反轉的波
    const k = 1 - h.life / h.max, r = 60 + k * 1400;
    g.save(); g.globalCompositeOperation = 'difference'; g.fillStyle = `rgba(255,255,255,${.9 * (1 - k)})`; g.beginPath(); g.arc(h.x, h.y, r, 0, TAU); g.arc(h.x, h.y, Math.max(0, r - 90), 0, TAU, true); g.fill(); g.restore();
  }
}

BOSSES['time-witch'] = {
  name: '時之魔女・刻', name2: '時之魔女・刻・崩壞',
  create, update, updateHazards, draw, drawHazards: () => drawHazards(false), hzBox, onDamage, slashHazards, freezePlayer, immune, playerTime,
  status: b => b.rift ? `無敵・時之狹間 ${Math.max(0, b.rift.t).toFixed(1)}s` : b.st === 'spent' ? '力竭！' : b.dmgLog.length && b.dmgLog.reduce((a, q) => a + q.d, 0) > 20 ? '時鐘在倒轉……' : '',
  paintBG, drawBack, drawFront, drawPlat, noSnow: true, band: ['#2c2350', '#130e28'],
  debug: { startMove, go: a => { if (a === 'stop') { boss.stopT = 0; nextMove(); } else startMove(a); } },   // 測試工具用：直接指定出哪一招
  hint: b => b.stage >= 2 ? '提示：時停時牠會邊瞬移邊變出巨大飛刀，時間恢復後一把一把射過來，跑起來別停；被藍色時鐘圈罩到會變慢，先走出圈' : '提示：3 秒內打太多傷害她會倒轉時間回血；藍色時鐘圈裡你的動作會變慢；黑色的你會用你的技能打你，看它的前搖'
};
})();
