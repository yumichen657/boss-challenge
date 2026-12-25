// =====================================================================
// 躲避模式（2026-12-25 使用者：「把遊戲變成專心躲的遊戲，角色技能改成幫助躲避，Boss 隨時間自動減血」）
//
// 規則：
//   ・沒有普攻、沒有黃光彈刀：只有移動、跳、閃避、技能（E）、奧義（Q）。
//   ・Boss 的血量照時間自己減：撐過 LEVEL.surv 秒（沒寫就照難度：一般 90、極難 120、最終關 140）就贏。
//     Boss 無敵中（例如鵺的黑雲、劍鬼的天斬）血不會減。
//   ・擦彈：Boss 立刻少「1.5 秒」份的血；奧義充能也只靠擦彈（每次 +14）和時間（每秒 +1）。
//   ・Boss 放出來的「可以打的東西」（燈籠、骨堆、蛛網、木偶、硯台…）改成用閃避穿過去打（每次閃避打 1 下）。
//   ・每個角色的技能（E）改成幫助躲避的技能（下面的 SKILLS）；原本擦彈／彈刀傷害 Boss 的特殊機制關掉。
// 想回到原本的打鬥版：把 DODGE 改成 false。
// =====================================================================
const DODGE = true;
const DODGE_GRAZE_SEC = 1.5, DODGE_MP = { graze: 14, perSec: 1 };

// 每一關要撐幾秒
function survTime() {
  if (LEVEL.surv) return LEVEL.surv;
  if (LEVEL.theme === 'thunder') return 140;          // 最終關
  return LEVEL.tier === 'extreme' ? 120 : 90;
}

// Boss 照時間減血：frac＝這一下要減掉最大血量的幾分之幾。走 Boss 檔案的 onDamage／onLethal（換階段、暴走、倒下都照常）
function drainBoss(frac) {
  const b = boss;
  if (!b || state !== 'play' || b.st === 'dead') return;
  if (BD.immune && BD.immune(b)) return;
  if (BD.drain) { if (BD.drain(b, frac)) dodgeWin(); return; }   // 特殊的 Boss（例如日月雙子：兩隻一起減）
  b.hp -= b.maxHp * frac;
  if (BD.onDamage) BD.onDamage(b);
  if (b.hp <= 0 && BD.onLethal && BD.onLethal(b)) { b.hp = 0; return; }
  if (b.hp <= 0) dodgeWin();
}
function dodgeWin() {
  const b = boss;
  b.hp = 0; setBoss('dead', 3); state = 'win'; slowmo = .25; endAt = performance.now(); shake = 18; SFX.win();
  recordWin();
  for (let i = 0; i < 60; i++) shatter(b.x + rand(0, b.w), b.y + rand(0, b.h), 1);
}
function dodgeTick(dt) {                               // 每一格（主迴圈和錄影工具都會呼叫）
  const p = player; if (!p || state !== 'play') return;
  drainBoss(dt / survTime());
  if (!(p.burstLock)) p.mp = Math.min(100, p.mp + DODGE_MP.perSec * dt);
  dodgeTargets(p);
}
function dodgeGraze() {                                // 擦彈成功
  const p = player; if (!p || state !== 'play') return;
  drainBoss(DODGE_GRAZE_SEC / survTime());
  p.mp = Math.min(100, p.mp + DODGE_MP.graze);
  texts.push({ x: p.x + p.w / 2, y: p.y - 14, t: .7, m: .7, s: '擦', col: '255,214,107' });
}
// 閃避穿過「可以打的東西」：每次閃避每個東西打 1 下
function dodgeTargets(p) {
  if (p.dashT <= 0) { p.dHit = null; return; }
  if (!BD.targets) return;
  p.dHit = p.dHit || [];
  for (const t of BD.targets()) {
    if (t === boss || (t.maxHp || 0) >= 40 || p.dHit.includes(t) || !overlap(p, t)) continue;   // 雙子的另一隻這種大的不算
    p.dHit.push(t);
    t.hp -= 1; t.flash = .1; shake = Math.max(shake, 3); SFX.hit();
    shatter(t.x + t.w / 2, t.y + t.h / 2, 5);
    if (t.hp <= 0 && BD.targetDown) BD.targetDown(t);
  }
}
function survLeft() {                                  // 介面用：大約還要撐幾秒
  const b = boss; if (!b || b.maxHp <= 0) return 0;
  if (BD.survLeft) return BD.survLeft(b, survTime());
  return Math.max(0, b.hp / b.maxHp * survTime());
}

