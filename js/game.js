// =====================================================================
// 遊戲本體：讀關卡、開始遊戲、Boss 受傷、場景、介面、主迴圈
// =====================================================================
// ---- 依網址的 ?id= 讀關卡 ----
const LEVEL_ID = +new URLSearchParams(location.search).get('id') || 1;
const VIEW = /[?&]view\b/.test(location.search);           // 網址加 ?view：角色欣賞（練習木樁＋角色資料＋3D 模型，js/gallery.js）
LEVEL = VIEW ? { id: 0, name: '角色欣賞', boss: 'dummy', plats: [{ x: 160, y: 600, w: 260 }, { x: 560, y: 480, w: 300 }] }
  : LEVELS.find(l => l.id === LEVEL_ID) || LEVELS[0];
BD = BOSSES[LEVEL.boss];
PLATS = LEVEL.plats || [];
document.title = LEVEL.name;
try { if (CHARACTERS[localStorage.getItem('fg-char')]) charId = localStorage.getItem('fg-char'); } catch (e) {}

const eIcon = document.querySelector('#eBtn .i1'), eIconDefault = eIcon.innerHTML;
const aIcon = document.querySelector('.b.atk svg'), aIconDefault = aIcon ? aIcon.innerHTML : '';
var enemySlowT = 0, enemySlowK = 1;                     // 敵人（Boss 和牠的攻擊）變慢：剩幾秒、速度倍率（var：角色檔案用 window.enemySlowT 設定）
const TRACK = !VIEW && !/[?&]bench/.test(location.search) && !navigator.webdriver;   // 要不要記進度（角色欣賞、效能測試、測試工具不記）
function recordWin() { if (TRACK && window.Progress) Progress.markCleared(LEVEL_ID, { t: timer, hits: hitsTaken, char: charId }); }   // 過關：解鎖下一關、記最好成績（js/progress.js；Boss 檔案自己結束戰鬥時也要呼叫）
function startGame() {
  if (TRACK && window.Progress && (state === 'lose' || state === 'play')) Progress.addRetry(LEVEL_ID);   // 輸了再打、或中途重新開始：記一次重開（管理員統計用）
  qualityReset();
  enemySlowT = 0; cut = null; aim = null; for (const k in pressed) pressed[k] = false;
  state = 'play'; dodgeSlow = 0; yelE = null; timer = 0; hitsTaken = 0; shake = 0; hitstop = 0; slowmo = 1; flash = 0;
  player = { x: 240, y: GROUND - 56, w: 30, h: 56, vx: 0, vy: 0, face: 1, ground: true, jumps: 1, coyote: 0, jumpBuf: 0, jumpHold: 0, airLift: true, dodgeT: 0, dodged: false,
    dashT: 0, dashCd: 0, atkT: 0, atkCd: 0, atkHit: false, inv: 0, hp: 8, maxHp: 8, hurtT: 0, scarf: [], mp: 0, dropT: 0, onPlat: null,
    pose: Object.assign({}, IDLE), J: null, atk: null, trails: [], ghosts: [], ghostT: 0, runPh: 0,
    char: charId, charges: 0, chargeT: 0, buffT: 0 };
  const C = CHARACTERS[charId];
  if (C.maxHp) player.hp = player.maxHp = C.maxHp;              // 角色可以有自己的血量（重劍士比較多）
  if (C.skill) player.charges = C.skill.cap;
  if (C.init) C.init(player);
  // 介面：有技能的角色才顯示技能鍵；奧義按鈕的顏色跟著角色
  document.body.classList.toggle('has-skill', !!C.skill);
  document.body.classList.toggle('dodge', typeof DODGE !== 'undefined' && DODGE);   // 躲避模式：藏起攻擊鍵
  if (window.M3D) M3D.onCharChange(charId);
  if (window.SPR && SPR.ready()) SPR.onCharChange(charId);   // 精靈圖角色：骨架長度跟著模型                     // 3D 模型：2D 骨架長度跟著換
  BONE.sw = C.swLen || 48;                                       // 武器長度（重劍比較長）
  eIcon.innerHTML = (C.skill && C.skill.icon) || eIconDefault;   // 技能鍵的圖示（角色可以自己換）
  if (aIcon) aIcon.innerHTML = C.atkIcon || aIconDefault;          // 攻擊鍵的圖示：沒有普攻的角色換成自己的機制（岩鐵＝格擋、玄燕＝燕返）
  const bs = document.body.style; bs.setProperty('--bc', C.burstColor); bs.setProperty('--bi1', C.burstIn[0]); bs.setProperty('--bi2', C.burstIn[1]);
  setTimeout(measureBtns, 60);
  boss = BD.create();
  hazards = []; parts = []; texts = [];
  if (boss) boss.hs = boss.hp;
}

