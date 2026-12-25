// =====================================================================
// 主角：火柴人骨架動畫＋原神式固定普攻（四段連擊）
//
// 骨架：髖部是根，往上接軀幹→頭、肩→上臂→前臂→劍，往下接大腿→小腿
// 每根骨頭只記「一個角度」（0＝朝下、π/2＝朝前、π＝朝上、-π/2＝朝後）
// 一個「姿勢」就是所有骨頭角度的組合；動畫＝在幾個關鍵姿勢之間內插
// 節奏照動畫的「停頓→爆發」：預備動作慢、揮出去極快、收招停一下
// =====================================================================
const BONE = { th: 14, sh: 14, to: 20, ua: 12, fa: 12, sw: 48, hr: 6.5 };
const POSE_KEYS = ['hx', 'hy', 't', 'aU', 'aL', 'bU', 'bL', 'lT', 'lS', 'rT', 'rS', 'sw'];
const IDLE = { hx: 0, hy: -27, t: PI - .12, aU: .45, aL: 1.1, bU: -.25, bL: .15, lT: .25, lS: .05, rT: -.22, rS: -.08, sw: -.95 };
const pose = o => Object.assign({}, IDLE, o);
// 移動用的姿勢（普攻的姿勢在 controls.js）
const POSES = {
  jump: pose({ t: PI - .2, lT: .95, lS: .05, rT: -.3, rS: -1.0, aU: 1.1, aL: 1.7, bU: -.9, bL: -.5, sw: -2.3 }),
  fall: pose({ t: PI - .1, lT: .45, lS: .25, rT: -.2, rS: -.3, aU: 1.5, aL: 1.9, bU: -1.4, bL: -1.1, sw: -1.7 }),
  dash: pose({ hy: -21, t: PI - .95, lT: 1.0, lS: .35, rT: -1.0, rS: -1.65, aU: -1.25, aL: -1.45, bU: -1.0, bL: -1.3, sw: -1.62 }),
  hurt: pose({ t: PI + .35, aU: -.9, aL: -.5, bU: -1.3, bL: -.9, lT: .35, lS: .1, rT: -.1, rS: -.2, sw: -.4 }),
};
const wrapA = a => a - TAU * Math.round(a / TAU);
function lerpPose(a, b, k, shortest) {
  const o = {};
  for (const f of POSE_KEYS) o[f] = a[f] + (shortest && f !== 'hx' && f !== 'hy' ? wrapA(b[f] - a[f]) : b[f] - a[f]) * k;
  return o;
}
function runPose(ph, k) {
  const s = Math.sin(ph), leg = (q) => { const th = .75 * Math.sin(q) * k + .05; return [th, th - (.15 + .9 * Math.max(0, Math.cos(q))) * k]; };
  const [lT, lS] = leg(ph), [rT, rS] = leg(ph + PI);
  const bU = -.6 * s * k - .2;
  return { hx: 2 * k, hy: -27 + 2 * k * Math.abs(s), t: PI - .1 - .38 * k, aU: .2 + .15 * s * k, aL: .95, bU, bL: bU + .7, lT, lS, rT, rS, sw: -1.95 + .08 * s };
}
function skeleton(p, P0) {
  const f = p.face, bx = p.x + p.w / 2, by = p.y + p.h;
  const d = (a, L) => [f * Math.sin(a) * L, Math.cos(a) * L], add = (a, v) => [a[0] + v[0], a[1] + v[1]];
  const hip = [bx + f * P0.hx, by + P0.hy], neck = add(hip, d(P0.t, BONE.to)), head = add(neck, d(P0.t, BONE.hr + 2)), sh = add(hip, d(P0.t, BONE.to - (BONE.shd ?? 3)));   // shd：肩膀比脖子低多少（3D 模型會改這個）
  const aE = add(sh, d(P0.aU, BONE.ua)), aH = add(aE, d(P0.aL, BONE.fa)), tip = add(aH, d(P0.sw, BONE.sw));
  const bE = add(sh, d(P0.bU, BONE.ua)), bH = add(bE, d(P0.bL, BONE.fa));
  const lK = add(hip, d(P0.lT, BONE.th)), lF = add(lK, d(P0.lS, BONE.sh)), rK = add(hip, d(P0.rT, BONE.th)), rF = add(rK, d(P0.rS, BONE.sh));
  return { hip, neck, head, sh, aE, aH, tip, bE, bH, lK, lF, rK, rF };
}

