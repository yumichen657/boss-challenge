// =====================================================================
// Boss：日月雙子（第 9 關，非常難）
// 姊姊「曦」（太陽，地面近戰）和妹妹「夜」（月亮，浮在半空施法）同時跟你打。前搖全部用動作表現：
//   曦・烈日斬：身體壓低、劍往後拉、劍身越來越亮 → 往前猛衝斬過去（第二階段：衝過的地方留下火）
//   曦・昇陽：把劍插進地裡 → 一道火沿著地面爬向你 → 停下來的地方噴出火柱
//   曦・日輪：把光輪舉過頭頂、越轉越快 → 丟出去：去程貼地（要跳）、回程在胸口高度（站在地上別跳）
//   夜・弦月：月杖舉高、杖頭聚光 → 扇形射出三道月牙（第二階段五道）
//   夜・月滴：抬頭、雙手合起來 → 天上一滴一滴月光落下來，落地變成光柱（一直跟著你的位置）
//   夜・星引：月杖轉圈 → 放出會慢慢追你的星球，閃得越來越快就要爆了（打得掉）
//   日月蝕（兩人合擊）：兩人退到兩邊、天空出現日蝕、畫面變暗 → 7 秒內曦從左邊一直送出火浪（跳）、夜一直落月滴（走）
//     → 結束後兩個人都會喘一下（破綻）
// 打倒其中一隻：牠只是倒下，7 秒後會被另一隻救起來（第一次剩一半血，之後 35%、20%）；另一隻會很生氣、出招變快
//   → 要在倒下的那隻復活之前把另一隻也打倒才算贏（兩隻要一起磨低血量）
// 兩隻的血加起來剩 55%：第二階段，日蝕更頻繁、火浪會一低一高、兩人會同時出招
// 所有狀態都存在 boss（曦）和 boss.moon（夜）和 hazards 裡（錄影工具才能存檔／讀檔）
// =====================================================================
(() => {
const SUN_HP = 110, MOON_HP = 90, REV = 7, HOVER = 470;
const GOLD = '255,200,90', FIRE = '255,130,50', HOT = '255,240,190', SILVER = '200,215,255', BLUE = '120,150,255', NIGHT = '40,50,110';
const ATTACK_ST = st => st.startsWith('tele_') || ['dash', 'disk_wait', 'rise_go', 'dropping', 'ec_move', 'ec_cast'].includes(st);
const stage = () => boss.stage || 1;
const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2;
const qcx = q => q.x + q.w / 2, qcy = q => q.y + q.h / 2;
const other = q => q === boss ? boss.moon : boss;
const up = q => !q.fallen && !q.dead;
const K = q => (stage() === 2 ? .85 : 1) * (up(other(q)) ? 1 : .72);   // 第二階段、另一隻倒下時：出招變快
function setQ(q, st, t) { t = teleTime(st, t, q); q.st = st; q.t = t; q.tMax = t; q.sub = 0; }   // 前搖拉長（js/telegraph.js）
function faceQ(q) { q.face = pcx() > qcx(q) ? 1 : -1; }

function create() {
  const moon = { kind: 'moon', x: 1100, y: HOVER - 45, w: 50, h: 90, face: -1, hp: MOON_HP, maxHp: MOON_HP, hs: MOON_HP, st: 'intro', t: 1.6, tMax: 1.6, flash: 0, alpha: 1,
    fallen: false, dead: false, revT: 0, staff: 0, glow: 0, look: 0, ph: 0, atkAge: 9, last: '', bx: 0, by: 0 };
  return { kind: 'sun', x: 980, y: GROUND - 100, w: 50, h: 100, face: -1, hp: SUN_HP, maxHp: SUN_HP, phase: 1, stage: 1,
    st: 'intro', t: 1.6, tMax: 1.6, flash: 0, fallen: false, dead: false, revT: 0, sw: 0, crouch: 0, glow: 0, ph: 0, atkAge: 9, last: '',
    vx: 0, ecT: 12, ecK: 0, waveT: 0, dropT: 0, waveN: 0, moon };
}

// ---------------------------------------------------------------------
// 更新
// ---------------------------------------------------------------------
function update(dt) {
  const b = boss, m = b.moon;
  b.flash -= dt; m.flash -= dt; b.t -= dt; m.t -= dt; b.ph += dt; m.ph += dt; b.atkAge += dt; m.atkAge += dt;
  m.hs += (m.hp - m.hs) * Math.min(1, dt * 6);
  if (state === 'win') { if (b.st !== 'dead') setQ(b, 'dead', 3); m.dead = true; }
  // 第二階段：兩隻的血加起來剩 55%
  if (b.stage === 1 && (Math.max(0, b.hp) + Math.max(0, m.hp)) / (SUN_HP + MOON_HP) <= .55 && up(b) && up(m) && !b.st.startsWith('ec') && !m.st.startsWith('ec')) {
    b.stage = 2; b.phase = 2; hazards = hazards.filter(h => h.type === 'ember'); setQ(b, 'roar', 1.4); setQ(m, 'roar', 1.4); b.ecT = Math.max(b.ecT, 4); SFX.roar();
  }
  // 日月蝕：兩隻都站著、都沒在出招時才開始
  if (up(b) && up(m) && !b.st.startsWith('ec_') && !m.st.startsWith('ec_')) b.ecT -= dt;   // 日蝕中、剛結束的喘息不算
  if (b.ecT <= 0 && up(b) && up(m) && ['idle', 'walk', 'recover'].includes(b.st) && ['idle', 'drift', 'recover'].includes(m.st)) {
    b.ecT = stage() === 2 ? 13 : 17; setQ(b, 'ec_move', .8); setQ(m, 'ec_move', .8); b.atkAge = m.atkAge = 0;
    tone(110, 1.5, 'sawtooth', .1, .5); tone(220, 1.5, 'sine', .06, .5); hazards = hazards.filter(h => h.type === 'ember');
  }
  const ec = b.st.startsWith('ec_') && b.st !== 'ec_tired' ? 1 : 0;
  b.ecK += (ec - b.ecK) * Math.min(1, dt * 2.5);
  for (const q of [b, m]) {                                   // 倒下的那隻：倒數復活（每被救一次，救起來的血就少一點：50% → 35% → 20%）
    if (!q.fallen || q.dead || state !== 'play') continue;
    q.revT -= dt;
    if (q.revT <= 0) { q.fallen = false; q.revN = (q.revN || 0) + 1; q.hp = Math.round(q.maxHp * Math.max(.2, .65 - q.revN * .15)); setQ(q, 'revive', 1.0); for (let i = 0; i < 3; i++) ring(qcx(q), qcy(q), q === b ? GOLD : SILVER, i * .15); chimeUp(); }
  }
  updateSun(b, dt); updateMoon(m, dt);
}
function chimeUp() { tone(660, .5, 'sine', .07, 1.5); tone(990, .5, 'sine', .05, 1.5); }
function canAct(q) {                                         // 另一隻出招一陣子之後（第一階段 0.7 秒、第二階段 0.3 秒）就可以接著一起出
  const o = other(q); if (!up(o)) return true;
  if (!ATTACK_ST(o.st)) return true;
  return o.atkAge > (stage() === 2 ? .25 : .5);
}
function startAtk(q, a) { q.last = a; q.move = a; q.atkAge = 0; faceQ(q); setQ(q, 'tele_' + a, WIND[a] * K(q)); }
const WIND = { dash: .6, rise: .55, disk: .6, cres: .6, drop: .55, star: .7 };

// ---- 曦（太陽）----
function updateSun(b, dt) {
  const p = player, k = b.tMax ? clamp(1 - b.t / b.tMax, 0, 1) : 1;
  let sw = 0, crouch = 0, glow = 0;
  if (b.st !== 'fallen' && b.st !== 'dead' && b.y + b.h < GROUND) { b.vy = (b.vy || 0) + 2400 * dt; b.y = Math.min(GROUND - b.h, b.y + b.vy * dt); } else b.vy = 0;
  switch (b.st) {
    case 'intro': glow = k; if (b.t <= 0) setQ(b, 'idle', .4); break;
    case 'idle': faceQ(b); if (b.t <= 0) setQ(b, 'walk', rand(.2, .45) * K(b)); break;
    case 'walk': {
      faceQ(b); const d = pcx() - qcx(b);
      if (Math.abs(d) > 170) { b.x += Math.sign(d) * 230 * dt; b.x = clamp(b.x, 20, VW - 20 - b.w); }
      if (b.t <= 0 && canAct(b)) {
        const l = ['dash', 'rise', 'disk', 'dash'].filter(a => a !== b.last);
        startAtk(b, Math.abs(d) > 520 ? (Math.random() < .5 ? 'rise' : 'disk') : l[Math.floor(rand(0, l.length))]);
      }
      break;
    }
    // 烈日斬
    case 'tele_dash': sw = -2.4 * k; crouch = k; glow = k; if (Math.random() < dt * 30 * k) spark(qcx(b) - b.face * 30, b.y + 40, 1, FIRE, 200, PI);
      if (b.t <= 0) { b.vx = b.face * 1250; SFX.dash(); noiseBurst(.3, .2, 900); setQ(b, 'dash', .36); }
      break;
    case 'dash': {
      sw = 1.4; crouch = .4; glow = 1; b.x += b.vx * dt; b.vx *= Math.exp(-dt * 3); b.x = clamp(b.x, 20, VW - 20 - b.w);
      const hb = { x: b.face > 0 ? b.x + b.w - 10 : b.x - 80, y: b.y + 10, w: 90, h: 80 }; if (hitBox(p, hb)) hurtPlayer(1, qcx(b));
      if (hitBox(p, { x: b.x, y: b.y, w: b.w, h: b.h })) hurtPlayer(1, qcx(b));
      if (stage() === 2 && (b.sub = (b.sub || 0) + dt) > .08) { b.sub = 0; hazards.push({ type: 'ember', x: qcx(b), t: 1.4, max: 1.4 }); }
      if (Math.random() < .7) spark(qcx(b), b.y + rand(20, 90), 1, FIRE, 200, .6, b.face > 0 ? PI : 0);
      if (b.t <= 0) setQ(b, 'recover', .55 * K(b));
      break;
    }
    // 昇陽
    case 'tele_rise': sw = 3.0 - 3 * k; crouch = .5 * k; glow = k;
      if (b.t <= 0) {
        shake = 6; SFX.slam(); const x0 = qcx(b) + b.face * 40;
        hazards.push({ type: 'crawl', x: x0, tx: clamp(pcx(), 30, VW - 30), sp: 950, wait: .38, fire: 0 });
        if (stage() === 2) hazards.push({ type: 'crawl', x: x0, tx: clamp(pcx() + (pcx() > x0 ? 220 : -220), 30, VW - 30), sp: 950, wait: .62, fire: 0 });
        setQ(b, 'rise_go', .55);
      }
      break;
    case 'rise_go': sw = 0; crouch = .5; glow = .6; if (b.t <= 0) setQ(b, 'recover', .8 * K(b)); break;
    // 日輪
    case 'tele_disk': sw = 3.1; glow = k; b.diskSpin = (b.diskSpin || 0) + dt * (4 + 26 * k);
      if (b.t <= 0) { hazards.push({ type: 'disk', x: qcx(b) + b.face * 20, y: GROUND - 40, vx: b.face * 980, ph: 'out', t: .62, rot: 0 }); SFX.slash(); tone(500, .5, 'sawtooth', .05, 1.6); setQ(b, 'disk_wait', 3); }
      break;
    case 'disk_wait': sw = 1.2; if (!hazards.some(h => h.type === 'disk') || b.t <= 0) { hazards = hazards.filter(h => h.type !== 'disk'); setQ(b, 'recover', .55 * K(b)); } break;
    case 'recover': sw = .3; if (b.t <= 0) setQ(b, 'idle', rand(.15, .35) * K(b)); break;

    // 日月蝕
    case 'ec_move': { glow = 1; const tx = 70; b.x += clamp(tx - b.x, -900 * dt, 900 * dt); b.face = 1; if (b.t <= 0) { b.x = tx; b.waveT = .3; b.waveN = 0; setQ(b, 'ec_cast', 7); } break; }
    case 'ec_cast':
      sw = 3.1; glow = 1; b.face = 1; b.waveT -= dt;
      if (b.waveT <= 0) {
        b.waveT = stage() === 2 ? .9 : .95; b.waveN++;   // 閃避沒有無敵之後放寬（以前 .75／.8：跳一次還沒落地下一道就到）
        const high = stage() === 2 && b.waveN % 3 === 0;      // 第二階段：每三道有一道是「高的」（站在地上別跳）
        hazards.push({ type: 'wave', x: qcx(b) + 30, high, sp: stage() === 2 ? 500 : 460 });
        tone(high ? 300 : 160, .3, 'sawtooth', .06, 1.4);
      }
      if (b.t <= 0) { setQ(b, 'ec_tired', 2.2); setQ(b.moon, 'ec_tired', 2.2); b.moon.y = GROUND - 150; }
      break;
    case 'ec_tired': crouch = .6; sw = .2; if (Math.random() < dt * 8) parts.push({ x: qcx(b) + rand(-20, 20), y: b.y + 20, vx: 0, vy: -50, life: .8, max: .8, c: '255,230,200', r: rand(3, 6), puff: 1 }); if (b.t <= 0) setQ(b, 'idle', .2); break;

    case 'roar': glow = 1; sw = 3.1; if (b.t < 1.1 && !b.sub) { b.sub = 1; const d = pcx() > VW / 2 ? 1 : -1; player.vx = d * 420; player.vy = -300; player.ground = false; for (let i = 0; i < 3; i++) ring(qcx(b), qcy(b), GOLD, i * .15); } if (b.t <= 0) setQ(b, 'idle', .3); break;
    case 'grief': glow = 1; sw = 3.1; crouch = .3; if (b.t <= 0) setQ(b, 'idle', .1); break;   // 妹妹倒下：大叫一聲
    case 'revive': glow = 1 - k; crouch = 1 - k; if (b.t <= 0) setQ(b, 'idle', .3); break;
    case 'fallen': crouch = 1; sw = -.5; if (Math.random() < dt * 10) glint(qcx(b) + rand(-20, 20), b.y + rand(40, 90), GOLD, 0, -40, .5); break;
    case 'dead': crouch = 1; break;
  }
  const s = 1 - Math.exp(-dt * 14);
  b.sw += (sw - b.sw) * s; b.crouch += (crouch - b.crouch) * s; b.glow += (glow - b.glow) * s;
}
// ---- 夜（月亮）----
function updateMoon(m, dt) {
  const k = m.tMax ? clamp(1 - m.t / m.tMax, 0, 1) : 1, b = boss;
  let staff = 0, glow = 0, look = 0;
  const hoverY = HOVER - 45 + Math.sin(m.ph * 1.8) * 10;
  const goTo = (tx, ty, sp) => { m.x += clamp(tx - m.x, -sp * dt, sp * dt); m.y += clamp(ty - m.y, -sp * dt, sp * dt); };
  const spot = () => { const side = up(b) ? (qcx(b) < pcx() ? 1 : -1) : (qcx(m) < pcx() ? -1 : 1); return clamp(pcx() + side * 300, 80, VW - 130); };   // 站在曦的另一邊（夾擊）
  switch (m.st) {
    case 'intro': m.alpha = k; if (m.t <= 0) setQ(m, 'drift', .8); break;
    case 'drift':
      faceQ(m); goTo(spot() - m.w / 2, hoverY, 170);
      if (m.t <= 0 && canAct(m)) { const l = ['cres', 'drop', 'star', 'cres'].filter(a => a !== m.last && !(a === 'star' && hazards.filter(h => h.type === 'star').length >= 2)); startAtk(m, l[Math.floor(rand(0, l.length))]); }
      break;
    case 'idle': faceQ(m); goTo(m.x, hoverY, 120); if (m.t <= 0) setQ(m, 'drift', rand(.4, .75) * K(m)); break;
    // 弦月
    case 'tele_cres': faceQ(m); staff = 1; glow = k; if (Math.random() < dt * 30 * k) { const [sx, sy] = staffTip(m); spark(sx, sy, 1, SILVER, 140, PI); }
      if (m.t <= 0) {
        const [sx, sy] = staffTip(m), n = stage() === 2 ? 5 : 3, base = Math.atan2(pcy() - sy, pcx() - sx);
        for (let i = 0; i < n; i++) { const a = base + (i - (n - 1) / 2) * .2; hazards.push({ type: 'cres', x: sx, y: sy, vx: Math.cos(a) * 560, vy: Math.sin(a) * 560, a, life: 2.4 }); }
        tone(1200, .3, 'sine', .06, .6); afterMoon(m, .7);
      }
      break;
    // 月滴
    case 'tele_drop': look = k; glow = k;
      if (m.t <= 0) { m.drops = stage() === 2 ? 5 : 4; m.dropT = 0; setQ(m, 'dropping', 3); }
      break;
    case 'dropping':
      look = 1; glow = 1; m.dropT -= dt;
      if (m.dropT <= 0 && m.drops > 0) { m.drops--; m.dropT = .32; hazards.push({ type: 'drop', x: clamp(pcx() + player.vx * .25, 30, VW - 30), y: 230, vy: 200 }); tone(1600, .15, 'sine', .04, .6); }
      if (m.drops <= 0 && m.dropT <= 0) afterMoon(m, .5);
      break;
    // 星引
    case 'tele_star': staff = 2; glow = k; m.spin = (m.spin || 0) + dt * 12;
      if (m.t <= 0) { const n = stage() === 2 ? 4 : 3, [sx, sy] = staffTip(m); for (let i = 0; i < n; i++) hazards.push({ type: 'star', x: sx, y: sy, vx: rand(-200, 200), vy: rand(-220, -80), life: 3.2, max: 3.2 }); tone(400, .6, 'triangle', .06, 2); afterMoon(m, .6); }
      break;
    case 'recover': staff = .3; goTo(m.x, hoverY, 80); if (m.t <= 0) setQ(m, 'idle', rand(.2, .4) * K(m)); break;
    case 'blink_out': m.alpha = clamp(m.t / m.tMax, 0, 1); if (m.t <= 0) { m.x = m.bx; m.y = m.by; faceQ(m); setQ(m, 'blink_in', .2); spark(qcx(m), qcy(m), 10, SILVER, 300, PI); } break;
    case 'blink_in': m.alpha = clamp(1 - m.t / m.tMax, 0, 1); if (m.t <= 0) { m.alpha = 1; setQ(m, 'recover', .4); } break;

    // 日月蝕
    case 'ec_move': glow = 1; goTo(VW - 150, 360, 700); m.face = -1; if (m.t <= 0) { m.dropT = .6; setQ(m, 'ec_cast', 7); } break;
    case 'ec_cast':
      look = 1; glow = 1; m.face = -1; m.dropT -= dt;
      if (m.dropT <= 0) { m.dropT = stage() === 2 ? .7 : .75;   // 以前 .55／.62
        hazards.push({ type: 'drop', x: clamp(pcx() + player.vx * .25, 30, VW - 30), y: 230, vy: 200 });
        if (stage() === 2 && Math.random() < .5) hazards.push({ type: 'drop', x: clamp(pcx() + (Math.random() < .5 ? -1 : 1) * rand(110, 170), 30, VW - 30), y: 230, vy: 200 });   // 第二階段：有時候一次落兩滴
        tone(1600, .12, 'sine', .04, .6); }
      break;
    case 'ec_tired': staff = .2; m.y = GROUND - 150 + Math.sin(m.ph * 3) * 4; if (m.t <= 0) setQ(m, 'idle', .2); break;

    case 'roar': glow = 1; staff = 2; m.alpha = 1; if (m.t <= 0) setQ(m, 'idle', .3); break;
    case 'grief': glow = 1; staff = 2; if (m.t <= 0) setQ(m, 'idle', .1); break;
    case 'revive': glow = 1 - k; m.alpha = 1; m.y += ((hoverY) - m.y) * Math.min(1, dt * 3); if (m.t <= 0) setQ(m, 'idle', .3); break;
    case 'fallen': m.y = Math.min(GROUND - m.h + 30, m.y + 400 * dt); if (Math.random() < dt * 10) glint(qcx(m) + rand(-20, 20), m.y + rand(30, 80), SILVER, 0, -40, .5); break;
    case 'dead': m.y = Math.min(GROUND - m.h + 30, m.y + 400 * dt); break;
  }
  const s = 1 - Math.exp(-dt * 12);
  m.staff += (staff - m.staff) * s; m.glow += (glow - m.glow) * s; m.look += (look - m.look) * s;
}
function afterMoon(m, rec) {                                // 出完招：有時候會瞬移到你的另一邊
  if (Math.random() < .55) { m.bx = clamp(pcx() + (qcx(m) < pcx() ? 1 : -1) * 280 - m.w / 2, 60, VW - 110); m.by = HOVER - 45; SFX.blink(); setQ(m, 'blink_out', .25); }
  else setQ(m, 'recover', rec * K(m));
}
function staffTip(m) { const a = -1.2 - m.staff * .4; return [qcx(m) + m.face * (22 + Math.cos(a) * 10), m.y + 10 + Math.sin(a) * 40 - m.staff * 6]; }

// ---------------------------------------------------------------------
// 倒下、復活、勝利
// ---------------------------------------------------------------------
function fall(q) {
  q.fallen = true; q.hp = 0; q.revT = stage() === 2 ? REV - 1 : REV; setQ(q, 'fallen', 99);
  if (q === boss) hazards = hazards.filter(h => !['disk', 'crawl', 'wave'].includes(h.type)); else hazards = hazards.filter(h => !['drop', 'star', 'cres'].includes(h.type));
  const o = other(q); if (up(o) && !o.st.startsWith('ec')) setQ(o, 'grief', .8);
  if (boss.st.startsWith('ec_') || boss.moon.st.startsWith('ec_')) { setQ(boss, boss.fallen ? 'fallen' : 'idle', boss.fallen ? 99 : .3); setQ(boss.moon, boss.moon.fallen ? 'fallen' : 'idle', boss.moon.fallen ? 99 : .3); hazards = hazards.filter(h => h.type !== 'wave'); }
  shake = 10; SFX.roar(); tone(200, .8, 'sine', .08, .4);
  for (let i = 0; i < 20; i++) shatter(qcx(q) + rand(-20, 20), qcy(q) + rand(-30, 30), 1, q === boss ? GOLD : SILVER);
}
function onLethal(b) {                                      // 曦被打倒：妹妹還站著就只是倒下
  const m = b.moon;
  if (up(m)) { fall(b); return true; }
  m.dead = true; return false;                              // 妹妹也倒著 → 真的贏了
}
function targetDown(m) {                                     // 夜被打倒
  const b = boss;
  if (up(b)) { fall(m); return; }
  m.dead = true; m.fallen = false; m.hp = 0;                 // 姊姊也倒著 → 贏了
  b.fallen = false; b.hp = .5; damageBoss(1, { x: b.x, y: b.y, w: b.w, h: b.h }, true);
}
const immune = b => b.fallen || b.dead || ['ec_move', 'ec_cast', 'revive', 'intro'].includes(b.st);
const targets = () => { const m = boss.moon; return up(m) && !['ec_move', 'ec_cast', 'revive', 'intro'].includes(m.st) && m.alpha > .3 ? [m] : []; };
function onDamage() {}
// 躲避模式（js/dodge.js）：兩隻一起照時間減血，都到 0 才贏（不會倒下、也不會復活）
function drain(b, frac) {
  const m = b.moon;
  b.hp = Math.max(0, b.hp - b.maxHp * frac); m.hp = Math.max(0, m.hp - m.maxHp * frac);
  if (b.hp <= 0 && m.hp <= 0) { m.dead = true; return true; }
  return false;
}

// ---------------------------------------------------------------------
// 攻擊物
// ---------------------------------------------------------------------
function hzBox(h) {
  if (h.type === 'disk') return { x: h.x - 22, y: h.y - 22, w: 44, h: 44 };
  if (h.type === 'cres') return { x: h.x - 16, y: h.y - 16, w: 32, h: 32 };
  if (h.type === 'drop') return { x: h.x - 10, y: h.y - 14, w: 20, h: 28 };
  if (h.type === 'beam') return h.t > .3 ? null : { x: h.x - 30, y: 230, w: 60, h: GROUND - 230 };
  if (h.type === 'pillar') return h.t > h.act ? null : { x: h.x - 36, y: GROUND - 250, w: 72, h: 250 };
  if (h.type === 'wave') return h.high ? { x: h.x - 18, y: GROUND - 150, w: 36, h: 70 } : { x: h.x - 18, y: GROUND - 40, w: 36, h: 40 };
  if (h.type === 'ember') return { x: h.x - 22, y: GROUND - 16, w: 44, h: 16 };
  if (h.type === 'star') return { x: h.x - 14, y: h.y - 14, w: 28, h: 28 };
  if (h.type === 'boom') return h.t > .12 ? { x: h.x - 75, y: h.y - 75, w: 150, h: 150 } : null;
  return null;
}
function updateHazards(dt) {
  const p = player, b = boss;
  for (const h of hazards) {
    if (h.type === 'disk') {                                 // 日輪：去程貼地、回程在胸口高度
      h.rot += dt * 20;
      if (h.ph === 'out') { h.t -= dt; h.x += h.vx * dt; h.vx *= Math.exp(-dt * 2.2); if (h.t <= 0 || h.x < 20 || h.x > VW - 20) { h.ph = 'turn'; h.t = .22; } }
      else if (h.ph === 'turn') { h.t -= dt; h.y += ((GROUND - 112) - h.y) * Math.min(1, dt * 14); if (h.t <= 0) h.ph = 'back'; }
      else { const tx = qcx(b), dx = tx - h.x; h.x += Math.sign(dx) * Math.min(Math.abs(dx), 1000 * dt); h.y += ((GROUND - 112) - h.y) * Math.min(1, dt * 10); if (Math.abs(dx) < 20) h.dead = true; }
    } else if (h.type === 'cres') { h.life -= dt; h.x += h.vx * dt; h.y += h.vy * dt; if (h.life <= 0 || h.y > GROUND || h.x < -40 || h.x > VW + 40) h.dead = true; }
    else if (h.type === 'drop') {
      h.vy += 1500 * dt; h.y += h.vy * dt;
      if (h.y >= GROUND - 4) { h.dead = true; hazards.push({ type: 'beam', x: h.x, t: .45 }); flare(h.x, GROUND - 10, 110, SILVER, .2); noiseBurst(.12, .1, 3000); }
    } else if (h.type === 'beam') { h.t -= dt; if (h.t <= 0) h.dead = true; }
    else if (h.type === 'crawl') {                           // 昇陽：火沿著地面爬，停下來之後噴火柱
      const d = h.tx - h.x; if (Math.abs(d) > 4) { h.x += Math.sign(d) * Math.min(Math.abs(d), h.sp * dt); if (Math.random() < .8) spark(h.x, GROUND - 2, 1, FIRE, 200, .6, -PI / 2); }
      else { h.wait -= dt; if (Math.random() < dt * 40) spark(h.x + rand(-26, 26), GROUND - 2, 1, HOT, 260, .4, -PI / 2); if (h.wait <= 0) { h.dead = true; hazards.push({ type: 'pillar', x: h.x, t: .55, act: .4 }); shake = Math.max(shake, 7); SFX.slam(); } }
    } else if (h.type === 'pillar') { h.t -= dt; if (h.t <= 0) h.dead = true; }
    else if (h.type === 'wave') { h.x += h.sp * dt; if (h.x > VW + 30) h.dead = true; if (Math.random() < .5) spark(h.x, h.high ? GROUND - 115 : GROUND - 10, 1, FIRE, 200, .8, -PI / 2); }
    else if (h.type === 'ember') { h.t -= dt; if (h.t <= 0) h.dead = true; }
    else if (h.type === 'star') {                            // 星引：慢慢追你，時間到就爆
      h.life -= dt; const dx = pcx() - h.x, dy = pcy() - h.y, L = Math.hypot(dx, dy) || 1;
      h.vx += dx / L * 260 * dt; h.vy += dy / L * 260 * dt; const v = Math.hypot(h.vx, h.vy), mx = 200; if (v > mx) { h.vx *= mx / v; h.vy *= mx / v; }
      h.x += h.vx * dt; h.y = Math.min(GROUND - 20, h.y + h.vy * dt);
      if (h.life <= 0) { h.dead = true; hazards.push({ type: 'boom', x: h.x, y: h.y, t: .3 }); flare(h.x, h.y, 160, BLUE, .25); noiseBurst(.25, .2, 1200); }
    } else if (h.type === 'boom') { h.t -= dt; if (h.t <= 0) h.dead = true; }
    const box = hzBox(h);
    if (box && !h.dead && hitBox(p, box)) { hurtPlayer(1, h.x); if (h.type === 'cres' || h.type === 'drop' || h.type === 'star') h.dead = true; }
  }
  hazards = hazards.filter(h => !h.dead);
}
function slashHazards(hb) {                                // 星球、月牙可以打掉
  for (const h of hazards) if ((h.type === 'star' || h.type === 'cres') && !h.dead && overlap(hb, hzBox(h))) { h.dead = true; spark(h.x, h.y, 10, h.type === 'star' ? BLUE : SILVER, 400, PI); SFX.shatter(); }
}

// ---------------------------------------------------------------------
// 畫：兩姊妹
// ---------------------------------------------------------------------
function drawSun(b) {
  const white = b.flash > 0, f = b.face, x = qcx(b), base = b.y + b.h, cr = b.crouch, lying = b.fallen || b.st === 'dead';
  g.save(); if (b.st === 'dead') g.globalAlpha = clamp(b.t / 2, 0, 1);
  g.translate(x, base);
  if (lying) { g.rotate(-f * 1.35); g.translate(0, 8); }
  g.scale(f, 1);
  const hipY = -44 + cr * 12, neckY = hipY - 40, glow = b.glow;
  // 披風
  g.fillStyle = white ? '#fff' : '#9a2b1a'; g.beginPath(); g.moveTo(-4, neckY + 2); g.quadraticCurveTo(-30 - Math.sin(b.ph * 4) * 4, neckY + 30, -26, hipY + 26); g.lineTo(-6, hipY + 10); g.closePath(); g.fill();
  // 腳
  g.strokeStyle = white ? '#fff' : '#4a3020'; g.lineWidth = 8; g.lineCap = 'round';
  g.beginPath(); g.moveTo(0, hipY); g.lineTo(10 + cr * 8, -18 + cr * 4); g.lineTo(14 + cr * 6, 0); g.moveTo(0, hipY); g.lineTo(-10, -20); g.lineTo(-14 - cr * 6, 0); g.stroke();
  // 身體：金色胸甲
  const gr = g.createLinearGradient(0, neckY, 0, hipY); gr.addColorStop(0, white ? '#fff' : '#ffd77a'); gr.addColorStop(1, white ? '#fff' : '#c98a2a');
  g.fillStyle = gr; g.beginPath(); g.moveTo(-11, neckY); g.lineTo(13, neckY); g.lineTo(10, hipY); g.lineTo(-10, hipY); g.closePath(); g.fill();
  // 頭：火焰一樣的頭髮
  g.fillStyle = white ? '#fff' : '#f3d9c4'; g.beginPath(); g.arc(3, neckY - 11, 10, 0, TAU); g.fill();
  if (!white) {
    g.fillStyle = `rgb(${FIRE})`; g.beginPath(); g.moveTo(-10, neckY - 14);
    for (let i = 0; i < 5; i++) { const a = -2.6 + i * .5, r = 18 + Math.sin(b.ph * 9 + i) * 3; g.lineTo(Math.cos(a) * r + 2, neckY - 11 + Math.sin(a) * r); }
    g.lineTo(10, neckY - 16); g.quadraticCurveTo(0, neckY - 8, -10, neckY - 14); g.fill();
    g.fillStyle = '#7a2a10'; g.fillRect(6, neckY - 13, 3, 2.5);
  }
  // 劍：火焰劍（sw：0＝朝前，負＝往後拉，正＝往上）
  const a = b.sw, hx = 12, hy = neckY + 14, dx = Math.cos(-a * .9), dy = Math.sin(-a * .9), L = 62;
  g.strokeStyle = white ? '#fff' : '#f3d9c4'; g.lineWidth = 5; g.beginPath(); g.moveTo(6, neckY + 6); g.lineTo(hx, hy); g.stroke();
  const tx = hx + dx * L, ty = hy + dy * L;
  if (glow > .1 && !white) { g.strokeStyle = `rgba(${FIRE},${.35 * glow})`; g.lineWidth = 14 + glow * 8; g.beginPath(); g.moveTo(hx, hy); g.lineTo(tx, ty); g.stroke(); }
  g.strokeStyle = white ? '#fff' : `rgb(${HOT})`; g.lineWidth = 5; g.beginPath(); g.moveTo(hx, hy); g.lineTo(tx, ty); g.stroke();
  g.strokeStyle = white ? '#fff' : '#8a5a1a'; g.lineWidth = 3; g.beginPath(); g.moveTo(hx - dy * 8, hy + dx * 8); g.lineTo(hx + dy * 8, hy - dx * 8); g.stroke();
  // 日輪（舉在頭上）
  if (b.st === 'tele_disk') drawDisk(0, neckY - 46, b.diskSpin || 0, 1);
  g.restore();
}
function drawDisk(x, y, rot, a) {
  g.save(); g.translate(x, y); g.rotate(rot); g.globalAlpha *= a;
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, 30); gr.addColorStop(0, `rgba(${HOT},1)`); gr.addColorStop(.6, `rgba(${GOLD},.9)`); gr.addColorStop(1, `rgba(${FIRE},0)`);
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 30, 0, TAU); g.fill();
  g.fillStyle = `rgb(${GOLD})`; for (let i = 0; i < 8; i++) { g.rotate(TAU / 8); g.beginPath(); g.moveTo(18, -4); g.lineTo(28, 0); g.lineTo(18, 4); g.fill(); }
  g.restore();
}
function drawMoon(m) {
  const white = m.flash > 0, f = m.face, x = qcx(m), y = m.y, lying = m.fallen || m.dead;
  g.save(); g.globalAlpha = m.alpha * (m.dead ? .35 : 1);
  g.translate(x, y + 45); if (lying) g.rotate(f * 1.3); g.translate(-x, -(y + 45));
  // 背後的新月光環
  if (!lying) { g.save(); g.globalAlpha *= .5 + .5 * m.glow; g.strokeStyle = `rgba(${SILVER},.9)`; g.lineWidth = 3; g.beginPath(); g.arc(x - f * 4, y + 6, 26, -PI * .8, PI * .4); g.stroke(); g.restore(); }
  // 長袍
  const gr = g.createLinearGradient(0, y + 14, 0, y + 92); gr.addColorStop(0, white ? '#fff' : '#2a2f6a'); gr.addColorStop(1, white ? '#fff' : '#12153a');
  g.fillStyle = gr; g.beginPath(); g.moveTo(x - 10, y + 18); g.lineTo(x + 10, y + 18);
  for (let i = 0; i <= 5; i++) g.lineTo(x + 22 - i * 44 / 5, y + 88 + Math.sin(m.ph * 3 + i) * 4 + (i % 2) * 5);
  g.closePath(); g.fill();
  if (!white) { g.strokeStyle = `rgba(${SILVER},.8)`; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y + 20); g.lineTo(x, y + 86); g.stroke(); }
  // 頭：銀色長髮（抬頭＝月滴）
  const hy = y + 6 - m.look * 3;
  g.fillStyle = white ? '#fff' : '#e8ecff'; g.beginPath(); g.moveTo(x - f * 2, hy - 10); g.quadraticCurveTo(x - f * 22, hy + 10, x - f * 16, y + 54); g.lineTo(x - f * 4, hy + 6); g.fill();
  g.fillStyle = white ? '#fff' : '#efe6ea'; g.beginPath(); g.arc(x + f * 2, hy, 9, 0, TAU); g.fill();
  if (!white) { g.fillStyle = `rgb(${BLUE})`; g.fillRect(x + f * 5 - 1, hy - 2 - m.look * 2, 2.5, 2.5); }
  // 月杖
  const [sx, sy] = staffTip(m);
  g.strokeStyle = white ? '#fff' : '#cdd6ff'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + f * 10, y + 70); g.lineTo(sx, sy); g.stroke();
  g.save(); g.translate(sx, sy); if (m.st === 'tele_star') g.rotate(m.spin || 0);
  g.fillStyle = white ? '#fff' : `rgb(${SILVER})`; g.beginPath(); g.arc(0, 0, 10, -2.2, 2.2); g.arc(4, 0, 8, 2.0, -2.0, true); g.fill();
  if (m.glow > .1 && !white) { const gl = g.createRadialGradient(0, 0, 0, 0, 0, 30 * m.glow); gl.addColorStop(0, 'rgba(255,255,255,.9)'); gl.addColorStop(1, `rgba(${BLUE},0)`); g.fillStyle = gl; g.beginPath(); g.arc(0, 0, 30 * m.glow, 0, TAU); g.fill(); }
  g.restore();
  g.restore();
}
function draw() {
  const b = boss, m = b.moon;
  drawSun(b); drawMoon(m);
  for (const q of [b, m]) if (q.fallen && !q.dead) {        // 倒下的那隻：身上一圈光，越接近復活越亮
    const k = 1 - q.revT / REV, c = q === b ? GOLD : SILVER;
    g.strokeStyle = `rgba(${c},${.3 + .6 * k})`; g.lineWidth = 2 + k * 3; g.beginPath(); g.arc(qcx(q), GROUND - 20, 30 + 20 * (1 - k), 0, TAU * k); g.stroke();
  }
}
function drawHazards() {
  for (const h of hazards) {
    if (h.type === 'disk') drawDisk(h.x, h.y, h.rot, 1);
    else if (h.type === 'cres') {
      g.save(); g.translate(h.x, h.y); g.rotate(h.a);
      g.fillStyle = `rgba(${SILVER},.95)`; g.beginPath(); g.arc(0, 0, 18, -1.4, 1.4); g.arc(-7, 0, 15, 1.25, -1.25, true); g.fill();
      g.restore();
    } else if (h.type === 'drop') {
      glowDot(h.x, h.y, 18, [[0, '255,255,255', 1], [1, SILVER, 0]]);   // 柔光：特效圖庫（js/fxatlas.js）
      g.fillStyle = 'rgba(230,240,255,.95)'; g.beginPath(); g.moveTo(h.x, h.y - 16); g.quadraticCurveTo(h.x + 9, h.y + 4, h.x, h.y + 8); g.quadraticCurveTo(h.x - 9, h.y + 4, h.x, h.y - 16); g.fill();
    } else if (h.type === 'beam') {
      const k = h.t / .45, w = 60 * (h.t > .3 ? 1 : k / .66);
      const gr = g.createLinearGradient(h.x - w / 2, 0, h.x + w / 2, 0); gr.addColorStop(0, `rgba(${SILVER},0)`); gr.addColorStop(.5, `rgba(255,255,255,${.9 * k})`); gr.addColorStop(1, `rgba(${SILVER},0)`);
      g.fillStyle = gr; g.fillRect(h.x - w / 2, 230, w, GROUND - 230);
    } else if (h.type === 'crawl') {
      const gr = g.createRadialGradient(h.x, GROUND, 0, h.x, GROUND, 34); gr.addColorStop(0, `rgba(${HOT},.95)`); gr.addColorStop(1, `rgba(${FIRE},0)`);
      g.fillStyle = gr; g.beginPath(); g.arc(h.x, GROUND, 34, PI, TAU); g.fill();
    } else if (h.type === 'pillar') {
      const k = clamp(h.t / .55, 0, 1), hh = 250 * Math.min(1, (1 - k) * 6), gr = g.createLinearGradient(h.x - 36, 0, h.x + 36, 0);
      gr.addColorStop(0, `rgba(${FIRE},0)`); gr.addColorStop(.5, `rgba(${HOT},${k + .2})`); gr.addColorStop(1, `rgba(${FIRE},0)`);
      g.fillStyle = gr; g.fillRect(h.x - 36, GROUND - hh, 72, hh);
    } else if (h.type === 'wave') {
      const y0 = h.high ? GROUND - 150 : GROUND - 40, hh = h.high ? 70 : 40, gr = g.createLinearGradient(0, y0, 0, y0 + hh);
      gr.addColorStop(0, `rgba(${HOT},.95)`); gr.addColorStop(1, `rgba(${FIRE},.6)`);
      g.fillStyle = gr; g.beginPath(); g.moveTo(h.x - 22, y0 + hh); g.quadraticCurveTo(h.x - 8, y0 - 6, h.x + 4, y0); g.quadraticCurveTo(h.x + 16, y0 + hh * .4, h.x + 22, y0 + hh); g.fill();
    } else if (h.type === 'ember') {
      const k = clamp(h.t / h.max, 0, 1); g.fillStyle = `rgba(${FIRE},${.7 * k})`; g.beginPath(); g.ellipse(h.x, GROUND - 3, 24, 7, 0, 0, TAU); g.fill();
      g.fillStyle = `rgba(${HOT},${.8 * k})`; g.beginPath(); g.moveTo(h.x - 8, GROUND); g.quadraticCurveTo(h.x, GROUND - 22 - Math.sin(timer * 20 + h.x) * 5, h.x + 8, GROUND); g.fill();
    } else if (h.type === 'star') {
      const k = clamp(h.life / h.max, 0, 1), blink = k < .35 ? (Math.floor(timer * (10 + 30 * (1 - k))) % 2 ? 1 : .35) : 1;
      glowDot(h.x, h.y, 24, [[0, '255,255,255', 1], [.5, BLUE, .8], [1, BLUE, 0]], blink);   // 柔光：特效圖庫（js/fxatlas.js）
      g.save(); g.translate(h.x, h.y); g.rotate(timer * 3); g.fillStyle = `rgba(255,255,255,${blink})`; g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 5 : 12, a = i / 10 * TAU; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); g.restore();
    } else if (h.type === 'boom') {
      const k = 1 - h.t / .3, r = 30 + 60 * k; g.strokeStyle = `rgba(${BLUE},${1 - k})`; g.lineWidth = 8 * (1 - k) + 2; g.beginPath(); g.arc(h.x, h.y, r, 0, TAU); g.stroke();
      g.fillStyle = `rgba(200,215,255,${.4 * (1 - k)})`; g.beginPath(); g.arc(h.x, h.y, r, 0, TAU); g.fill();
    }
  }
}

