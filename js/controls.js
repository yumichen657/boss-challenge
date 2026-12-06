// =====================================================================
// 操作：鍵盤、搖桿、按鈕、普攻連段、技能瞄準
// 搖桿和所有按鈕的處理、普攻四段的資料和流程、技能的「長按拖動瞄準」都在這個檔案
// =====================================================================
// ---------------------------------------------------------------------
// 輸入：鍵盤＋觸控按鈕（支援多指同時按）
// ---------------------------------------------------------------------
const keys = { left: false, right: false, jump: false, down: false, attack: false, dash: false, skill: false, eskill: false };
const pressed = {};                                  // 這一格「剛按下」
// 電腦：A D 移動、空白跳、滑鼠左鍵攻擊、右鍵閃避、E 技能、Q 奧義（keys 裡的 'skill' 是奧義）
// J／K／Shift 留著當沒有滑鼠（觸控板）時的備用鍵
const KEYMAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  Space: 'jump', ArrowUp: 'jump', KeyW: 'jump', ArrowDown: 'down', KeyS: 'down', KeyQ: 'skill', KeyJ: 'attack', KeyK: 'dash', ShiftLeft: 'dash', ShiftRight: 'dash' };
function press(k) { if (!keys[k]) pressed[k] = true; keys[k] = true; audioInit(); if (canRestart()) startGame(); }
function canRestart() { return state === 'title' || ((state === 'win' || state === 'lose') && performance.now() - endAt > 1800); }
function release(k) { keys[k] = false; }
addEventListener('keydown', e => { if (charOpen) { if (e.code === 'Escape') openChars(false); const d = /^Digit([1-9])$/.exec(e.code); if (d && Object.keys(CHARACTERS)[d[1] - 1]) { pickChar(Object.keys(CHARACTERS)[d[1] - 1]); openChars(false); } return; } if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) togglePause(); return; } if (paused) return; if (e.code === 'KeyE') { e.preventDefault(); if (!e.repeat) beginAim('key'); return; } const dg = /^Digit([1-9])$/.exec(e.code); if (dg) { const id = Object.keys(CHARACTERS)[dg[1] - 1]; if (id && canRestart()) { pickChar(id); audioInit(); } return; } const k = KEYMAP[e.code]; if (k) { e.preventDefault(); if (!e.repeat) press(k); } else if (canRestart() && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && e.code !== 'Tab') { audioInit(); startGame(); } });   // 標題／結算畫面：任意鍵開始
addEventListener('keyup', e => { if (e.code === 'KeyE') { releaseAim(); return; } const k = KEYMAP[e.code]; if (k) release(k); });
document.querySelectorAll('.b').forEach(b => {
  const k = b.dataset.k; if (!k) return;
  b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('on'); press(k); });
  const up = () => { b.classList.remove('on'); release(k); };
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
});
cv.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; audioInit(); if (canRestart() && !charOpen) startGame(); });   // 手機：點畫面開始
// 滑鼠：左鍵攻擊、右鍵閃避（標題／結算畫面點一下就開始）
let lastTouch = 0; addEventListener('touchstart', () => { lastTouch = performance.now(); }, { passive: true });
const MOUSE_K = { 0: 'attack', 2: 'dash' };
cv.addEventListener('mousedown', e => {
  if (performance.now() - lastTouch < 800) return;           // 手機點擊後瀏覽器補發的假滑鼠事件
  e.preventDefault(); audioInit();
  if (canRestart()) { if (!charOpen && e.button === 0) startGame(); return; }
  const k = MOUSE_K[e.button]; if (k && !paused) press(k);
});
addEventListener('mouseup', e => { const k = MOUSE_K[e.button]; if (k) release(k); });
addEventListener('contextmenu', e => e.preventDefault());   // 右鍵是閃避：不要跳出選單