// ---- 畫主角 ----
// part：'fx'＝只畫殘影和劍的殘光、'body'＝只畫人（js/telegraph.js 的半透明用：殘影不用跟著進離屏畫布，範圍可以小很多）
function drawPlayer(part) {
  const p = player, J = p.J; if (!J) return;
  const R3 = window.SPR && SPR.ready() ? SPR : window.M3D && M3D.ready() ? M3D : null;   // 有算好的圖片（js/sprites.js）或即時 3D 模型（js/model3d.js）就用，不然畫 2D 的人
  const use3D = !!R3;
  if (part !== 'body') drawPlayerFx(R3);
  if (part === 'fx') return;
  if (use3D && part === 'body') R3.draw(J, false);     // 只畫人的時候才要自己算這一幀要畫哪一張（不然 drawPlayerFx 已經算過）
  drawPlayerBody(J, R3, use3D);
}
function drawPlayerFx(R3) {
  const p = player, J = p.J, use3D = !!R3;
  drawTrails(false);
  if (use3D) R3.draw(J, false);
  // 衝刺和突刺時的殘像（角色色的剪影）：3D 模式是拍下那一幀的 3D 畫面染色
  for (const gh of p.ghosts) {
    const a = gh.life / .2 * .5;
    if (use3D && !gh.tried) { gh.tried = true; gh.snap = R3.snapshot(TH().main); }   // 新的殘影：拍下這一幀（最多差 1/120 秒）
    if (gh.snap && gh.snap.L) SPR.drawSnap(gh.snap, a);   // 精靈圖的殘影（面向左要翻轉）
    else if (gh.snap) { const a0 = g.globalAlpha; g.globalAlpha = a0 * a; g.drawImage(gh.snap.cv, gh.snap.x, gh.snap.y, gh.snap.w, gh.snap.h); g.globalAlpha = a0; }
    else { if (!gh.sil) gh.sil = silSnap(gh.J, TH().main); if (gh.sil) silDraw(gh.sil, a); }   // 2D 的人：出現時畫一次存起來（js/body.js）
  }
}
function drawPlayerBody(J, R3, use3D) {
  const p = player;
  if (p.inv > 0 && p.dashT <= 0 && Math.floor(p.inv * 20) % 2 === 0) return;   // 受傷無敵時閃爍
  if (!use3D) {                                        // 圍巾（3D 模型有自己的衣服，就不畫）
    g.strokeStyle = TH().scarf; g.lineWidth = 4; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); p.scarf.forEach((s, i) => { const x = s.x - p.face * i * 2.4, y = s.y + i * .9 + Math.sin(timer * 11 + i * .8) * 1.4; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke();
  }
  if (p.buffT > 0) {                                   // 奧義強化中：角色顏色的光暈
    const [hx, hy] = J.hip, ag = g.createRadialGradient(hx, hy - 10, 4, hx, hy - 10, 46 + Math.sin(timer * 9) * 4);
    ag.addColorStop(0, `rgba(${TH().main},.4)`); ag.addColorStop(1, `rgba(${TH().main},0)`); g.fillStyle = ag; g.fillRect(hx - 60, hy - 70, 120, 120);
  }
  if (use3D) {
    if (impactT > 0) { R3.tint('255,40,80', .85, -5); R3.tint('60,120,255', .85, 5); }   // 衝擊幀：紅藍錯位
    if (p.dodgeT > 0) { R3.blit(.45); R3.tint('190,235,255', .35); } else R3.blit(1);   // 無敵幀中：半透明＋淡藍
    if (TH().drawWeapon) TH().drawWeapon(J, '#f4f7ff');   // 2D 武器（例如弓）畫在 3D 角色上面
  } else {
    if (impactT > 0) { const o = 5; const Jr = {}, Jb = {}; for (const k in J) { Jr[k] = [J[k][0] - o, J[k][1]]; Jb[k] = [J[k][0] + o, J[k][1]]; }   // 衝擊幀：紅藍錯位
      silhouette(Jr, '255,40,80', .85); silhouette(Jb, '60,120,255', .85); }
    if (p.dodgeT > 0) { g.globalAlpha = .45; drawBody(J); g.globalAlpha = 1; silhouette(J, '190,235,255', .35); }   // 無敵幀中：身體半透明＋淡藍
    else drawBody(J);                                  // 畫成人（js/body.js）
  }
  // 第四段蓄力：劍尖越來越亮
  if (p.atk && AT(p.atk.id).charge) {
    const [c0, c1] = AT(p.atk.id).charge, k = clamp((p.atk.t - c0) / (c1 - c0), 0, 1) * (p.atk.t < c1 + .05 ? 1 : 0);
    if (k > 0) { const [tx, ty] = chargePt(J), gr = g.createRadialGradient(tx, ty, 0, tx, ty, 10 + 26 * k); gr.addColorStop(0, `rgba(255,255,255,${k})`); gr.addColorStop(.35, `rgba(${TH().main},${.8 * k})`); gr.addColorStop(1, `rgba(${TH().main},0)`); g.fillStyle = gr; g.fillRect(tx - 40, ty - 40, 80, 80); }
  }
}
// 劍的殘影：三層（外圈角色色 → 中間淡色 → 白色核心），發光層只畫外圈、而且畫得比較寬
function drawTrails(glow) {
  const p = player;
  for (const tr of p.trails) {
    const a = 1 - tr.age / .17; if (a <= 0 || tr.segs.length < 2) continue;
    const layers = glow ? [[`rgba(${TH().main},${a})`, -.15]] :
      [[`rgba(${TH().main},${a * .9})`, 0], [`rgba(${TH().main},${a * .5})`, .2], [`rgba(255,255,255,${a})`, .45]];
    for (const [col, shrink] of layers) {
      g.fillStyle = col; g.beginPath();
      tr.segs.forEach((s, i) => { const k = shrink + (1 - shrink) * (i / (tr.segs.length - 1)) * .3; const x = s[0] + (s[2] - s[0]) * k, y = s[1] + (s[3] - s[1]) * k; i ? g.lineTo(x, y) : g.moveTo(x, y); });
      for (let i = tr.segs.length - 1; i >= 0; i--) { const sg = tr.segs[i], ex = glow ? 1.08 : 1; g.lineTo(sg[0] + (sg[2] - sg[0]) * ex, sg[1] + (sg[3] - sg[1]) * ex); }
      g.closePath(); g.fill();
    }
  }
}
function stick(J, col, back, lw) {
  const L = (a, b, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); };
  const P = (pts, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke(); };
  g.lineCap = 'round'; g.lineJoin = 'round';
  P([J.sh, J.bE, J.bH], lw * .85, back); P([J.hip, J.rK, J.rF], lw, back);            // 後面的手腳顏色比較暗，看得出前後
  L(J.hip, J.neck, lw * 1.25, col);
  P([J.hip, J.lK, J.lF], lw, col);
  g.fillStyle = col; g.beginPath(); g.arc(J.head[0], J.head[1], BONE.hr, 0, 7); g.fill();
  P([J.sh, J.aE, J.aH], lw * .85, col);
  if (TH().drawWeapon) { TH().drawWeapon(J, col); return; }   // 角色自己的武器（例如弓）
  // 劍：細長的刀身
  const [hx, hy] = J.aH, [tx, ty] = J.tip, nx = (ty - hy) / BONE.sw, ny = -(tx - hx) / BONE.sw;
  g.fillStyle = col === '#f4f7ff' ? TH().blade : col; g.beginPath();
  g.moveTo(hx + nx * 2.2, hy + ny * 2.2); g.lineTo(tx, ty); g.lineTo(hx - nx * 2.2, hy - ny * 2.2); g.closePath(); g.fill();
  L([hx + nx * 5, hy + ny * 5], [hx - nx * 5, hy - ny * 5], 2.5, col);                  // 護手
}