function damageBoss(dmg, hb, fromSkill) {
  const b = boss;
  if (typeof DODGE !== 'undefined' && DODGE) return;     // 躲避模式：Boss 只照時間減血（js/dodge.js）
  if (BD.immune && BD.immune(b)) {                       // Boss 無敵中：所有傷害（包含奧義）都無效
    const x = clamp(hb.x + hb.w / 2, b.x, b.x + b.w), y = hb.y + hb.h / 2;
    if (!b.immT || timer - b.immT > .25) { b.immT = timer; texts.push({ x, y: y - 10, t: .6, m: .6, s: '無效', col: '190,200,220' }); spark(x, y, 6, '220,230,255', 300, PI); tone(1200, .06, 'square', .03); }
    return;
  }
  if (!fromSkill && BD.parry && BD.parry(b, dmg, hb)) return;   // Boss 可以擋下這一擊（例如劍鬼的「見切」）
  if (player && player.buffT > 0) dmg = Math.round(dmg * 1.5 * 10) / 10;   // 紫鳶奧義：傷害 ×1.5
  if (TH().dmgMul) dmg = Math.round(dmg * TH().dmgMul(fromSkill) * 10) / 10;   // 角色自己的傷害倍率（例如楓的風勢：每層普攻 +10%）
  if (BD.dmgMul) dmg = Math.round(dmg * BD.dmgMul(b, fromSkill) * 10) / 10;   // Boss 自己的傷害倍率（例如九尾力竭 ×1.5、鬼武者破甲前 ×0.5）
  if (!fromSkill) player.mp = Math.min(100, player.mp + (7 + 4 * (dmg - 1)) * mpRate());   // 打中累積能量（角色可以用 mpRate 調快慢）   // 打中累積能量
  b.hp -= dmg; b.flash = .1; shake = Math.max(shake, 3); SFX.hit();
  const hx = clamp(hb.x + hb.w / 2, b.x, b.x + b.w), hy = hb.y + hb.h / 2;
  shatter(hx, hy, 7);
  const tl = fromSkill ? 1.4 : .8;
  texts.push({ x: hx + rand(-12, 12), y: hy - 10, t: tl, m: tl, s: String(dmg), big: fromSkill, heavy: dmg >= 3, col: fromSkill ? '255,214,107' : dmg >= 3 ? '255,236,170' : player.buffT > 0 ? '225,200,255' : null });
  if (BD.onDamage) BD.onDamage(b);                       // Boss 自己決定被打時要不要換階段
  if (b.hp <= 0 && BD.onLethal && BD.onLethal(b)) { b.hp = 0; return; }   // Boss 檔案可以擋下「死亡」（例如雙子：另一隻還活著就只是倒下）
  if (b.hp <= 0) { b.hp = 0; setBoss('dead', 3); state = 'win'; slowmo = .25; endAt = performance.now(); shake = 18; SFX.win();
    recordWin();
    for (let i = 0; i < 60; i++) shatter(b.x + rand(0, b.w), b.y + rand(0, b.h), 1); }
}
// 所有打得到的目標：Boss 本體＋Boss 檔案的 targets()（例如劍鬼的分身）
function mpRate() { const r = TH().mpRate; return typeof r === 'function' ? r() : (r ?? 1); }   // 角色的奧義充能倍率（數字或函式）
function allTargets() {
  const ts = [];
  if (boss && boss.st !== 'dead' && boss.st !== 'roar') ts.push(boss);
  if (BD.targets) ts.push(...BD.targets());
  return ts;
}
// 打中某個目標：本體走 damageBoss；分身等小怪直接扣它自己的血，倒了交給 Boss 檔案的 targetDown()
function hitTarget(t, dmg, hb, fromSkill) {
  if (typeof DODGE !== 'undefined' && DODGE) return;     // 躲避模式：可以打的東西改成用閃避穿過去打（js/dodge.js）
  if (t === boss) return damageBoss(dmg, hb, fromSkill);
  if (player.buffT > 0) dmg = Math.round(dmg * 1.5 * 10) / 10;
  if (!fromSkill) player.mp = Math.min(100, player.mp + (7 + 4 * (dmg - 1)) * mpRate());   // 打中累積能量（角色可以用 mpRate 調快慢）
  t.hp -= dmg; t.flash = .1; shake = Math.max(shake, 3); SFX.hit();
  const hx = clamp(hb.x + hb.w / 2, t.x, t.x + t.w), hy = hb.y + hb.h / 2;
  shatter(hx, hy, 5);
  texts.push({ x: hx + rand(-12, 12), y: hy - 10, t: .7, m: .7, s: String(dmg), big: fromSkill, col: fromSkill ? '255,214,107' : '255,190,200' });
  if (t.hp <= 0 && BD.targetDown) BD.targetDown(t);
}
function fmtHP(v) {                                     // 血量顯示：刺客撿匕首會回 1/3 格 → 顯示成 2⅓、2⅔
  const n = Math.floor(v + 1e-6), f = v - n;
  if (f < .02) return String(n);
  if (Math.abs(f - 1 / 3) < .03) return (n || '') + '⅓';
  if (Math.abs(f - 2 / 3) < .03) return (n || '') + '⅔';
  return v.toFixed(1);
}
function setBoss(st, t) {   // 切換 Boss 的狀態（動作）與持續時間；前搖會被拉長、最少 0.5 秒（js/telegraph.js）
  t = teleTime(st, t, boss); boss.st = st; boss.t = t; boss.tMax = t; boss.sub = 0; }
// ---------------------------------------------------------------------
// 繪圖
// ---------------------------------------------------------------------
// 背景：預先畫好（夜空、月亮、遠山、冰洞的柱子）；Boss 檔案有 paintBG 的話就用 Boss 自己的背景
const BG = document.createElement('canvas'); BG.width = VW * 1.5; BG.height = VH * 1.5;
(() => {
  const b = BG.getContext('2d'); b.scale(1.5, 1.5);
  if (BD.paintBG) { BD.paintBG(b); return; }
  let gr = b.createLinearGradient(0, 0, 0, VH);
  gr.addColorStop(0, '#060b1f'); gr.addColorStop(.6, '#17264c'); gr.addColorStop(1, '#2a3d6d');
  b.fillStyle = gr; b.fillRect(0, 0, VW, VH);
  for (let i = 0; i < 420; i++) { b.fillStyle = `rgba(230,240,255,${rand(.2, .9)})`; b.fillRect(rand(0, VW), rand(0, VH * .55), rand(.6, 1.6), rand(.6, 1.6)); }
  // 月亮
  gr = b.createRadialGradient(1150, 120, 0, 1150, 120, 200); gr.addColorStop(0, 'rgba(210,225,255,.35)'); gr.addColorStop(1, 'rgba(210,225,255,0)');
  b.fillStyle = gr; b.fillRect(900, 0, 500, 340);
  b.fillStyle = '#eef3ff'; b.beginPath(); b.arc(1150, 120, 44, 0, 7); b.fill();
  b.fillStyle = 'rgba(160,175,210,.35)'; [[1138, 108, 9], [1165, 133, 6], [1155, 101, 5]].forEach(([x, y, r]) => { b.beginPath(); b.arc(x, y, r, 0, 7); b.fill(); });
  // 遠山（兩層）
  [['#22325c', 470, 130, .008], ['#1a2749', 560, 100, .012]].forEach(([c, base, amp, f], k) => {
    b.fillStyle = c; b.beginPath(); b.moveTo(0, VH);
    for (let x = 0; x <= VW; x += 6) b.lineTo(x, base - Math.abs(Math.sin(x * f + k * 2)) * amp - Math.sin(x * f * 3.1) * amp * .25);
    b.lineTo(VW, VH); b.fill();
    b.strokeStyle = 'rgba(200,215,245,.3)'; b.lineWidth = 2.5; b.beginPath();
    for (let x = 0; x <= VW; x += 3) { const y = base - Math.abs(Math.sin(x * f + k * 2)) * amp - Math.sin(x * f * 3.1) * amp * .25; x ? b.lineTo(x, y) : b.moveTo(x, y); }
    b.stroke();
  });
  // 兩邊冰洞的冰柱牆
  for (const side of [0, 1]) {
    for (let i = 0; i < 7; i++) {
      const x = side ? VW - i * 14 - 6 : i * 14 + 6, top = rand(0, 60), w = rand(16, 26);
      gr = b.createLinearGradient(x - w / 2, 0, x + w / 2, 0); gr.addColorStop(0, 'rgba(120,170,230,.25)'); gr.addColorStop(.5, 'rgba(190,225,255,.35)'); gr.addColorStop(1, 'rgba(90,130,200,.2)');
      b.fillStyle = gr; b.fillRect(x - w / 2, top, w, GROUND - top);
    }
  }
  // 地面
  gr = b.createLinearGradient(0, GROUND, 0, VH); gr.addColorStop(0, '#dfe8f8'); gr.addColorStop(1, '#9fb2d8');
  b.fillStyle = gr; b.fillRect(0, GROUND, VW, VH - GROUND);
  b.fillStyle = 'rgba(255,255,255,.8)'; b.fillRect(0, GROUND, VW, 2);
  for (let i = 0; i < 40; i++) { b.fillStyle = 'rgba(120,145,200,.25)'; b.beginPath(); b.ellipse(rand(0, VW), rand(GROUND + 12, VH), rand(20, 60), rand(2, 5), 0, 0, 7); b.fill(); }
})();