// ---- 左右搖桿：按下的位置就是搖桿中心，手指往左右推多遠就跑多快 ----
const zone = document.getElementById('stickZone'), sBase = document.getElementById('stickBase'), sKnob = document.getElementById('stickKnob');
let stickId = null, stickX = 0, stickY = 0, stickCX = 0, stickCY = 0;   // stickY：上下（一般移動不用；玄燕的影閃可以 360 度）
const BTN_SCALE = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--bs')) || 1;   // 按鈕大小倍率（css/style.css 的 --bs）
const STICK_R = 52 * BTN_SCALE;                          // 搖桿能推多遠（跟著搖桿一起放大）
zone.addEventListener('pointerdown', e => {
  e.preventDefault(); audioInit(); if (canRestart()) startGame();
  if (stickId !== null) return;
  stickId = e.pointerId; zone.setPointerCapture(e.pointerId);
  const r = zone.getBoundingClientRect();
  const m = 70 * BTN_SCALE; stickCX = clamp(e.clientX - r.left, m, r.width - 40); stickCY = clamp(e.clientY - r.top, m, r.height - m);   // 搖桿不超出畫面
  sBase.style.left = stickCX + 'px'; sBase.style.top = stickCY + 'px'; sBase.classList.add('active');
  moveStick(e);
});
function moveStick(e) {
  if (e.pointerId !== stickId) return;
  const r = zone.getBoundingClientRect();
  const dx = clamp(e.clientX - r.left - stickCX, -STICK_R, STICK_R), dy0 = clamp(e.clientY - r.top - stickCY, -STICK_R, STICK_R);
  const free = !!(window.player && TH().specialDash && TH().specialDash()), dy = dy0 * (free ? 1 : .25);   // 有影閃時搖桿可以上下推（看得出往哪個方向衝）
  sKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  stickX = dx / STICK_R; stickY = dy0 / STICK_R;
  keys.left = stickX < -.22; keys.right = stickX > .22;
}
function endStick(e) {
  if (e.pointerId !== stickId) return;
  stickId = null; stickX = 0; stickY = 0; keys.left = keys.right = false;
  sKnob.style.transform = ''; sBase.style.left = ''; sBase.style.top = ''; sBase.classList.remove('active');
}
zone.addEventListener('pointermove', moveStick);
zone.addEventListener('pointerup', endStick); zone.addEventListener('pointercancel', endStick); zone.addEventListener('lostpointercapture', endStick);

// ---- 全螢幕：手機第一次點畫面時自動進入，並鎖定橫向（iPhone 的 Safari 不支援，要用「加入主畫面」） ----
const fsBtn = document.getElementById('fsBtn');
if (document.fullscreenEnabled || document.webkitFullscreenEnabled) fsBtn.classList.add('can');
function goFullscreen() {
  if (!isTouch || document.fullscreenElement || document.webkitFullscreenElement) return;
  const el = document.documentElement, req = el.requestFullscreen || el.webkitRequestFullscreen;
  if (!req) return;
  try { const pr = req.call(el, { navigationUI: 'hide' }); if (pr && pr.then) pr.then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {}); } catch (e) {}
}
fsBtn.addEventListener('pointerdown', e => {
  e.preventDefault(); e.stopPropagation();
  if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen)?.call(document); else goFullscreen();
});
document.addEventListener('fullscreenchange', () => setTimeout(() => { fit(); measureBtns(); }, 80));
document.addEventListener('webkitfullscreenchange', () => setTimeout(() => { fit(); measureBtns(); }, 80));   // iPad 的 Safari
// iPhone 的 Safari 不理會 user-scalable=no：兩根手指同時按（搖桿＋按鈕）會整頁縮放，雙擊也會放大 → 擋掉
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, e => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', e => { if (!e.target.closest('.pm-panel, #charCards, #benchBox')) e.preventDefault(); }, { passive: false });   // 暫停選單、角色列表可以捲動，其他地方不行
document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });


// ---------------------------------------------------------------------
// 普攻：火柴人的攻擊姿勢（骨架和移動姿勢在 player.js）
// ---------------------------------------------------------------------
Object.assign(POSES, {
  // 第一段：舉劍過頭 → 往前斜劈（劍從後上方繞過頭頂，所以角度要減一圈 2π）
  n1a: pose({ hx: -3, t: PI + .18, aU: -1.7, aL: -2.1, sw: -2.4, bU: .9, bL: 1.4, lT: .5, lS: .2, rT: -.45, rS: -.25 }),
  n1b: pose({ hx: 8, hy: -23, t: PI - .5, aU: 1.75 - TAU, aL: 1.6 - TAU, sw: 1.2 - TAU, bU: -1.2, bL: -1.0, lT: .95, lS: .4, rT: -.75, rS: -.45 }),
  n1c: pose({ hx: 7, hy: -24, t: PI - .42, aU: 1.55 - TAU, aL: 1.35 - TAU, sw: .9 - TAU, bU: -1.0, bL: -.8, lT: .85, lS: .35, rT: -.7, rS: -.4 }),
  // 第二段：蹲低 → 由下往上挑
  n2a: pose({ hx: 2, hy: -19, t: PI - .65, aU: .15, aL: -.1, sw: -.6, bU: -.6, bL: -.3, lT: 1.05, lS: .1, rT: -.85, rS: -1.35 }),
  n2b: pose({ hx: 6, hy: -29, t: PI + .12, aU: 2.75, aL: 2.95, sw: 3.3, bU: -1.0, bL: -1.4, lT: .3, lS: 0, rT: -.3, rS: -.5 }),
  n2c: pose({ hx: 5, hy: -28, t: PI + .08, aU: 2.85, aL: 3.05, sw: 3.55, bU: -.9, bL: -1.2, lT: .3, lS: 0, rT: -.3, rS: -.45 }),
  // 第三段：反手往下斬 → 再往前橫掃（連續兩刀）
  n3a: pose({ t: PI - .15, aU: 2.3, aL: 2.5, sw: 2.75, bU: -.5, bL: -.2, lT: .5, lS: .2, rT: -.5, rS: -.3 }),
  n3b: pose({ hx: 3, t: PI + .25, aU: -.7, aL: -1.0, sw: -1.5, bU: .8, bL: 1.1, lT: .4, lS: .15, rT: -.6, rS: -.35 }),
  n3c: pose({ hx: 11, hy: -24, t: PI - .55, aU: 1.6, aL: 1.65, sw: 1.55, bU: -1.3, bL: -1.5, lT: .95, lS: .45, rT: -.8, rS: -.55 }),
  // 第四段：往後拉弓蓄力（停住）→ 一瞬間突刺
  n4a: pose({ hx: -6, hy: -22, t: PI + .3, aU: -1.55, aL: -1.5, sw: 1.57, bU: 1.35, bL: 1.55, lT: .65, lS: .05, rT: -.6, rS: -.95 }),
  n4b: pose({ hx: 16, hy: -18, t: PI - .75, aU: 1.57, aL: 1.57, sw: 1.57, bU: -1.65, bL: -1.85, lT: 1.25, lS: .65, rT: -1.25, rS: -1.45 }),
  n4c: pose({ hx: 14, hy: -19, t: PI - .65, aU: 1.45, aL: 1.5, sw: 1.5, bU: -1.5, bL: -1.6, lT: 1.15, lS: .6, rT: -1.15, rS: -1.35 }),
  // 空中：從頭上往前下方劈
  aira: pose({ t: PI + .1, aU: 3.0, aL: 3.2, sw: 3.5, bU: -.6, bL: -.3, lT: .7, lS: .1, rT: -.3, rS: -1.0 }),
  airb: pose({ t: PI - .4, aU: .9, aL: .7, sw: .35, bU: -1.2, bL: -1.0, lT: .8, lS: .5, rT: -.4, rS: -1.1 })
});
// 普攻表：keys＝[到達時間, 姿勢, 這段的速度曲線]；hits＝[開始, 結束, 傷害, 範圍寬, 上緣, 高]
// cancel＝從這個時間開始可以接下一段；lunge＝[開始, 結束, 往前衝的速度]
const ATKS = {
  n1: { keys: [[.09, 'n1a', 'io'], [.16, 'n1b', 'out'], [.34, 'n1c', 'io']], hits: [[.09, .16, 1, 125, -34, 96]], lunge: [.09, .16, 320], cancel: .2, next: 'n2' },
  n2: { keys: [[.08, 'n2a', 'io'], [.15, 'n2b', 'out'], [.33, 'n2c', 'io']], hits: [[.08, .15, 1, 105, -64, 124]], lunge: [.08, .15, 200], cancel: .19, next: 'n3' },
  n3: { keys: [[.07, 'n3a', 'io'], [.12, 'n3b', 'out'], [.17, 'n3b', 'lin'], [.23, 'n3c', 'out'], [.42, 'n3c', 'io']],
        hits: [[.07, .12, 1, 115, -26, 80], [.17, .23, 1, 125, -26, 80]], lunge: [.17, .23, 380], cancel: .27, next: 'n4' },
  n4: { keys: [[.1, 'n4a', 'io'], [.27, 'n4a', 'lin'], [.32, 'n4b', 'out'], [.62, 'n4c', 'io']], hits: [[.27, .33, 3, 165, -12, 60]],
        lunge: [.27, .32, 1100], cancel: .5, next: null, heavy: true, charge: [.08, .27] },
  air: { keys: [[.06, 'aira', 'io'], [.13, 'airb', 'out'], [.3, 'airb', 'io']], hits: [[.06, .13, 2, 120, -30, 100]], cancel: .3, next: null }
};
// 角色可以有自己的攻擊表（例如弓箭手的 atks），沒有的話就用上面這套劍的
function AT(id) { const C = TH(); return (C.atks && C.atks[id]) || ATKS[id]; }
// 蓄力光點的位置：劍是劍尖；角色可以自己決定（例如弓的箭頭）
function chargePt(J) { return TH().chargePt ? TH().chargePt(J) : J.tip; }
function atkPose(atk) {
  const A = AT(atk.id);
  let t0 = 0, p0 = atk.from;
  for (const [t1, name, ez] of A.keys) {
    const p1 = POSES[name];
    if (atk.t <= t1) return lerpPose(p0, p1, EASE[ez](clamp((atk.t - t0) / (t1 - t0), 0, 1)));
    t0 = t1; p0 = p1;
  }
  return Object.assign({}, p0);
}
// ---- 攻擊流程 ----
// ---- 自動鎖敵（像原神）：Boss 在範圍內時，普攻自動轉向它；太遠就在預備動作時滑過去 ----
// 可以鎖定的目標：Boss 本體＋Boss 叫出來的東西（例如劍鬼的分身），選最近的；本體無敵時優先鎖別的
const LOCK = { range: 420, vRange: 200, chaseMax: 240 };
function lockTarget() {
  const p = player; if (!p || !boss) return null;
  const R = TH().lockRange || LOCK.range, V = TH().lockV || LOCK.vRange;   // 弓箭手的鎖定範圍比較大
  const px = p.x + p.w / 2, py = p.y + p.h / 2;
  let best = null;
  for (const t of allTargets()) {
    if (t.alpha !== undefined && t.alpha < .3) continue;
    const tx = t.x + t.w / 2;
    const gap = Math.max(0, Math.abs(tx - px) - t.w / 2 - p.w / 2);          // 兩個人邊緣之間的水平距離
    const dy = Math.abs((t.y + t.h / 2) - py);
    if (gap > R || dy > V + t.h / 2) continue;
    const score = gap + (t === boss && BD.immune && BD.immune(t) ? 5000 : 0);
    if (!best || score < best.score) best = { dir: tx > px ? 1 : -1, gap, t, score };
  }
  return best;
}
function startAtk(id) {
  const p = player, A = AT(id), first = POSES[A.keys[0][1]];
  const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0) || (stickId !== null && Math.abs(stickX) > .22 ? Math.sign(stickX) : 0);
  const lk = id === 'cast' ? null : lockTarget();
  if (dir) p.face = dir; else if (lk) p.face = lk.dir;   // 沒按方向 → 自動面向 Boss；有按方向 → 照玩家的方向
  // 夠不到就滑過去：要補的距離 ＝ 和 Boss 的距離 －（這一招的攻擊範圍 － 一點餘裕）－ 這招本來就會往前踏的距離
  let chase = 0;
  if (lk && p.face === lk.dir && p.ground && A.hits.length) {
    const reach = Math.max(...A.hits.map(h => h[3])) - 10, step = A.lunge ? A.lunge[2] * (A.lunge[1] - A.lunge[0]) : 0;
    chase = clamp(lk.gap - reach + 25 - step, 0, LOCK.chaseMax);
  }
  const from = {}; for (const f of POSE_KEYS) from[f] = (f === 'hx' || f === 'hy') ? p.pose[f] : first[f] + wrapA(p.pose[f] - first[f]);
  p.atk = { id, t: 0, from, hit: [], fx: [], shot: [], queued: false, chase, chaseT: A.hits.length ? A.hits[0][0] : 0 };
  p.trailNew = true;
  if (id === 'n4') SFX.charge(); else if (TH().atkSfx) TH().atkSfx(id); else if (!TH().atks) SFX.swing(id);   // 弓箭手的聲音在射箭時才出；atkSfx＝角色自己的揮擊聲
  if (id === 'air') { if (p.airLift) { p.vy = Math.min(p.vy, -60); p.airLift = false; } p.atkCd = .32; }   // 空中斬的小浮空每次滯空只給一次（以前連按會一直浮著）
}
function ghostSnap() { const p = player; if (p.J) p.ghosts.push({ J: p.J, life: .14 }); }   // 滑步時留下淡淡的殘像
// 鎖定標記：Boss 在鎖敵範圍內時，在它身上畫四個會慢慢轉的角括號
function drawLock() {
  const lk = state === 'play' && lockTarget(); if (!lk) return;
  const b = lk.t, x = b.x + b.w / 2, y = b.y + b.h * .5, r = Math.max(b.w, b.h) * .42 + 10 + Math.sin(timer * 5) * 3;
  g.save(); g.translate(x, y); g.rotate(timer * .8);
  g.strokeStyle = `rgba(${TH().main},.85)`; g.lineWidth = 3; g.lineCap = 'round';
  for (let i = 0; i < 4; i++) { g.rotate(PI / 2); g.beginPath(); g.moveTo(r - 12, -r); g.lineTo(r, -r); g.lineTo(r, -r + 12); g.stroke(); }
  g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(0, 0, 3, 0, 7); g.fill();
  g.restore();
}
function updateAttack(dt) {
  const p = player, atk = p.atk; if (!atk) return;
  const A = AT(atk.id);
  if (pressed.attack && atk.t > 0) atk.queued = true;   // 出招那一下的按鍵不算「預約下一段」
  atk.t += dt;
  // 往前踏步（原神的普攻也會往前移一點）
  if (atk.chase > 0 && atk.t <= atk.chaseT) {               // 鎖敵滑步：在預備動作的時間裡滑到攻擊範圍內
    p.vx = p.face * atk.chase / atk.chaseT;
    if (Math.random() < .5) ghostSnap();
  } else if (A.lunge && atk.t >= A.lunge[0] && atk.t <= A.lunge[1]) p.vx = p.face * A.lunge[2];
  // 蓄力：光點往劍尖吸過去
  if (A.charge && atk.t > A.charge[0] && atk.t < A.charge[1] && p.J) {
    const [tx, ty] = chargePt(p.J), a = rand(0, TAU), r = rand(40, 80);
    parts.push({ x: tx + Math.cos(a) * r, y: ty + Math.sin(a) * r, vx: -Math.cos(a) * r * 5, vy: -Math.sin(a) * r * 5, life: .2, max: .2, c: TH().main, r: rand(2, 3.5) });
  }
  // 判定：每個攻擊段只打中一次
  A.hits.forEach(([t0, t1, dmg, w, dy, h], i) => {
    if (atk.t < t0 || atk.t > t1 + .012) return;
    if (!atk.fx[i]) { atk.fx[i] = true; swingFX(atk, A, i); }   // 這一刀開始揮：月牙劍光／刀芒
    const hb = { x: p.face > 0 ? p.x + p.w - 10 : p.x + 10 - w, y: p.y + dy, w, h };
    for (const t of allTargets()) {                   // Boss 本體和分身都打得到（同一刀對每個目標只算一次）
      if ((atk.hit[i] || []).includes(t) || !overlap(hb, t)) continue;
      (atk.hit[i] = atk.hit[i] || []).push(t); hitTarget(t, dmg, hb); hitFX(hb, A.heavy, t); airBounce(atk);   // 空戰關卡：空中砍中會彈起來
    }
    if (BD.slashHazards) BD.slashHazards(hb);           // 打碎 Boss 丟出來的東西（由 Boss 檔案決定哪些打得碎）
  });
  // 射擊（弓箭手）：shots＝[時間, 種類]，時間到就叫角色檔案裡的 shoot() 射出去
  if (A.shots) A.shots.forEach(([ts, kind], i) => { if (atk.t >= ts && !atk.shot[i]) { atk.shot[i] = true; TH().shoot(kind, atk); } });
  // 劍的殘影：在出招的時間裡記錄劍身的位置
  const on = A.hits.some(([t0, t1]) => atk.t >= t0 - .01 && atk.t <= t1 + .03);
  if (on && p.J) {
    if (p.trailNew || !p.trails.length) { p.trails.push({ segs: [], age: 0, heavy: !!A.heavy }); p.trailNew = false; }
    const tr = p.trails[p.trails.length - 1]; tr.age = 0;
    const [hx, hy] = p.J.aH, [tx, ty] = p.J.tip;
    tr.segs.push([hx + (tx - hx) * .25, hy + (ty - hy) * .25, tx, ty]);
    if (Math.random() < .5) glint(tx + rand(-6, 6), ty + rand(-6, 6), TH().main, rand(-40, 40), rand(-60, 10), rand(.25, .5));   // 劍尖灑出亮晶晶
  } else p.trailNew = true;
  // 接下一段：在可取消的時間點之後，有按（或一直按住）攻擊就接
  const end = A.keys[A.keys.length - 1][0];
  if (A.next && atk.t >= A.cancel && (atk.queued || keys.attack) && p.ground) startAtk(A.next);
  else if (atk.t >= end) p.atk = null;                  // 沒接上：連段結束，下次從第一段開始
}