const GRAV = 1900, RUN = 270, JUMP = 816, JUMP2 = 714, DASH = 720;   // 跳躍高度 ∝ 速度²：再高 ×1.25 → 速度 ×√1.25（約 1.118）
const BURST_INV = 1, BURST_END_INV = .4;   // 閃避、技能都沒有無敵了（要靠走位躲）；只有奧義有無敵
//   // BURST_END_INV：奧義動畫結束後再給 0.4 秒無敵（動畫中動不了，結束那一刻不能剛好被打）   // 無敵幀：閃避 0.3 秒（衝刺 0.2 秒＋0.1 緩衝）、技能 0.35 秒、奧義 1 秒（所有角色共用）
// 奧義的無敵幀（身體會變半透明淡藍）
function skillInv(t) { const p = player; if (p.dodgeT <= 0) p.dodged = true; p.dodgeT = Math.max(p.dodgeT, t); p.dodgeSrc = 'skill'; }   // dodgeSrc：無敵幀是閃避給的還是技能／奧義給的（劍鬼的血線只有閃避擋不掉）
const JUMP_CUT = 331, JUMP_MIN = .12;   // 放開跳鍵後速度上限；起跳後至少維持 0.12 秒才看放開（手機輕點也有正常高度）
function updatePlayer(dt) {
  const p = player;
  p.dashCd -= dt; p.atkCd -= dt; p.inv -= dt; p.hurtT -= dt; p.coyote -= dt; p.jumpBuf -= dt; p.dropT -= dt; p.jumpHold -= dt; p.dodgeT -= dt;
  if (pressed.jump) p.jumpBuf = .12;
  const C = TH();
  if (typeof DODGE !== 'undefined' && DODGE) { pressed.attack = false; keys.attack = false; }   // 躲避模式：沒有普攻（js/dodge.js）
  deflectTick(p, dt); if (pressed.attack) deflectPress(p);   // 黃光彈刀：按普攻的時間（js/deflect.js）
  grazeTick(p, dt);                                          // 擦彈：貼著攻擊邊緣躲過去
  if (C.update) C.update(dt);                            // 角色自己的每格更新（例如技能回充）
  const ov = !!(C.override && C.override(dt));
  if (p.burstLock && !ov && !(typeof cut !== 'undefined' && cut)) { skillInv(BURST_END_INV); p.burstLock = false; }   // 奧義的動畫（角色接管移動）結束了 → 再 0.4 秒無敵
  if (ov) { playerVisuals(dt); return; }   // 角色接管移動中（例如瞬移）：不受重力和操作影響

  if (p.dashT > 0 && p.jumpBuf > 0 && (p.ground || p.coyote > 0 || p.jumps > 0)) p.dashT = 0;   // 衝刺中按跳：直接取消衝刺起跳（以前會被吃掉）
  if (p.dashT > 0) {                                    // 衝刺中：直線移動、不受重力（沒有無敵：被打到一樣會痛）
    p.dashT -= dt; p.vx = p.face * DASH; p.vy = 0; p.atk = null;
    if (Math.random() < .7) parts.push({ x: p.x + p.w / 2, y: p.y + rand(8, p.h - 6), vx: -p.face * rand(40, 120), vy: rand(-20, 20), life: .3, max: .3, c: '170,210,255', r: rand(1.5, 3) });
  } else {
    let dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0), mag = 1;
    if (stickId !== null && Math.abs(stickX) > .22) { dir = Math.sign(stickX); mag = Math.min(1, .35 + (Math.abs(stickX) - .22) / .5); }   // 搖桿推越多跑越快
    if ((p.atk || p.guard) && p.ground) { p.vx *= Math.exp(-dt * 16); if (p.guard && dir) p.face = dir; }   // 地面普攻（或格擋）時站穩，不能邊跑邊砍（往前踏步另外算）；格擋時可以轉身（擋另一邊來的攻擊）
    else if (p.hurtT <= 0) {
      p.vx += (dir * RUN * (TH().speed || 1) * (p.dFast > 0 ? 1.6 : 1) * mag - p.vx) * Math.min(1, dt * (p.ground ? 22 : 10));   // 加速、減速有一點慣性；speed＝角色的移動速度倍率（重劍士比較慢）
      if (dir && !p.atk) p.face = dir;
    }
    // 跳躍：離開地面後 0.1 秒內還能跳（土狼時間），提早按也會記住 0.12 秒（緩衝）
    if (p.jumpBuf > 0 && (p.ground || p.coyote > 0)) { p.atk = null; p.vy = -JUMP; p.ground = false; p.coyote = 0; p.jumpBuf = 0; p.jumpHold = JUMP_MIN; p.airLift = true; SFX.jump(); dust(p.x + p.w / 2, p.y + p.h, 6); }
    else if (p.jumpBuf > 0 && p.jumps > 0) { p.atk = null; p.vy = -JUMP2; p.jumps--; p.jumpBuf = 0; p.jumpHold = JUMP_MIN; p.airLift = true; SFX.jump(); ring(p.x + p.w / 2, p.y + p.h, '200,225,255'); }
    if (!keys.jump && p.jumpHold <= 0 && p.vy < -JUMP_CUT) p.vy = -JUMP_CUT;   // 放開跳鍵就跳比較低（但起跳那 0.12 秒內不算）
    if (airHang(p)) p.vy = 0; else p.vy += GRAV * dt;   // 空戰關卡：空中揮劍的一瞬間停在空中
    updateAir(p, dt);                                    // 空戰關卡：上升氣流
    if (pressed.dash && p.dashCd <= 0) { p.atk = null; p.dashT = .2; p.dashCd = .55; SFX.dash(); }   // 閃避＝快速位移，沒有無敵（使用者：閃避不要無敵）
    if (pressed.skill && p.mp >= 100 && !['dead', 'intro'].includes(boss.st)) { skillInv(BURST_INV); p.burstLock = true; if (TH().burst() === 'cut') return; }   // 奧義：每個角色在自己的檔案裡定義
    if (!p.atk && pressed.attack && p.atkCd <= 0 && !C.noAtk) startAtk(p.ground ? 'n1' : 'air');   // 地面從第一段開始；空中是空中斬（noAtk：沒有普攻的角色，攻擊鍵由角色自己處理）
  }
  updateAttack(dt);
  const prevB = p.y + p.h;
  p.x += p.vx * dt; p.y += p.vy * dt;
  p.x = clamp(p.x, 8, VW - 8 - p.w);
  const wasGround = p.ground;
  let land = null;
  if (p.y + p.h >= GROUND) land = GROUND;
  else if (p.vy >= 0 && p.dropT <= 0) for (const pl of PLATS)        // 樓層只從上面落下才站得住
    if (p.x + p.w > pl.x + 4 && p.x < pl.x + pl.w - 4 && prevB <= pl.y + 1 && p.y + p.h >= pl.y) { land = pl.y; p.onPlat = pl; break; }
  if (land !== null) { if (land === GROUND) p.onPlat = null; p.y = land - p.h; p.vy = 0; p.ground = true; p.jumps = 1; p.airLift = true; p.bounces = 0; p.hangs = 0; if (!wasGround) dust(p.x + p.w / 2, land, 4); }
  else { if (wasGround) p.coyote = .1; p.ground = false; p.onPlat = null; }

  playerVisuals(dt);
}
// =====================================================================
// 空戰（關卡設定 air，例如第 3 關雷鷹：沒有平台，改用這些方法在空中打）
//   bounce：在空中砍中敵人 → 往上彈、補回二段跳（每次落地前最多 3 次；同一刀只彈一次）
//   hang：空中揮劍的前 0.16 秒停在空中（往上衝的時候不會被打斷；每次落地前最多 3 次）
//   updrafts：地上定時冒出上升氣流（先在地上捲起風的預兆），站進去會被吹上去、在頂端飄著
// 狀態都存在 player 身上（重新開始自動清掉，錄影工具存檔／讀檔也會一起存）
// =====================================================================
const AIR_BOUNCE = 560, AIR_MAXB = 3, AIR_HANG = .16, AIR_MAXH = 3;
function airBounce(atk) {
  const p = player, A = LEVEL.air;
  if (!A || !A.bounce || p.ground || atk.bounced || (p.bounces || 0) >= AIR_MAXB) return;
  atk.bounced = true; p.bounces = (p.bounces || 0) + 1;
  p.vy = Math.min(p.vy, -AIR_BOUNCE); p.jumps = 1;
  ring(p.x + p.w / 2, p.y + p.h, '200,235,255');
}
function airHang(p) {
  const A = LEVEL.air, k = p.atk;
  if (!A || !A.hang || !k || p.ground || k.id === 'cast') return false;
  if (k.hang === undefined) { k.hang = p.vy > -120 && (p.hangs || 0) < AIR_MAXH; if (k.hang) p.hangs = (p.hangs || 0) + 1; }   // 快到最高點或在往下掉才停（往上衝的時候不打斷）
  return k.hang && k.t < AIR_HANG;
}
function updateAir(p, dt) {
  const U = LEVEL.air && LEVEL.air.updrafts; if (!U) return;
  const E = p.airEnv || (p.airEnv = { t: U.first, cols: [] });
  E.t -= dt;
  if (E.t <= 0) {                                        // 換一批氣流：從幾個位置裡挑 n 個（不挑上一批用過的）
    E.t = U.every;
    const old = E.cols.map(c => c.x), pool = U.xs.filter(x => !old.includes(x));
    E.cols = [];
    for (let i = 0; i < U.n && pool.length; i++) { const k = Math.floor(Math.random() * pool.length); E.cols.push({ x: pool.splice(k, 1)[0], t: 0 }); }
  }
  const cx = p.x + p.w / 2;
  for (const c of E.cols) {
    c.t += dt;
    const on = c.t > U.warn && c.t < U.warn + U.life;
    if (!on || Math.abs(cx - c.x) > U.w / 2 || p.dashT > 0) continue;
    const lift = clamp((p.y - U.top) / 140, 0, 1);       // 越接近頂端吹越小 → 在頂端附近飄著
    const cap = -520 * lift - 40;                       // 往上吹到這個速度為止（本來就往上衝得更快就不管，例如剛起跳）
    if (p.vy > cap) p.vy = Math.max(p.vy - (GRAV + 1500 * lift) * dt, cap);
    if (p.vy > 60) p.vy = 60;                            // 在氣流裡往下掉得很慢
    if (!c.used) { c.used = true; p.jumps = 1; }          // 進氣流補回二段跳（每道氣流一次）
    p.ground = false;
  }
}
function drawAir() {                                     // 畫上升氣流（在角色後面）
  const U = LEVEL.air && LEVEL.air.updrafts, E = player && player.airEnv; if (!U || !E) return;
  for (const c of E.cols) {
    const w = U.w;
    if (c.t < U.warn) {                                  // 預兆：地上捲起一圈風、往上冒幾道細線
      const k = c.t / U.warn;
      g.strokeStyle = `rgba(200,235,255,${.25 + .45 * k})`; g.lineWidth = 2;
      for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(c.x, GROUND - 6 - i * 10 * k, w * (.25 + .2 * i) * (.6 + .4 * k), 5 + i * 2, 0, timer * 6 + i, timer * 6 + i + 4.2); g.stroke(); }
      if (Math.random() < .5) parts.push({ x: c.x + rand(-w / 3, w / 3), y: GROUND - 4, vx: rand(-20, 20), vy: rand(-260, -160) * k, life: .4, max: .4, c: '200,235,255', r: rand(1, 2) });
      continue;
    }
    const left = U.warn + U.life - c.t; if (left <= 0) continue;
    const a = Math.min(1, (c.t - U.warn) / .2, left / .4);
    const gr = g.createLinearGradient(0, U.top - 80, 0, GROUND);
    gr.addColorStop(0, 'rgba(190,230,255,0)'); gr.addColorStop(.35, `rgba(190,230,255,${.13 * a})`); gr.addColorStop(1, `rgba(190,230,255,${.22 * a})`);
    g.fillStyle = gr; g.fillRect(c.x - w / 2, U.top - 80, w, GROUND - U.top + 80);
    g.strokeStyle = `rgba(225,245,255,${.55 * a})`; g.lineWidth = 2;   // 往上飄的風線
    for (let i = 0; i < 6; i++) {
      const ph = (timer * 1.6 + i / 6) % 1, y = GROUND - ph * (GROUND - U.top + 40), x = c.x + Math.sin(timer * 3 + i * 2.1) * w * .32;
      g.globalAlpha = Math.sin(ph * PI); g.beginPath(); g.moveTo(x, y + 26); g.quadraticCurveTo(x + 6, y + 12, x, y); g.stroke();
    }
    g.globalAlpha = 1;
  }
}
function playerVisuals(dt) {
  const p = player;
  // 選這一格要用的姿勢：普攻照關鍵影格；其他狀態用平滑過渡
  let target;
  if (p.atk) target = atkPose(p.atk);
  else if (p.guard) target = POSES[TH().guardPose];       // 格擋中（重劍士）
  else if (p.dashT > 0 || p.sdash) target = POSES.dash;
  else if (p.hurtT > 0) target = POSES.hurt;
  else if (!p.ground) target = p.vy < 0 ? POSES.jump : POSES.fall;
  else if (Math.abs(p.vx) > 30) { p.runPh += dt * Math.abs(p.vx) / 21; target = runPose(p.runPh, Math.min(1, Math.abs(p.vx) / RUN)); }
  else { target = Object.assign({}, IDLE); target.hy += Math.sin(timer * 2.5) * .7; }
  p.pose = p.atk ? target : lerpPose(p.pose, target, 1 - Math.exp(-dt * 26), true);
  p.J = skeleton(p, p.pose);
  // 圍巾：記下脖子最近的位置，畫成飄在後面的布
  p.scarf.unshift({ x: p.J.neck[0], y: p.J.neck[1] + 2 }); if (p.scarf.length > 11) p.scarf.pop();
  // 殘像、劍的殘影隨時間消失
  if (p.dashT > 0 || p.sdash || (p.atk && p.atk.id === 'n4' && p.atk.t > .26 && p.atk.t < .38)) { p.ghostT -= dt; if (p.ghostT <= 0) { p.ghostT = .022; p.ghosts.push({ J: p.J, life: .2 }); } }
  for (const gh of p.ghosts) { gh.life -= dt; if (gh.life <= 0) { if (gh.snap) (gh.snap.L ? SPR : window.M3D)?.release(gh.snap); if (gh.sil) silRelease(gh.sil); } }
  p.ghosts = p.ghosts.filter(gh => gh.life > 0);
  for (const tr of p.trails) tr.age += dt; p.trails = p.trails.filter(tr => tr.age < .17);
}