// 背景：照目前螢幕的解析度先放大／縮小好存一張（BGS），每一幀 1:1 直接貼（不用每幀縮放整張大圖，手機省很多）
// 衝擊幀拉近鏡頭（約 0.1 秒）時背景不跟著放大（看不出來），一樣直接貼
const BGS = document.createElement('canvas'); let bgsKey = '', g0M = null;
function drawBG(M, r) {
  const W = g0M || M;                                       // 「沒有衝擊拉近」的矩陣（只有震動）
  if (Math.abs(W.b) > 1e-6) { g.drawImage(BG, r.bx, r.by, r.bw, r.bh); return; }
  const K = Math.hypot(W.a, W.b), w = Math.ceil(r.bw * K), h = Math.ceil(r.bh * K), key = w + 'x' + h + '@' + K.toFixed(4) + ',' + r.bx;
  if (key !== bgsKey) { bgsKey = key; BGS.width = w; BGS.height = h; const c = BGS.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(BG, 0, 0, w, h); }
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(BGS, Math.round(W.a * r.bx + W.e), Math.round(W.d * r.by + W.f)); g.restore();
}

function drawPlats() {
  if (BD.drawPlat) { PLATS.forEach((pl, i) => BD.drawPlat(pl, i)); return; }   // Boss 檔案自己畫平台
  for (const pl of PLATS) {
    const gr = g.createLinearGradient(0, pl.y, 0, pl.y + 18); gr.addColorStop(0, '#e8f3ff'); gr.addColorStop(1, '#6f93c8');
    g.fillStyle = gr; g.beginPath(); g.roundRect ? g.roundRect(pl.x, pl.y, pl.w, 16, 6) : g.rect(pl.x, pl.y, pl.w, 16); g.fill();
    g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(pl.x + 6, pl.y, pl.w - 12, 2);
    g.fillStyle = 'rgba(190,225,255,.75)';                // 底下垂著的小冰柱
    for (let x = pl.x + 14; x < pl.x + pl.w - 10; x += 26) { const h = 10 + (x * 7 % 13); g.beginPath(); g.moveTo(x - 5, pl.y + 15); g.lineTo(x + 5, pl.y + 15); g.lineTo(x, pl.y + 15 + h); g.fill(); }
  }
}
const UIF = '"Noto Sans TC", system-ui, "PingFang TC", sans-serif';
function bar(x, y, w, h, k, shown, c1, c2) {               // 一條血條：底、延遲的白色扣血、本體
  g.fillStyle = 'rgba(10,12,20,.55)'; g.beginPath(); g.roundRect ? g.roundRect(x - 2, y - 2, w + 4, h + 4, h) : g.rect(x - 2, y - 2, w + 4, h + 4); g.fill();
  g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(x, y, w * clamp(shown, 0, 1), h);
  const gr = g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, c1); gr.addColorStop(1, c2);
  g.fillStyle = gr; g.fillRect(x, y, w * clamp(k, 0, 1), h);
}
function drawUI() {
  const u = UIU, b = boss, p = player;
  g.shadowColor = 'rgba(0,0,0,.65)'; g.shadowBlur = 4;
  // ---- Boss：畫面上方中間 ----
  b.hs = b.hs ?? b.hp; b.hs += (b.hp - b.hs) * .05;      // 白色部分慢慢追上，看得出剛剛扣了多少
  const bw = Math.min(600 * u, SW * .5), bx = (SW - bw) / 2, by = 46 * u;
  g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = `700 ${16 * u}px ${UIF}`;
  g.fillText(BD.barFill && BD.barFill(b) <= 0 ? '？？？' : b.phase === 2 && BD.name2 ? BD.name2 : BD.name, SW / 2, by - 10 * u);
  g.textAlign = 'left'; g.font = `700 ${12 * u}px ${UIF}`; g.fillStyle = '#ffd98a'; g.fillText('Lv.90', bx, by - 10 * u);
  if (typeof DODGE !== 'undefined' && DODGE && b.hp > 0 && !(BD.barFill && BD.barFill(b) < 1)) {   // 躲避模式：右邊顯示大約還要撐幾秒
    const L = Math.ceil(survLeft()); g.textAlign = 'right'; g.fillStyle = '#cfe0ff'; g.fillText(`撐 ${Math.floor(L / 60)}:${String(L % 60).padStart(2, '0')}`, bx + bw, by - 10 * u);
  }
  g.shadowBlur = 0;
  const imm = BD.immune && BD.immune(b);
  const fill = BD.barFill ? BD.barFill(b) : 1;              // Boss 可以先藏住血條（例如鵺：開場撐過試煉才亮血條；0＝全黑，0～1＝正在亮起來）
  if (fill < 1) { b.hs = b.hp; }
  bar(bx, by, bw, 7 * u, b.hp / b.maxHp * fill, b.hs / b.maxHp * fill, imm ? '#9aa6c0' : b.phase === 2 ? '#c0306a' : '#d8453f', imm ? '#e6ecf8' : b.phase === 2 ? '#ff6f8a' : '#ff8a5c');
  const B2 = BD.bar2 && BD.bar2(); let sy = by + 7 * u + 18 * u;   // 第二條血條（例如雙子的另一隻）：{ name, hp, max, hs, gray }
  if (B2) {
    const y2 = by + 7 * u + 20 * u;
    g.shadowBlur = 4; g.textAlign = 'left'; g.font = `700 ${11 * u}px ${UIF}`; g.fillStyle = '#d6e4ff'; g.fillText(B2.name, bx, y2 - 4 * u); g.shadowBlur = 0;
    bar(bx, y2, bw, 5 * u, B2.hp / B2.max, (B2.hs ?? B2.hp) / B2.max, B2.gray ? '#9aa6c0' : '#4a6fd8', B2.gray ? '#e6ecf8' : '#8fb4ff');
    sy = y2 + 5 * u + 18 * u;
  }
  const stt = BD.status && BD.status(b);                   // Boss 的狀態文字（例如「無敵 12.3s」）
  if (stt) { g.shadowBlur = 4; g.textAlign = 'center'; g.font = `700 ${13 * u}px ${UIF}`; g.fillStyle = '#e6ecf8'; g.fillText(stt, SW / 2, sy); g.shadowBlur = 0; }
  g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(bx + bw / 2 - 1, by - 3, 2, 7 * u + 6);   // 第二階段的分界
  // ---- 玩家：畫面下方中間 ----
  p.hs = p.hs ?? p.hp; p.hs += (p.hp - p.hs) * .08;
  const pw = Math.min(240 * u, SW * .2), px = (SW - pw) / 2, py = SH - 22 * u - 6 - SAFE.b * .6;   // 避開 iPhone 底部的 Home 指示條
  const low = p.hp <= Math.max(1, p.maxHp / 4);           // 剩 1/4 以下變紅（4 格血的刺客＝剩 1 格）
  bar(px, py, pw, 6 * u, p.hp / p.maxHp, p.hs / p.maxHp, low ? '#e0443c' : '#76c85a', low ? '#ff7a5c' : '#b4ee7a');
  g.shadowBlur = 4; g.font = `700 ${12 * u}px ${UIF}`; g.fillStyle = '#fff';
  if (p.maxHp <= 6) { g.fillStyle = 'rgba(10,12,24,.85)'; for (let i = 1; i < p.maxHp; i++) g.fillRect(px + pw * i / p.maxHp - 1, py, 2, 6 * u); g.fillStyle = '#fff'; }   // 血量少的角色：血條分格，看得出一格多少
  g.textAlign = 'center'; g.fillText(`${fmtHP(Math.max(0, p.hp))} / ${p.maxHp}`, SW / 2, py - 7 * u);
  g.textAlign = 'left'; g.fillStyle = '#ffd98a'; g.fillText(`Lv.1 ${TH().name}`, px, py - 7 * u);
  if (p.buffT > 0) { g.textAlign = 'right'; g.fillStyle = `rgb(${TH().burstColor || '255,255,255'})`; g.fillText(`傷害 ×1.5　${p.buffT.toFixed(1)}s`, px + pw, py - 7 * u - 16 * u); }
  // ---- 右上：時間 ----
  g.textAlign = 'right'; g.font = `600 ${13 * u}px ui-monospace, monospace`; g.fillStyle = 'rgba(235,242,255,.8)';
  g.fillText(formatTime(timer), SW - 16 * u - SAFE.r, 26 * u + SAFE.t);   // 避開 iPhone 的瀏海／動態島
  // ---- 電腦版：右下角的奧義能量圈和按鍵提示 ----
  if (!isTouch) {
    const cx = SW - 60 * u, cy = SH - 60 * u, r = 30 * u, full = p.mp >= 100;
    g.shadowBlur = full ? 18 : 0; g.shadowColor = '#ffe39a';
    g.fillStyle = full ? 'rgba(80,140,220,.8)' : 'rgba(18,22,34,.6)'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
    g.lineWidth = 4 * u; g.strokeStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.arc(cx, cy, r + 3 * u, 0, 7); g.stroke();
    g.strokeStyle = '#ffe39a'; g.beginPath(); g.arc(cx, cy, r + 3 * u, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.mp / 100); g.stroke();
    g.shadowBlur = 4; g.shadowColor = 'rgba(0,0,0,.65)';
    g.textAlign = 'center'; g.fillStyle = full ? '#fff' : 'rgba(255,255,255,.45)'; g.font = `900 ${20 * u}px ${UIF}`; g.fillText('L', cx, cy + 7 * u);
    g.font = `500 ${12 * u}px ${UIF}`; g.fillStyle = 'rgba(235,242,255,.7)'; g.textAlign = 'right';
    g.fillText((typeof DODGE !== 'undefined' && DODGE ? '←→ 移動　空白 跳　K 閃避' : '←→ 移動　空白 跳　J 攻擊　K 衝刺') + (TH().skill ? (TH().skill.hold ? '　E 技能（按住）' : '　E 技能（按住＋滑鼠瞄準）') : '') + '　Esc 暫停', SW - 110 * u, SH - 22 * u);
    if (TH().skill) {                             // 技能 E：層數小圓點、冷卻圈、印記存在時發亮
      const S = TH().skill, ex = cx - 78 * u, ey = cy + 6 * u, er = 22 * u, armed = !!(S.armed && S.armed());
      g.shadowBlur = armed ? 16 : 0; g.shadowColor = `rgb(${TH().burstIn[0]})`;   // 印記放好了：用角色的顏色發亮
      g.fillStyle = armed ? `rgba(${TH().main},.85)` : 'rgba(18,22,34,.6)'; g.beginPath(); g.arc(ex, ey, er, 0, 7); g.fill(); g.shadowBlur = 0;
      if (p.charges < S.cap) { g.strokeStyle = `rgb(${TH().burstColor})`; g.lineWidth = 3 * u; g.beginPath(); g.arc(ex, ey, er + 2 * u, -PI / 2, -PI / 2 + TAU * p.chargeT / S.cd); g.stroke(); }
      g.fillStyle = p.charges || armed ? '#fff' : 'rgba(255,255,255,.4)'; g.font = `900 ${16 * u}px ${UIF}`; g.textAlign = 'center'; g.fillText('E', ex, ey + 6 * u);
      const n = Math.max(S.cap, p.charges);
      for (let i = 0; i < n; i++) { const dx = ex + (i - (n - 1) / 2) * 11 * u, on = i < p.charges; g.fillStyle = on ? '#f6eeff' : 'rgba(20,10,40,.6)'; g.shadowBlur = on ? 8 : 0; g.beginPath(); g.arc(dx, ey - er - 8 * u, 3.6 * u, 0, 7); g.fill(); g.shadowBlur = 0; g.strokeStyle = 'rgba(230,210,255,.85)'; g.lineWidth = 1; g.stroke(); }
    }
  }
  g.shadowBlur = 0;
  // 手機按鈕：奧義能量圈、衝刺冷卻
  if (skillBtn) { const v = Math.round(p.mp) + '%'; if (skillBtn.style.getPropertyValue('--p') !== v) skillBtn.style.setProperty('--p', v); skillBtn.classList.toggle('ready', p.mp >= 100); }
  if (dashBtn) { dashBtn.classList.toggle('cd', p.dashCd > 0 && !(TH().specialDash && TH().specialDash())); dashBtn.classList.toggle('special', !!(TH().specialDash && TH().specialDash())); }   // special：下一次閃避是影閃（玄燕）
  if (eBtn && TH().skill) {                       // 手機技能鍵：小圓點＝層數，亮起來＝可以瞬移
    const S = TH().skill, armed = !!(S.armed && S.armed()), n = Math.max(S.cap, p.charges), key = `${p.charges}|${armed}|${n}`;
    if (eBtn.dataset.k2 !== key) {
      eBtn.dataset.k2 = key;
      eDots.forEach((d, i) => d.className = i < p.charges ? 'on' : i < n ? '' : 'hide');
      eBtn.classList.toggle('armed', armed); eBtn.classList.toggle('empty', !p.charges && !armed);
    }
    const cd = p.charges < S.cap ? Math.round(p.chargeT / S.cd * 100) + '%' : '0%';
    if (eBtn.style.getPropertyValue('--cd') !== cd) eBtn.style.setProperty('--cd', cd);
  }
}
const formatTime = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}.${String(Math.floor(t * 10 % 10))}`;

function drawCenterText(lines) {
  g.fillStyle = 'rgba(4,6,15,.55)'; g.fillRect(0, 0, SW, SH);
  g.textAlign = 'center'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 6;
  const k = Math.min(UIU, SH / 540);                       // 矮的螢幕（iPhone 橫拿）要縮更小，標題才不會超出畫面上緣
  lines.forEach(([txt, size, col, y]) => { g.font = `${size > 30 ? 900 : 700} ${size * k}px ${UIF}`; g.fillStyle = col; g.fillText(txt, SW / 2, SH / 2 + (y - 270) * k); });
  g.shadowBlur = 0;
}

// ---- 選角色：依照 CHARACTERS 登記表自動產生角色卡（新增角色不用改這裡） ----
const charSel = document.getElementById('charSel'), charCards = document.getElementById('charCards'), charBtn = document.getElementById('charBtn');
let charOpen = false;                                       // 角色卡面板打開中
function openChars(v) { charOpen = v; charSel.hidden = !v; }
const cards = Object.entries(CHARACTERS).map(([id, C], i) => {
  const d = document.createElement('div'); d.className = 'card'; d.dataset.c = id; d.style.setProperty('--c', C.main);
  d.innerHTML = `<b>${C.name}</b><span>${C.tag}</span><small>${C.desc}</small><i class="num">${i + 1}</i>`;
  charCards.appendChild(d); return d;
});
function pickChar(id) {
  if (!CHARACTERS[id]) id = 'yuan';                         // 預設角色：紫鳶（第一次玩、或存的角色不存在）
  charId = id; try { localStorage.setItem('fg-char', id); } catch (e) {}
  cards.forEach(c => c.classList.toggle('sel', c.dataset.c === id));
  charBtn.style.setProperty('--c', CHARACTERS[id].main); charBtn.querySelector('.nm').textContent = CHARACTERS[id].name;
}
pickChar(charId);
// 角色卡：手指「點一下」才選（按下和放開在同一張卡上、中間沒有滑動）；手指按住左右滑＝捲動角色列表
// 以前一按下就選 → 手機想滑動看後面的角色，一碰到就選走了
let cardTap = null;
cards.forEach(c => {
  c.addEventListener('pointerdown', e => { e.stopPropagation(); cardTap = { c, id: e.pointerId, x: e.clientX, y: e.clientY, sl: charCards.scrollLeft }; });
  c.addEventListener('pointerup', e => {
    e.stopPropagation();
    const t = cardTap; cardTap = null;
    if (!t || t.c !== c || t.id !== e.pointerId) return;
    if (Math.hypot(e.clientX - t.x, e.clientY - t.y) > 12 || Math.abs(charCards.scrollLeft - t.sl) > 6) return;   // 有滑動＝在捲動，不是選角色
    pickChar(c.dataset.c); audioInit(); openChars(false);   // 選好就關掉面板，再點畫面開始
  });
  c.addEventListener('pointercancel', () => { cardTap = null; });   // 瀏覽器開始捲動時會取消這次按壓
});
charCards.addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { charCards.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });   // 電腦：滑鼠滾輪也可以左右捲
charBtn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); audioInit(); openChars(true); });
document.getElementById('charClose').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); openChars(false); });
charSel.addEventListener('pointerdown', e => { if (e.target === charSel) { e.preventDefault(); openChars(false); } });   // 點面板外面也會關掉
function draw() {
  updateFade();
  const showSel = state === 'title' || ((state === 'win' || state === 'lose') && canRestart());
  if (charBtn.hidden === showSel || document.body.classList.contains('menu') !== showSel) { charBtn.hidden = !showSel; document.body.classList.toggle('menu', showSel); if (!showSel) openChars(false); }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  // 背景會蓋滿整個螢幕時，就不用先塗一次底色（少畫一整個螢幕）
  const bgCovers = offY <= 20 && offX >= -20 && SW / scale - offX <= VW + 20 + Math.max(0, offX);
  if (!bgCovers || shake > 18) { g.fillStyle = '#060b1f'; g.fillRect(0, 0, SW, SH); }
  g.setTransform(scale * dpr, 0, 0, scale * dpr, offX * scale * dpr, offY * scale * dpr);
  const sx = shake > 0 ? rand(-shake, shake) : 0, sy = shake > 0 ? rand(-shake, shake) : 0;
  g.save(); g.translate(sx, sy);
  g0M = g.getTransform();
  if (impactT > 0) { const z = 1 + .07 * impactT / .1; g.translate(impactX, impactY); g.scale(z, z); g.translate(-impactX, -impactY); }   // 重擊瞬間鏡頭往打擊點推近
  if (BD.camera) { const c = BD.camera(); if (c) { g.translate(c.x, c.y); g.rotate(c.rot); g.scale(c.zoom, c.zoom); g.translate(-c.x, -c.y); } }   // Boss 檔案的鏡頭（例如劍鬼千刃：每斬一刀鏡頭晃一下、越來越近）
  const WM = g.getTransform(), bgR = { bx: -20 - Math.max(0, offX), by: -20, bw: VW + 40 + Math.max(0, offX) * 2, bh: VH + 40, band: null, snow: !BD.noSnow };   // 角色欣賞拉近鏡頭時 offX 會是負的
  drawBG(WM, bgR);
  const bottomW = SH / scale - offY;                     // 螢幕最下緣對應到的世界座標
  if (bottomW > VH - 2) {                               // 操作區：把冰地往下延伸
    const [c0, c1] = BD.band || ['#9fb2d8', '#5d74a6'];      // Boss 檔案可以改地面延伸的顏色
    const ox = Math.max(0, offX);
    { const gb = g.createLinearGradient(0, VH - 2, 0, bottomW); gb.addColorStop(0, c0); gb.addColorStop(1, c1); g.fillStyle = gb; g.fillRect(-ox - 20, VH - 2, VW + ox * 2 + 40, bottomW - VH + 30); }
  }
  // 背景的雪（遠的慢、近的快）；Boss 檔案可以關掉（noSnow）、或畫自己會動的背景（drawBack，例如雨、閃電）
  if (!BD.noSnow) {                          // 雪：依遠近分 4 組，每組一次畫完（以前 220 片雪＝220 次填色，手機每一次都有成本）
    for (let L = 0; L < 4; L++) {
      g.fillStyle = `rgba(235,242,255,${.3 + (L + .5) / 4 * .6})`; g.beginPath();
      for (const s of snow) if (Math.min(3, Math.floor(s.z * 4)) === L) { const r = .8 + s.z * 1.8; g.moveTo(s.x + r, s.y); g.arc(s.x, s.y, r, 0, TAU); }
      g.fill();
    }
  }
  if (BD.drawBack) BD.drawBack();
  drawPlats();
  if (state !== 'title') { BD.drawHazards(); drawTeleBack(); if (!drawBossTele()) BD.draw(); drawTeleFront(); drawDeflect(); drawLock(); drawAir(); if (TH().drawWorld) TH().drawWorld(); drawAim(); updatePlayerFade(); drawPlayerFaded(); drawTeleRelease(); drawParts(); if (BD.drawFront) BD.drawFront(); }   // drawFront：Boss 蓋在最上面的畫面效果（例如領域的暗角）
  g.restore();
  drawGlowLayer(sx, sy);                                 // 發光層疊上去
  g.setTransform(dpr, 0, 0, dpr, 0, 0);                 // 以下是介面：用螢幕座標畫
  if (flash > 0) { g.fillStyle = `rgba(255,60,90,${flash * .8})`; g.fillRect(0, 0, SW, SH); }
  // 衝擊幀：前半段整個畫面顏色反轉，後半段粉紅色＋放射狀的集中線
  if (impactT > 0) {
    // 衝擊幀：只在打中的地方附近（原本整個畫面反色＋速度線拉到螢幕邊，會擋住 Boss 的前搖）
    const sc = toScreen({ x: impactX, y: impactY, w: 0, h: 0 }), inv = impactT > .05, R = 100 * UIU;
    g.save(); g.beginPath(); g.arc(sc.x, sc.y, R * 2, 0, TAU); g.clip();
    if (inv) screenInvert(sc.x, sc.y, R, 0, 1);
    else { g.fillStyle = `rgba(${TH().main},.25)`; g.beginPath(); g.arc(sc.x, sc.y, R, 0, TAU); g.fill(); }
    g.strokeStyle = inv ? '#000' : '#fff';                 // 同心圓（靶心衝擊）
    for (const [r, w] of [[20, 5], [46, 4], [80, 7]]) { g.lineWidth = w * UIU; g.beginPath(); g.arc(sc.x, sc.y, r * UIU * (1.6 - impactT / .1 * .6), 0, 7); g.stroke(); }
    g.fillStyle = inv ? 'rgba(0,0,0,.85)' : 'rgba(255,255,255,.8)';
    for (let i = 0; i < 18; i++) {
      const a = i / 18 * TAU + rand(-.08, .08), r0 = rand(40, 70) * UIU, r1 = 200 * UIU, w = rand(.01, .03);
      g.beginPath(); g.moveTo(sc.x + Math.cos(a) * r0, sc.y + Math.sin(a) * r0);
      g.lineTo(sc.x + Math.cos(a - w) * r1, sc.y + Math.sin(a - w) * r1); g.lineTo(sc.x + Math.cos(a + w) * r1, sc.y + Math.sin(a + w) * r1); g.fill();
    }
    g.restore();
  }

  if (state === 'title') {
    drawCenterText([[LEVEL.name, 64, '#eef4ff', 130], [VIEW ? '練習木樁・不會反擊，可以盡情試招' : `第 ${LEVEL.id} 關・橫向動作 Boss 戰`, 20, '#9fb6e8', 170],
      [isTouch ? '點一下畫面開始・下面的按鈕可以換角色' : `點一下畫面或按任意鍵開始・下面的按鈕（或 1～${Object.keys(CHARACTERS).length}）換角色`, 20, '#ffe7a8', 214],
      [isTouch ? (typeof DODGE !== 'undefined' && DODGE ? '左邊搖桿 移動・右邊 跳／閃避／技能／奧義・左上角 暫停' : '左邊搖桿 移動・右邊 攻擊／跳／衝刺／技能／奧義・左上角 暫停') : (typeof DODGE !== 'undefined' && DODGE ? 'A D 移動　空白 跳　右鍵 閃避　E 技能　Q 奧義　Esc 暫停　撐到 Boss 倒下就贏' : 'A D 移動　空白 跳　左鍵 攻擊　右鍵 閃避　E 技能　Q 奧義　Esc 暫停'), 14, '#c9d6f5', 244]]);
  } else {
    drawUI();
    if (state === 'win' && boss.t < 2) drawCenterText([[LEVEL_ID === Math.max(...LEVELS.map(l => l.id)) ? `全部 ${LEVELS.length} 關通關！` : '討伐成功！', LEVEL_ID === Math.max(...LEVELS.map(l => l.id)) ? 44 : 56, '#ffe7a8', 130],   // 最後一關：全部通關 [`時間 ${formatTime(timer)}　受傷 ${hitsTaken} 次`, 22, '#e8f0ff', 175],
      [hitsTaken === 0 ? '★ 無傷通關！' : hitsTaken <= 2 ? '★ 幾乎沒受傷，很厲害' : '再挑戰一次，試試看少受點傷', 18, '#9fd0ff', 207], ['點一下再玩一次（下面的按鈕可以換角色）', 18, '#c9d6f5', 240]]);
    if (state === 'lose' && slowmo > .9) drawCenterText([['你倒下了……', 52, '#ff9fb0', 130], [`${BD.name}剩下 ${Math.ceil(boss.hp / boss.maxHp * 100)}% 血量`, 22, '#e8f0ff', 175],
      [BD.hint ? BD.hint(boss) : '', 16, '#9fd0ff', 207], ['點一下再試一次（下面的按鈕可以換角色）', 18, '#c9d6f5', 240]]);
  }
}

// ---------------------------------------------------------------------
// 主迴圈：固定時間步長（每次 1/120 秒），物理才不會因為 FPS 不同而不一樣
// ---------------------------------------------------------------------
let last = performance.now(), acc = 0;
const STEP = 1 / 120;
// ---------------------------------------------------------------------
// 暫停：左上角的按鈕、Esc／P、切到別的 App 或分頁時也會自動暫停
// ---------------------------------------------------------------------
// iPhone（不是從主畫面打開）：選角畫面上提示「加入主畫面」才能全螢幕；關掉之後就不再出現
(() => {
  const tip = document.getElementById('iosTip'), ios = /iPhone|iPod/.test(navigator.userAgent);
  const standalone = navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
  let closed = false; try { closed = localStorage.getItem('fg-iostip') === '1'; } catch (e) {}
  if (ios && !standalone && !closed) tip.hidden = false;
  tip.querySelector('button').addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); tip.hidden = true; try { localStorage.setItem('fg-iostip', '1'); } catch (e) {} });
  tip.addEventListener('pointerdown', e => e.stopPropagation());
})();
const pauseBtn = document.getElementById('pauseBtn'), pauseMenu = document.getElementById('pauseMenu');
const pmMain = pauseMenu.querySelector('.pm-main'), pmHelp = pauseMenu.querySelector('.pm-help');
function clearInputs() {                                  // 暫停時把按住的鍵全部放開（不然繼續時角色會一直往同一邊跑）
  for (const k in keys) keys[k] = false;
  for (const k in pressed) pressed[k] = false;
  if (aim) { const S = TH().skill; const hold = aim.hold; aim = null; if (hold && S && S.release) S.release(); }
  stickId = null; stickX = 0; sKnob.style.transform = ''; sBase.style.left = ''; sBase.style.top = ''; sBase.classList.remove('active');
}
function pauseGame() {
  if (state !== 'play' || paused || cut) return;
  paused = true; clearInputs();
  const C = TH(), t = timer;
  document.getElementById('pmInfo').textContent = `第 ${LEVEL.id} 關 ${LEVEL.name}・${C.name}・${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
  document.getElementById('pmSound').textContent = muted ? '音效：關' : '音效：開';
  document.getElementById('pmPerf').textContent = '效能顯示：' + ['關', '簡單', '詳細'][PERF.mode];
  document.getElementById('pmKeys').innerHTML = isTouch
    ? '<b>左邊搖桿</b><span>左右移動</span><b>大的按鈕</b><span>普攻（連按接連段）</span><b>上面的按鈕</b><span>跳（空中再按＝二段跳）</span><b>下面的按鈕</b><span>衝刺（有無敵幀）</span>' +
      (C.skill ? `<b>技能鍵</b><span>${C.skill.hold ? '按住（放開就結束）' : '按住拖動瞄準，放開施放'}</span>` : '') + '<b>左下的大圓鈕</b><span>奧義（能量滿才能用）</span>'
    : '<b>A D／← →</b><span>左右移動</span><b>空白鍵</b><span>跳（空中再按＝二段跳）</span><b>滑鼠左鍵</b><span>普攻（連按或按住接連段）</span><b>滑鼠右鍵</b><span>閃避衝刺（有無敵幀）</span>' +
      (C.skill ? `<b>E</b><span>技能（${C.skill.hold ? '按住' : '按住＋滑鼠瞄準，放開施放'}）</span>` : '') + '<b>Q</b><span>奧義（能量滿才能用）</span><b>Esc／P</b><span>暫停</span><b>1～' + Object.keys(CHARACTERS).length + '</b><span>選角色（選角畫面）</span>';
  pmMain.hidden = false; pmHelp.hidden = true; pauseMenu.hidden = false;
  document.body.classList.add('paused');
}
function resumeGame() {
  if (!paused) return;
  paused = false; pauseMenu.hidden = true; document.body.classList.remove('paused');
  clearInputs();
}
function togglePause() { if (paused) resumeGame(); else pauseGame(); }
pauseBtn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); pauseGame(); });
pauseMenu.addEventListener('pointerdown', e => e.stopPropagation());   // 點選單不要穿透到遊戲畫面
pauseMenu.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const act = b.dataset.act; audioInit();
  if (act === 'resume') resumeGame();
  else if (act === 'restart') { resumeGame(); startGame(); }
  else if (act === 'chars') {                             // 回到這一關的選角畫面
    resumeGame(); state = 'title'; hazards = []; PLATS = LEVEL.plats || []; if (boss) { boss.dk = 0; boss.domain = null; }
    openChars(true);                                      // 直接打開角色卡
  }
  else if (act === 'levels') location.href = 'index.html';  // 回主畫面（選擇關卡）
  else if (act === 'sound') { muted = !muted; try { localStorage.setItem('fg-mute', muted ? '1' : '0'); } catch (e) {} b.textContent = muted ? '音效：關' : '音效：開'; }
  else if (act === 'bench') location.href = `game.html?id=${LEVEL_ID}&bench=2d`;   // 自動玩 12 秒＋分項計時 12 秒（js/perf.js）
  else if (act === 'perf') { const m = (PERF.mode + 1) % 3; PERF.set(m); b.textContent = '效能顯示：' + ['關', '簡單', '詳細'][m]; }
  else if (act === 'help') { pmMain.hidden = true; pmHelp.hidden = false; }
  else if (act === 'back') { pmMain.hidden = false; pmHelp.hidden = true; }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });   // 切到別的 App、分頁 → 自動暫停