// ---------------------------------------------------------------------
// 場景：一半黃昏一半夜晚的天空神殿
// ---------------------------------------------------------------------
function paintBG(c) {
  let gr = c.createLinearGradient(0, 0, VW, 0); gr.addColorStop(0, '#5a2a1e'); gr.addColorStop(.5, '#2a2440'); gr.addColorStop(1, '#0e1430');
  c.fillStyle = gr; c.fillRect(0, 0, VW, VH);
  gr = c.createLinearGradient(0, 0, 0, VH); gr.addColorStop(0, 'rgba(0,0,0,.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(0, 0, VW, VH);
  for (let i = 0; i < 200; i++) { const x = rand(VW * .45, VW); c.fillStyle = `rgba(230,235,255,${rand(.2, .8) * (x - VW * .45) / (VW * .55)})`; c.fillRect(x, rand(0, 520), 1.6, 1.6); }
  // 神殿的柱子
  for (let i = 0; i < 6; i++) { const x = 140 + i * 232; c.fillStyle = 'rgba(20,16,30,.55)'; c.fillRect(x - 18, 200, 36, GROUND - 200); c.fillRect(x - 28, 190, 56, 14); }
  gr = c.createLinearGradient(0, GROUND, 0, VH); gr.addColorStop(0, '#4a4258'); gr.addColorStop(1, '#1c1828');
  c.fillStyle = gr; c.fillRect(0, GROUND, VW, VH - GROUND);
  c.fillStyle = 'rgba(255,220,160,.6)'; c.fillRect(0, GROUND, VW / 2, 2); c.fillStyle = 'rgba(200,215,255,.6)'; c.fillRect(VW / 2, GROUND, VW / 2, 2);
  for (let x = 0; x < VW; x += 80) { c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x, GROUND, 2, VH - GROUND); }
}
function drawBack() {                                       // 天上的太陽和月亮：日月蝕時慢慢疊在一起
  const k = boss ? boss.ecK : 0, y = 340, sx = 640 + 380 * k, mx = 1380 - 360 * k;   // 在右上方疊在一起（不要擋到血條下面的字）
  const gr = g.createRadialGradient(sx, y, 0, sx, y, 120); gr.addColorStop(0, `rgba(${GOLD},.35)`); gr.addColorStop(1, `rgba(${GOLD},0)`);
  g.fillStyle = gr; g.beginPath(); g.arc(sx, y, 120, 0, TAU); g.fill();
  g.fillStyle = `rgba(255,210,120,${.55 + .3 * k})`; g.beginPath(); g.arc(sx, y, 46, 0, TAU); g.fill();
  if (k > .5) { g.strokeStyle = `rgba(255,240,200,${(k - .5) * 1.6})`; g.lineWidth = 4; g.beginPath(); g.arc(mx, y, 52 + Math.sin(timer * 6) * 3, 0, TAU); g.stroke(); }   // 日冕
  g.fillStyle = k > .5 ? `rgba(10,10,24,${.6 + .4 * k})` : 'rgba(220,228,255,.55)'; g.beginPath(); g.arc(mx, y, 46, 0, TAU); g.fill();
}
function drawFront() {                                      // 日月蝕：整個畫面變暗
  const k = boss ? boss.ecK : 0; if (k < .02) return;
  g.fillStyle = `rgba(6,6,20,${.38 * k})`; g.fillRect(-200, -200, VW + 400, VH + 400);
}
function drawPlat(pl) {
  const gr = g.createLinearGradient(0, pl.y, 0, pl.y + 18); gr.addColorStop(0, '#6a6178'); gr.addColorStop(1, '#2c2638');
  g.fillStyle = gr; g.fillRect(pl.x, pl.y, pl.w, 16);
  g.fillStyle = 'rgba(255,220,160,.8)'; g.fillRect(pl.x, pl.y, pl.w / 2, 2); g.fillStyle = 'rgba(200,215,255,.8)'; g.fillRect(pl.x + pl.w / 2, pl.y, pl.w / 2, 2);
}