// ---- 擦彈：攻擊從身邊很近的地方過去、但沒打到 ----
// Boss 檔案判定打到主角時用 hitBox()／nearD()：沒打到、但只差 GRAZE.pad 以內 → 記下來；0.22 秒內沒被打到才算擦彈成功
// 要在移動中（跑、跳、閃避）才算：站著不動貼著攻擊不算。成功後 0.7 秒內不會再算一次
const GRAZE = { pad: 36, wait: .22, cd: .7 };
function nearMiss() {
  const p = player;
  if (!p || state !== 'play' || p.inv > 0 || p.grazeT > 0 || p.grazeCd > 0) return;
  if (p.ground && Math.abs(p.vx) < 80 && p.dashT <= 0) return;
  p.grazeT = GRAZE.wait; p.grazeH = hitsTaken;
}
function grazeTick(p, dt) {
  p.grazeCd = (p.grazeCd || 0) - dt;
  if (p.grazeT > 0) { p.grazeT -= dt; if (p.grazeT <= 0 && hitsTaken === p.grazeH) grazeHit(); }
}
function grazeHit() {                                       // 擦彈成功（劍鬼的血線也會直接呼叫）
  const p = player; if (!p || p.grazeCd > 0) return;
  p.grazeCd = GRAZE.cd;
  if (typeof DODGE !== 'undefined' && DODGE) { dodgeGraze(); return; }   // 躲避模式：擦彈讓 Boss 減血更快（js/dodge.js）
  if (TH().onGraze && state === 'play') TH().onGraze();
}
// 判定主角有沒有被打到（方框）：沒打到但很近 → 擦彈
function hitBox(a, b) {
  if (overlap(a, b)) return true;
  if (a === player && a.x < b.x + b.w + GRAZE.pad && a.x + a.w > b.x - GRAZE.pad && a.y < b.y + b.h + GRAZE.pad && a.y + a.h > b.y - GRAZE.pad) nearMiss();
  return false;
}
// 判定主角有沒有被打到（距離 d、半徑 r）：沒打到但很近 → 擦彈
function nearD(d, r) { if (d <= r) return true; if (d <= r + GRAZE.pad) nearMiss(); return false; }
function hurtPlayer(dmg, fromX) {
  const p = player;
  if (state !== 'play') return;
  if (tryDeflect(dmg, fromX)) return;                    // 黃光彈刀成功：不扣血（js/deflect.js）
  if (p.dodgeT > 0) return;                              // 奧義的無敵中：不受傷
  if (p.inv > 0) return;
  if (TH().onHurt && TH().onHurt(dmg, fromX)) return;   // 角色自己擋下來了（例如重劍士的格擋）
  const armor = p.atk && AT(p.atk.id).armor;            // 霸體：出招中被打到照樣扣血，但招式不會被打斷、不會被擊退
  p.hp -= dmg; hitsTaken++; p.inv = 1.4;
  if (!armor) { p.hurtT = .25; p.atk = null; p.vx = (p.x + p.w / 2 < fromX ? -1 : 1) * 380; p.vy = -380; p.ground = false; }
  hitstop = .12; shake = Math.max(shake, 10); flash = .25; SFX.hurt();
  shatter(p.x + p.w / 2, p.y + p.h / 2, 10, '255,120,140');
  if (p.hp <= 0) { state = 'lose'; slowmo = .3; endAt = performance.now(); }
}