// =====================================================================
// 技能（E）：每個角色一個幫助躲避的技能。都是一按就放（不用瞄準）、有次數（cap）和回充時間（cd）。
// 沒有無敵（照使用者的規則）；岩鐵的鐵壁是「擋下一次攻擊」。
// =====================================================================
const dirOf = p => { let d = (keys.right ? 1 : 0) - (keys.left ? 1 : 0); if (stickId !== null && Math.abs(stickX) > .22) d = Math.sign(stickX); return d || p.face; };
const use = p => { p.charges--; };
const pc = p => [p.x + p.w / 2, p.y + p.h / 2];
const SKILLS = {
  yuan: { name: '瞬步', desc: '往你推的方向（沒推就往前）瞬間移動 260', cap: 2, cd: 5,
    cast(p) { const [x0, y0] = pc(p), d = dirOf(p); p.x = clamp(p.x + d * 260, 8, VW - 8 - p.w); p.face = d; p.dashT = 0;
      for (let i = 0; i < 6; i++) p.ghosts.push({ J: p.J, life: .2 - i * .02 }); pFlare(x0, y0, 90, TH().main, .25); pFlare(p.x + p.w / 2, y0, 120, TH().main, .3); SFX.blink(); } },
  lan: { name: '風之眼', desc: 'Boss 和牠的攻擊 2.5 秒變慢到 45%', cap: 1, cd: 14,
    cast(p) { enemySlowT = 2.5; enemySlowK = .45; p.dSlowFx = 2.5; pRing(...pc(p), TH().main); SFX.blink(); } },
  iron: { name: '鐵壁', desc: '3 秒內擋下一次攻擊', cap: 1, cd: 15,
    cast(p) { p.dShield = 3; pRing(...pc(p), '250,204,21'); SFX.ready(); } },
  fei: { name: '撐竿跳', desc: '用長槍撐地往上跳很高（大約一般跳的兩倍），還補回二段跳', cap: 2, cd: 6,
    cast(p) { p.vy = -1180; p.ground = false; p.jumps = 1; p.dashT = 0; p.airLift = true; p.jumpHold = .3; dust(p.x + p.w / 2, p.y + p.h, 10); ring(p.x + p.w / 2, p.y + p.h, TH().main); SFX.jump(); } },
  zhi: { name: '回春', desc: '回 2 格血', cap: 1, cd: 20,
    cast(p) { const h = Math.min(2, p.maxHp - p.hp); p.hp += h; texts.push({ x: p.x + p.w / 2, y: p.y - 16, t: 1, m: 1, s: '+' + h, col: '134,239,172', big: true }); pRing(...pc(p), '134,239,172'); SFX.ready(); } },
  yan: { name: '影步', desc: '2.5 秒內閃避不用冷卻（可以一直連續閃避）', cap: 1, cd: 12,
    cast(p) { p.dFreeDash = 2.5; p.dashCd = 0; pRing(...pc(p), TH().main); SFX.blink(); } },
  cang: { name: '鎖鉤', desc: '鎖鐮勾住上方，把自己拉到高處停 0.6 秒再落下', cap: 2, cd: 8,
    cast(p) { p.dHook = { t: 0, y0: p.y, y1: Math.max(150, GROUND - 330 - p.h), x: p.x + p.w / 2 }; p.dashT = 0; p.vx = 0; SFX.dash(); } },
  feng: { name: '乘風', desc: '3 秒內往下掉很慢、空中可以再多跳兩次', cap: 1, cd: 10,
    cast(p) { p.dGlide = 3; p.dAirJ = 2; pRing(...pc(p), TH().main); SFX.blink(); } },
  ling: { name: '定身符', desc: 'Boss 和牠的攻擊停住 1.2 秒', cap: 1, cd: 16,
    cast(p) { enemySlowT = 1.2; enemySlowK = 0; p.dSlowFx = 1.2; pFlare(...pc(p), 160, TH().main, .35); SFX.slam(); } },
  lie: { name: '疾風', desc: '3 秒內移動速度 ×1.6', cap: 1, cd: 11,
    cast(p) { p.dFast = 3; pRing(...pc(p), TH().main); SFX.dash(); } },
  mei: { name: '冥渡', desc: '瞬間移動到 Boss 另一邊的對稱位置', cap: 2, cd: 7,
    cast(p) { const [x0, y0] = pc(p), bc = boss ? boss.x + boss.w / 2 : VW / 2; let nx = 2 * bc - x0;
      if (Math.abs(nx - x0) < 120) nx = x0 + (x0 < bc ? 1 : -1) * 260;
      p.x = clamp(nx - p.w / 2, 8, VW - 8 - p.w); p.face = x0 < bc ? -1 : 1; p.dashT = 0;
      pFlare(x0, y0, 110, TH().main, .3); pFlare(p.x + p.w / 2, y0, 130, TH().main, .3); SFX.blink(); } }
};