// ---------------------------------------------------------------------
// 技能鍵：長按拖動瞄準（只有「有技能」的角色才會顯示技能鍵）
// 角色檔案裡的 skill 要提供：cap 層數上限、cd 回一層的秒數、range 範圍、ahead 自動瞄準距離、
//   armed() 是否已經放好（再按一次會觸發 recast）、cast(x, y) 放出技能、recast() 第二段、busy() 正在施放中
// ---------------------------------------------------------------------
// ---- 瞄準：長按技能鍵拖動選位置，放開就放印記；只點一下＝自動瞄準 ----
// 手機：按住技能鍵往哪個方向拖，印記就放在主角的那個方向（拖到底＝範圍最遠）
// 電腦：按住 E，用滑鼠指要放的位置，放開 E
let aim = null;
const AIM_PX = 80;                                        // 手指拖 80 像素＝拖到範圍邊緣
function playerCenter() { const p = player; return [p.x + p.w / 2, p.y + p.h * .45]; }
function autoTarget() {                                   // 範圍內有敵人就放在最近的敵人身上（本體無敵時優先分身），不然放在面前
  const p = player, S = TH().skill, [cx, cy] = playerCenter();
  let best = null, bestScore = Infinity;
  for (const t of allTargets()) {
    const tx = t.x + t.w / 2, ty = t.y + t.h * .5, d = Math.hypot(tx - cx, ty - cy);
    if (d > S.range) continue;                                         // 超出技能範圍
    const score = d + (t === boss && BD.immune && BD.immune(t) ? 5000 : 0);   // 無敵的本體排最後
    if (score < bestScore) { bestScore = score; best = [tx, ty]; }
  }
  return best || [clamp(cx + p.face * S.ahead, 30, VW - 30), cy];
}
function aimTarget() {
  if (!aim || !aim.moved) return autoTarget();
  const [cx, cy] = playerCenter(), R = TH().skill.range;
  let x, y;
  if (aim.src === 'mouse') { x = aim.wx; y = aim.wy; const d = Math.hypot(x - cx, y - cy); if (d > R) { x = cx + (x - cx) / d * R; y = cy + (y - cy) / d * R; } }
  else { x = cx + aim.dx * R; y = cy + aim.dy * R; }
  return [clamp(x, 30, VW - 30), clamp(y, 40, GROUND - 12)];
}
function beginAim(src) {
  const p = player, S = p && TH().skill;
  if (state !== 'play' || cut || !S || (S.busy && S.busy())) return false;
  if (S.armed && S.armed()) { S.recast(); skillInv(SKILL_INV); return false; }   // 已經放好了：直接觸發第二段
  if (p.charges <= 0) { tone(200, .08, 'square', .04); return false; }
  if (S.instant) { S.cast(); skillInv(SKILL_INV); return false; }   // 不用瞄準的技能（玄燕的燕羽）：一按就放
  if (S.hold) { aim = { src, hold: true, dx: 0, dy: 0 }; S.press(); return true; }   // 按住型的技能（例如格擋）：按下開始、放開結束，不用瞄準
  aim = { src, dx: 0, dy: 0, moved: false };
  return true;
}
function releaseAim() {
  if (!aim) return;
  if (aim.hold) { aim = null; const S = TH().skill; if (S && S.release) S.release(); return; }
  const t = aimTarget(); aim = null;
  const S = TH().skill;
  if (state === 'play' && S && player.charges > 0 && !(S.armed && S.armed())) { S.cast(t[0], t[1]); skillInv(SKILL_INV); }
}
addEventListener('mousemove', e => { if (aim && aim.src !== 'touch') { aim.src = 'mouse'; aim.wx = e.clientX / scale - offX; aim.wy = e.clientY / scale - offY; aim.moved = true; } });
function drawAim() {
  if (!aim || aim.hold || !player || state !== 'play') return;
  const [cx, cy] = playerCenter(), [tx, ty] = aimTarget();
  g.save();
  const M = TH().main, L = TH().burstColor;                    // 顏色跟著角色
  g.setLineDash([10, 8]); g.lineDashOffset = -timer * 40; g.strokeStyle = `rgba(${M},.45)`; g.lineWidth = 2;
  g.beginPath(); g.arc(cx, cy, TH().skill.range, 0, 7); g.stroke();                     // 範圍圈
  g.fillStyle = `rgba(${M},.06)`; g.fill();
  g.strokeStyle = `rgba(${L},.7)`; g.beginPath(); g.moveTo(cx, cy); g.lineTo(tx, ty); g.stroke();
  g.setLineDash([]);
  g.translate(tx, ty); g.rotate(timer * 3); g.globalAlpha = .75;              // 預覽的落點
  g.strokeStyle = `rgb(${L})`; g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, 24, 0, 7); g.stroke();
  for (let i = 0; i < 4; i++) { g.rotate(PI / 2); g.fillStyle = `rgb(${L})`; g.fillRect(-2, -31, 4, 8); }
  g.restore();
}
const skillBtn = document.getElementById('skillBtn'), dashBtn = document.getElementById('dashBtn'), eBtn = document.getElementById('eBtn'), eDots = [...document.querySelectorAll('#eBtn .dots i')];
const eKnob = eBtn.querySelector('.eknob');
let aimPtr = null, aimSX = 0, aimSY = 0;
eBtn.addEventListener('pointerdown', e => {
  e.preventDefault(); audioInit();
  if (aimPtr !== null) return;
  eBtn.classList.add('on');
  if (beginAim('touch')) { aimPtr = e.pointerId; aimSX = e.clientX; aimSY = e.clientY; eBtn.setPointerCapture(e.pointerId); eBtn.classList.add('aiming'); }
});
eBtn.addEventListener('pointermove', e => {
  if (e.pointerId !== aimPtr || !aim || aim.hold) return;
  let dx = e.clientX - aimSX, dy = e.clientY - aimSY; const d = Math.hypot(dx, dy);
  if (d > AIM_PX) { dx *= AIM_PX / d; dy *= AIM_PX / d; }
  if (d > 10) aim.moved = true;
  aim.dx = dx / AIM_PX; aim.dy = dy / AIM_PX;
  eKnob.style.transform = `translate(${dx * .45}px, ${dy * .45}px)`;
});
const eUp = e => {
  eBtn.classList.remove('on');
  if (e.pointerId !== aimPtr) return;
  aimPtr = null; eBtn.classList.remove('aiming'); eKnob.style.transform = '';
  releaseAim();
};
eBtn.addEventListener('pointerup', eUp); eBtn.addEventListener('pointercancel', eUp); eBtn.addEventListener('lostpointercapture', eUp);
const fadeBtns = [...document.querySelectorAll('.b')];
let btnRects = [];
function measureBtns() { btnRects = fadeBtns.map(el => { const r = el.getBoundingClientRect(); return { el, x: r.left - 5, y: r.top - 5, w: r.width + 10, h: r.height + 10, on: false }; }); }
addEventListener('resize', () => setTimeout(measureBtns, 80)); setTimeout(measureBtns, 80);
function updateFade() {
  if (!isTouch || !btnRects.length || state === 'title') { btnRects.forEach(b => { if (b.on) { b.on = false; b.el.classList.remove('fade'); } }); return; }
  const things = [player, ...allTargets()];
  for (const h of hazards) { const bx = h.type === 'icicle' && !h.active ? { x: h.x - 16, y: (h.landY ?? GROUND) - 40, w: 32, h: 40 } : BD.hzBox(h); if (bx && bx.h > 0) things.push(bx); }
  const scr = things.map(toScreen);
  for (const b of btnRects) {
    const hit = scr.some(r => overlap(r, b));
    if (hit !== b.on) { b.on = hit; b.el.classList.toggle('fade', hit); }
  }
}