if (isTouch && fsBtn.classList.contains('can')) document.body.classList.add('fs-can');

// ---- 省電、不卡 ----
// ① 最多每秒 60 張：120Hz 的手機 requestAnimationFrame 一秒會叫 120 次，畫兩倍的畫面＝兩倍耗電，但遊戲本來就是照時間算的，看不出差別
// ② 標題畫面每秒 30 張、暫停中每秒 5 張（畫面幾乎不動）
// ③ autoQuality：連續 5 秒每秒不到 45 張，才把解析度往下調一級（2 → 1.75 → 1.5），最低 1.5 倍
//    以前最低會降到 1 倍、還記在手機裡 → 手機螢幕是 3 倍像素，1 倍看起來非常糊，而且之後每一關都糊
//    現在：不記在手機裡、每開一場重新從 2 倍開始；開場前 3 秒（剛載入、比較容易卡一下）不算
let lastDraw = 0, qT = 0, qN = 0, qSum = 0, qBad = 0, qSkip = 0;
const Q_MIN = 1.5;
function qualityReset() { renderCap = 2; qT = qN = qSum = qBad = 0; qSkip = 3000; fit(); }
function autoQuality(gap) {
  if (state !== 'play' || paused || cut || document.hidden) { qT = qN = qSum = 0; return; }
  if (qSkip > 0) { qSkip -= gap; return; }
  qSum += Math.min(gap, 100); qN++; qT += gap;
  if (qT < 2500) return;
  const avg = qSum / qN; qT = qN = qSum = 0;
  qBad = avg > 22 ? qBad + 1 : 0;
  if (qBad >= 2 && renderCap > Q_MIN && Math.min(devicePixelRatio || 1, renderCap) > Q_MIN) {
    renderCap = Math.max(Q_MIN, renderCap - .25); qBad = 0;
    fit();
  }
}
function frame(now) {
  const minGap = paused ? 190 : state === 'title' ? 32 : 15.5;
  if (now - lastDraw < minGap) { requestAnimationFrame(frame); return; }
  autoQuality(now - lastDraw); lastDraw = now;
  let dt = Math.min(.05, (now - last) / 1000); last = now;
  document.body.classList.toggle('playing', state === 'play');
  if (paused) { draw(); requestAnimationFrame(frame); return; }   // 暫停中：只畫畫面，什麼都不動
  for (const s of snow) { s.y += (20 + s.z * 50) * dt; s.x += Math.sin(now / 1000 + s.ph) * 8 * dt; if (s.y > VH) { s.y = -4; s.x = rand(0, VW); } }
  impactT = Math.max(0, impactT - dt);                 // 衝擊幀用真實時間倒數（打擊停頓時也會走）
  if (cut) { updateCut(dt); draw(); requestAnimationFrame(frame); return; }   // 奧義演出中：2D 遊戲暫停
  if (state === 'play' || state === 'win' || state === 'lose') {
    if (hitstop > 0) { hitstop -= dt; dt = 0; }          // 停頓：現在只剩奧義開場演出、主角被打到時會用（打中敵人不再停頓）
    slowmo += (1 - slowmo) * Math.min(1, (now - last + 16) / 1000 * .8);
    let k = 1; if (dodgeSlow > 0) { dodgeSlow -= dt; k = .3; }   // 完美閃避：世界放慢到 30%
    acc += dt * (state === 'play' ? k : slowmo);
    while (acc >= STEP) {
      acc -= STEP;
      if (state === 'play') { timer += STEP; if (!(BD.freezePlayer && BD.freezePlayer())) updatePlayer(STEP * (BD.playerTime ? BD.playerTime() : 1)); const es = enemySlowT > 0 ? enemySlowK : 1; enemySlowT = Math.max(0, enemySlowT - STEP); if (boss.exhaust > 0) { boss.exhaust -= STEP * es; boss.flash = Math.max(0, (boss.flash || 0) - STEP); } else BD.update(STEP * es); BD.updateHazards(STEP * es); updateDeflect(STEP); if (typeof DODGE !== 'undefined' && DODGE) dodgeTick(STEP); }   // 力竭（彈刀成功）：Boss 停住 3 秒，丟出去的東西照樣飛（js/deflect.js）   // es：敵人變慢（玄燕撿第 2 把匕首）   // freezePlayer：時停中主角不能動；playerTime：主角的時間倍率（時緩）
      else if (state === 'win') { BD.update(STEP); boss.t -= STEP; }
      updateParts(STEP);
      for (const k in pressed) pressed[k] = false;
    }
    shake = Math.max(0, shake - dt * 40); flash = Math.max(0, flash - dt);
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