// 套到每個角色身上：換掉技能、關掉擦彈／彈刀的傷害機制；原本的 update 照跑（動畫、奧義需要），但不讓它動到技能次數
function applyDodge(id) {
  const C = CHARACTERS[id], S = SKILLS[id]; if (!C || !S) return;
  const up = C.update, init = C.init, dw = C.drawWorld, ov = C.override, hurt = C.onHurt;
  C.skill = { cap: S.cap, cd: S.cd, instant: true, range: 0, ahead: 0, name: S.name,
    cast() { const p = player; if (p.charges <= 0 || state !== 'play') return; use(p); S.cast(p); } };
  C.skillName = S.name; C.desc = `技能「${S.name}」：${S.desc}`;
  C.onGraze = null; C.onDeflect = null; C.noAtk = true; C.dmgMul = null;
  C.init = p => { init && init(p); p.dShield = 0; p.dFreeDash = 0; p.dHook = null; p.dGlide = 0; p.dAirJ = 0; p.dFast = 0; p.dSlowFx = 0; };
  C.update = dt => {
    const p = player, c = p.charges, ct = p.chargeT;
    up && up(dt);
    p.charges = c; p.chargeT = ct;                     // 原本角色的技能回充不算
    if (p.charges < S.cap) { p.chargeT += dt; if (p.chargeT >= S.cd) { p.charges++; p.chargeT = 0; SFX.ready(); } } else p.chargeT = 0;
    p.dShield = Math.max(0, (p.dShield || 0) - dt); p.dFast = Math.max(0, (p.dFast || 0) - dt); p.dSlowFx = Math.max(0, (p.dSlowFx || 0) - dt);
    if (p.dFreeDash > 0) { p.dFreeDash -= dt; if (p.dashT <= 0) p.dashCd = Math.min(p.dashCd, .12); }
    if (p.dGlide > 0) { p.dGlide -= dt; if (!p.ground && p.vy > 160) p.vy = 160; if (p.ground) p.dAirJ = 2; if (!p.ground && p.jumps <= 0 && p.dAirJ > 0 && pressed.jump) { p.jumps = 1; p.dAirJ--; } }
  };
  C.override = dt => {
    const p = player;
    if (p.dHook) {                                       // 鎖鉤：0.22 秒拉上去 → 停 0.6 秒 → 放開
      const H = p.dHook; H.t += dt;
      if (H.t < .22) { const k = H.t / .22; p.y = H.y0 + (H.y1 - H.y0) * (1 - (1 - k) * (1 - k)); p.vy = 0; }
      else if (H.t < .82) { p.y = H.y1; p.vy = 0; const d = (keys.right ? 1 : 0) - (keys.left ? 1 : 0); if (d) { p.face = d; p.x = clamp(p.x + d * 120 * dt, 8, VW - 8 - p.w); } }
      else { p.dHook = null; p.ground = false; p.jumps = 1; p.vy = 0; return false; }
      p.ground = false; playerVisuals(dt); return true;
    }
    return !!(ov && ov(dt));
  };
  C.onHurt = (dmg, fromX) => {
    const p = player;
    if (p.dShield > 0) {                                 // 鐵壁擋下來
      p.dShield = 0; p.inv = Math.max(p.inv, .5); shake = Math.max(shake, 8); SFX.slam();
      pFlare(p.x + p.w / 2, p.y + p.h / 2, 140, '250,204,21', .3); for (let i = 0; i < 3; i++) ring(p.x + p.w / 2, p.y + p.h / 2, '250,204,21', i * .06);
      texts.push({ x: p.x + p.w / 2, y: p.y - 18, t: .9, m: .9, s: '擋！', col: '250,204,21', big: true });
      return true;
    }
    return !!(hurt && hurt(dmg, fromX));
  };
  C.drawWorld = () => {
    dw && dw();
    const p = player, x = p.x + p.w / 2, y = p.y + p.h / 2;
    if (p.dShield > 0) { g.strokeStyle = `rgba(250,204,21,${.5 + .3 * Math.sin(timer * 12)})`; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 40, 0, TAU); g.stroke(); }
    if (p.dHook) { g.strokeStyle = `rgba(${TH().main},.9)`; g.lineWidth = 2; g.beginPath(); g.moveTo(x, p.y + 6); g.lineTo(p.dHook.x, 60); g.stroke(); }
    if (p.dFast > 0 || p.dFreeDash > 0 || p.dGlide > 0) { g.strokeStyle = `rgba(${TH().main},.5)`; g.lineWidth = 2; for (let i = 0; i < 3; i++) { const a = timer * 8 + i * 2.1; g.beginPath(); g.arc(x, y, 30 + i * 4, a, a + 1.2); g.stroke(); } }
  };
}
for (const id in SKILLS) applyDodge(id);
