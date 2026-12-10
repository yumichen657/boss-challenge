// =====================================================================
// 角色欣賞（game.html?view）
//   ・場地：練習木樁（bosses/dummy.js），不會反擊、打不死 → 可以盡情試招
//   ・右上角面板：角色名字、介紹，‹ › 直接換角色；奧義能量會自己補滿（隨時看得到奧義演出）
//   ・「近看」：鏡頭拉近跟著角色（改的是畫面縮放 scale／offX／offY，所以點擊、瞄準、特效都還是對的）
//   ・「3D 模型」：有 3D 模型的角色（例如紫鳶）可以打開轉轉看，播放每一招的動作（js/model3d.js 的 M3D.viewer）
// =====================================================================
(() => {
if (!VIEW) return;
document.body.classList.add('view');
const ids = Object.keys(CHARACTERS);
const q = new URLSearchParams(location.search).get('c');
if (q && CHARACTERS[q]) charId = q;

// ---- 面板 ----
const panel = document.createElement('div'); panel.id = 'viewPanel';
panel.innerHTML = `
  <div class="vp-head"><button class="vp-arrow" data-d="-1" aria-label="上一個角色">‹</button><b class="vp-name"></b><button class="vp-arrow" data-d="1" aria-label="下一個角色">›</button><button class="vp-fold" aria-label="收起">–</button></div>
  <div class="vp-body">
    <div class="vp-tag"></div>
    <div class="vp-stats"></div>
    <div class="vp-desc"></div>
    <div class="vp-btns"><button data-act="model">3D 模型</button><button data-act="zoom">近看</button><button data-act="home">回主畫面</button></div>
    <div class="vp-tip"></div>
  </div>`;
document.body.appendChild(panel);
const $ = s => panel.querySelector(s);
panel.addEventListener('pointerdown', e => e.stopPropagation());   // 點面板不要變成攻擊
panel.addEventListener('touchstart', e => e.stopPropagation(), { passive: true });

function fill() {
  const C = CHARACTERS[charId];
  panel.style.setProperty('--c', C.main);
  $('.vp-name').textContent = C.name;
  $('.vp-tag').textContent = C.tag;
  const n = Object.keys((C.atks) || ATKS).filter(k => /^n\d$/.test(k)).length;
  $('.vp-stats').innerHTML = `<span>血量 ${C.maxHp || 8}</span><span>速度 ${Math.round((C.speed || 1) * 100)}%</span><span>${C.noAtk ? '沒有普攻' : '普攻 ' + n + ' 段'}</span>`;
  $('.vp-desc').innerHTML = C.desc;                          // 角色檔案裡的介紹（自己寫的文字，含 <br>）
  $('[data-act=model]').hidden = !(window.M3D && M3D.has && M3D.has(charId));
  $('.vp-tip').textContent = isTouch ? '奧義能量會自己補滿・打木樁試試看' : '奧義能量會自己補滿・Q 放奧義・E 技能';
}
const pick0 = pickChar;                                   // 從暫停選單的角色卡換角色時，面板也要跟著換
pickChar = id => { pick0(id); fill(); };
function switchChar(d) {
  const i = (ids.indexOf(charId) + d + ids.length) % ids.length;
  pickChar(ids[i]); startGame(); fill(); audioInit();
  try { history.replaceState(null, '', `game.html?view&c=${charId}`); } catch (e) {}
}
panel.querySelectorAll('.vp-arrow').forEach(b => b.addEventListener('click', () => switchChar(+b.dataset.d)));
$('.vp-fold').addEventListener('click', () => { panel.classList.toggle('folded'); $('.vp-fold').textContent = panel.classList.contains('folded') ? '＋' : '–'; });
$('[data-act=home]').addEventListener('click', () => { location.href = 'index.html'; });
let zoomOn = false;
$('[data-act=zoom]').addEventListener('click', e => { zoomOn = !zoomOn; e.currentTarget.textContent = zoomOn ? '看全場' : '近看'; e.currentTarget.classList.toggle('on', zoomOn); });
$('[data-act=model]').addEventListener('click', () => openModel());
addEventListener('keydown', e => { if (mv.hidden && (e.key === '[' || e.key === ']')) switchChar(e.key === '[' ? -1 : 1); });

// ---- 鏡頭拉近：每一幀照「原本的縮放」乘上倍率，再把角色放在畫面中間（不超出原本看得到的範圍）----
let base = null, z = 1;
const grab = () => { base = { scale, offX, offY }; };
addEventListener('resize', () => { grab(); }); addEventListener('orientationchange', () => setTimeout(grab, 300));
grab();
function camera(dt) {
  const target = zoomOn && state === 'play' ? 2.1 : 1;
  z += (target - z) * Math.min(1, dt * 5);
  if (Math.abs(z - target) < .002) z = target;
  if (z === 1) { scale = base.scale; offX = base.offX; offY = base.offY; return; }
  scale = base.scale * z;
  const cx = player.x + player.w / 2, cy = player.y + player.h * .35;
  let ox = SW / (2 * scale) - cx, oy = SH * .52 / scale - cy;
  // 不超出原本的畫面範圍（才不會看到背景外面）
  ox = clamp(ox, SW / scale - SW / base.scale + base.offX, base.offX);
  oy = clamp(oy, SH / scale - SH / base.scale + base.offY, base.offY);
  // 從原本的畫面平滑過渡到拉近的畫面
  const k = (z - 1) / (2.1 - 1);
  offX = base.offX + (ox - base.offX) * Math.min(1, k * 1.2); offY = base.offY + (oy - base.offY) * Math.min(1, k * 1.2);
}

// ---- 奧義能量、技能慢慢自己補滿 ----
function refill(dt) {
  if (state !== 'play' || !player || cut) return;
  if (player.buffT <= 0 && player.mp < 100) player.mp = Math.min(100, player.mp + dt * 30);
  if (player.hp < player.maxHp) player.hp = player.maxHp;
}

// 接在原本的畫面函式前面（game.js 的 frame() 每一幀都會呼叫 draw）
const draw0 = draw; let lt = performance.now();
draw = function () {
  const now = performance.now(), dt = Math.min(.05, (now - lt) / 1000); lt = now;
  if (!paused && mv.hidden) refill(dt);
  if (player) camera(dt);
  draw0();
};

// ---- 3D 模型視窗 ----
const mv = document.createElement('div'); mv.id = 'modelView'; mv.hidden = true;
mv.innerHTML = `
  <div class="mv-head"><b class="mv-name"></b><span class="mv-hint"></span><button class="mv-close" aria-label="關閉">✕</button></div>
  <canvas class="mv-cv"></canvas><div class="mv-load">模型載入中…</div>
  <div class="mv-bar"><button data-d="-1" aria-label="上一個動作">‹</button><span class="mv-move"></span><button data-d="1" aria-label="下一個動作">›</button><button class="mv-spin on">自動旋轉</button></div>`;
document.body.appendChild(mv);
mv.addEventListener('pointerdown', e => e.stopPropagation());
mv.addEventListener('touchstart', e => e.stopPropagation(), { passive: true });
const mq = s => mv.querySelector(s);

// 動作清單：站姿＋角色的每一招（照角色檔案的關鍵影格播放）＋跳、衝刺
const LABEL = { n1: '普攻第 1 段', n2: '普攻第 2 段', n3: '普攻第 3 段', n4: '普攻第 4 段', n5: '普攻第 5 段', air: '空中攻擊', cast: '施放技能', sky: '奧義', fl: '連刺' };
function moveList(id) {
  const C = CHARACTERS[id], A = C.atks || ATKS, list = [{ name: '站姿', keys: null }];
  for (const k in A) { if (C.noAtk && /^(n\d|air)$/.test(k)) continue; const keys = (A[k].keys || []).filter(x => POSES[x[1]]); if (keys.length) list.push({ name: LABEL[k] || k, keys }); }
  list.push({ name: '跳躍', keys: [[.25, 'jump', 'out'], [.55, 'fall', 'io']] });
  list.push({ name: '衝刺', keys: [[.12, 'dash', 'out'], [.45, 'dash', 'lin']] });
  return list;
}
const KEYS = ['hx', 'hy', 't', 'aU', 'aL', 'bU', 'bL', 'lT', 'lS', 'rT', 'rS', 'sw'];
const ease = (e, k) => e === 'lin' ? k : e === 'out' ? 1 - (1 - k) * (1 - k) * (1 - k) : k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
const lerpA = (a, b, k) => a + (b - a) * k;
let moves = [], mi = 0, mt = 0, view = null;
// 播放：從站姿照關鍵影格做出動作，做完停一下再回站姿，然後重播
function poseAt(dt) {
  const M = moves[mi]; mt += dt;
  const idle = Object.assign({ hx: 0 }, IDLE);
  if (!M || !M.keys) { const P = Object.assign({}, idle); P.t += Math.sin(mt * 2) * .02; P.aU += Math.sin(mt * 2) * .04; return P; }   // 站姿：輕輕呼吸
  const end = M.keys[M.keys.length - 1][0], total = end + .5 + .35;
  const t = mt % total;
  const frames = [[0, idle, 'io'], ...M.keys.map(([kt, nm, e]) => [kt, Object.assign({ hx: 0, hy: IDLE.hy }, POSES[nm]), e])];
  if (t >= end + .5) { const k = ease('io', (t - end - .5) / .35), last = frames[frames.length - 1][1], P = {}; KEYS.forEach(n => P[n] = lerpA(last[n] ?? idle[n], idle[n], k)); return P; }
  for (let i = 1; i < frames.length; i++) {
    const [t0, p0] = frames[i - 1], [t1, p1, e] = frames[i];
    if (t <= t1 || i === frames.length - 1) {
      const k = t1 > t0 ? ease(e, clamp((t - t0) / (t1 - t0), 0, 1)) : 1, P = {};
      KEYS.forEach(n => P[n] = lerpA(p0[n] ?? idle[n], p1[n] ?? idle[n], k));
      return P;
    }
  }
  return idle;
}
function showMove() { mq('.mv-move').textContent = `${moves[mi].name}（${mi + 1} / ${moves.length}）`; mt = 0; }
async function openModel() {
  if (!window.M3D || !M3D.viewer) return;
  const C = CHARACTERS[charId];
  mv.hidden = false; paused = true; clearInputs();          // 打開時遊戲先停住
  mv.style.setProperty('--c', C.main);
  mq('.mv-name').textContent = `${C.name}・3D 模型`;
  mq('.mv-hint').textContent = isTouch ? '手指拖曳旋轉' : '拖曳旋轉・滾輪縮放';
  moves = moveList(charId); mi = 0; showMove();
  mq('.mv-load').hidden = false; mq('.mv-load').textContent = '模型載入中…';
  try { view = await M3D.viewer(charId, mq('.mv-cv'), poseAt); mq('.mv-load').hidden = true; if (mv.hidden) closeModel(); }
  catch (e) { console.warn(e); mq('.mv-load').textContent = '這台裝置打不開 3D 模型'; }
}
function closeModel() {
  mv.hidden = true; if (view) { view.close(); view = null; }
  paused = false; last = performance.now();
  mq('.mv-spin').classList.add('on');
}
mq('.mv-close').addEventListener('click', closeModel);
mv.querySelectorAll('.mv-bar [data-d]').forEach(b => b.addEventListener('click', () => { mi = (mi + +b.dataset.d + moves.length) % moves.length; showMove(); }));
mq('.mv-spin').addEventListener('click', e => { const on = !e.currentTarget.classList.contains('on'); e.currentTarget.classList.toggle('on', on); if (view) view.spin(on); });
addEventListener('keydown', e => {
  if (mv.hidden) return;
  if (e.key === 'Escape') { e.stopImmediatePropagation(); closeModel(); }
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { mi = (mi + (e.key === 'ArrowLeft' ? -1 : 1) + moves.length) % moves.length; showMove(); }
}, true);
// 3D 模組是 type="module"，會比這個檔案晚載入 → 等它好了再決定要不要顯示「3D 模型」按鈕
const waitM3D = setInterval(() => { if (window.M3D) { clearInterval(waitM3D); fill(); } }, 200);

// ---- 一進來就開始（不用標題畫面）----
pickChar(charId); startGame(); fill();
})();