BOSSES['twin-stars'] = {
  deflect: dfl({ tele: ['tele_dash'], atk: ['dash'], rest: b => { b.vx = 0; setQ(b, 'recover', .5); } }),   // 黃光彈刀（js/deflect.js）：日的突進
  name: '日之雙子・曦', name2: '日之雙子・曦・蝕',
  create, update, updateHazards, draw, drawHazards, hzBox, onDamage, slashHazards, immune, targets, targetDown, onLethal, drain,
  bar2: () => { const m = boss.moon; return { name: '月之雙子・夜', hp: Math.max(0, m.hp), max: m.maxHp, hs: m.hs, gray: !up(m) || m.st.startsWith('ec_') && m.st !== 'ec_tired' }; },
  status: b => { const m = b.moon; if (b.fallen && !b.dead) return `曦 倒下：${Math.max(0, b.revT).toFixed(1)} 秒後被救起來`; if (m.fallen && !m.dead) return `夜 倒下：${Math.max(0, m.revT).toFixed(1)} 秒後被救起來`; if (b.st === 'ec_tired') return '破綻！'; return ''; },
  paintBG, drawBack, drawFront, drawPlat, noSnow: true, band: ['#4a4258', '#141020'],
  debug: { go: a => { const b = boss, m = b.moon; if (['dash', 'rise', 'disk'].includes(a)) startAtk(b, a); else if (['cres', 'drop', 'star'].includes(a)) startAtk(m, a); else if (a === 'eclipse') b.ecT = 0; else if (a === 'fallM') { m.hp = 1; hitTarget(m, 1, m); } else if (a === 'fallS') { b.st = 'idle'; damageBoss(999, b, true); } } },
  hint: b => b.stage >= 2 ? '提示：日蝕時火浪會一低一高：低的跳、高的站在地上別動；一隻倒下後要在 6 秒內打倒另一隻' : '提示：兩隻要一起磨血——一隻倒下 7 秒後會被救起來；日輪去程要跳、回程別跳'
};
})();
