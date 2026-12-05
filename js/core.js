// =====================================================================
// 核心：畫面大小、工具函式、音效、遊戲狀態、角色／Boss 的登記表
// 其他檔案都會用到這裡的東西，所以要最先載入
// =====================================================================
const cv = document.getElementById('game'); let g = cv.getContext('2d');   // g 會暫時切換到發光層，所以用 let
// 保險：半徑算出負數時（極少數特效的邊界情況）瀏覽器會直接報錯、整個畫面停住，這裡一律把半徑夾到 0 以上
{ const P = CanvasRenderingContext2D.prototype, arc0 = P.arc, ell0 = P.ellipse;
  P.arc = function (x, y, r, a0, a1, ccw) { return arc0.call(this, x, y, r > 0 ? r : 0, a0, a1, ccw); };
  P.ellipse = function (x, y, rx, ry, rot, a0, a1, ccw) { return ell0.call(this, x, y, rx > 0 ? rx : 0, ry > 0 ? ry : 0, rot, a0, a1, ccw); }; }
const VW = 1440, VH = 810, GROUND = 740;          // 場地大小（比原本大 1.5 倍＝鏡頭拉遠），實際會依螢幕縮放
let scale = 1, dpr = 1, SW = 960, SH = 540, offX = 0, offY = 0, UIU = 1, BAND = 0;
// 填滿整個螢幕：用螢幕寬度決定縮放，畫面比較寬的手機就把上方天空裁掉一點（最多 200），
// 再寬的話左右用背景補；比較方的平板則是上方多露出一些天空
// 瀏海、動態島、Home 指示條的安全區域（iPhone 橫拿時左右會有缺口）：用一個看不到的 div 量 env(safe-area-inset-*)
const safeProbe = document.createElement('div');
safeProbe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
document.documentElement.appendChild(safeProbe);
let SAFE = { t: 0, r: 0, b: 0, l: 0 };
let renderCap = 2;
try { const v = parseFloat(localStorage.getItem('bc_renderCap')); if (v >= 1 && v <= 2) renderCap = v; } catch (e) {}   // 上次調低過就從那裡開始
function fit() {
  // 最多用 2 倍像素：3 倍的手機（很多 iPhone、Android）每一幀要畫的像素是 2 倍的 2.25 倍，看起來差不多但卡很多
  // renderCap：手機跑不動（每秒不到 45 張）時會自動往下調（2 → 1.5 → 1.25 → 1），見 game.js 的 autoQuality
  dpr = Math.min(window.devicePixelRatio || 1, renderCap);
  SW = innerWidth; SH = innerHeight;
  document.documentElement.style.setProperty('--vh', SH / 100 + 'px');   // 實際看得到的高度（iPhone Safari 的 vh 會算錯）
  const cs = getComputedStyle(safeProbe);
  SAFE = { t: parseFloat(cs.paddingTop) || 0, r: parseFloat(cs.paddingRight) || 0, b: parseFloat(cs.paddingBottom) || 0, l: parseFloat(cs.paddingLeft) || 0 };
  // 手機：畫面最下面留一條「操作區」（加厚的冰地），地面線畫在操作區上緣，戰鬥區整個往上抬
  const touchUI = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  BAND = touchUI ? Math.round(Math.min(64, SH * .15)) : 0;
  const AH = SH - BAND;                                  // 戰鬥區的高度
  scale = SW / VW; offY = AH / scale - GROUND; offX = 0;
  if (offY < -200) { scale = AH / (GROUND - 200); offY = -200; offX = (SW / scale - VW) / 2; }
  if (!touchUI && offY > VH - GROUND) offY = SH / scale - VH;   // 電腦：維持原本的貼底
  UIU = Math.max(.9, Math.min(1.6, Math.min(SW / 960, SH / 540)));   // 介面的縮放單位
  cv.width = Math.round(SW * dpr); cv.height = Math.round(SH * dpr);
  const f3 = document.getElementById('fx3d'), d3 = Math.min(dpr, 2);
  if (f3) { f3.width = Math.round(SW * d3); f3.height = Math.round(SH * d3); }
}
addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 250)); fit();   // iPhone 轉向後尺寸會晚一點才更新
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
if (isTouch) document.body.classList.add('touch');
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const EASE = { io: x => x * x * (3 - 2 * x), out: x => 1 - Math.pow(1 - x, 3), lin: x => x };
const PI = Math.PI, TAU = PI * 2;

// 登記表：characters/ 和 bosses/ 資料夾裡的每個檔案，會把自己登記到這裡
const CHARACTERS = {};
const BOSSES = {};
let LEVEL = null, BD = null;            // 目前的關卡、目前 Boss 的定義（由 game.js 依網址的 ?id= 決定）
let PLATS = [];                         // 這一關的樓層（從 levels.js 讀）
let charId = 'yuan';
const TH = () => CHARACTERS[player ? player.char : charId];   // 目前角色的資料（配色、技能…）
function surfaceY(x) { let y = GROUND; for (const pl of PLATS) if (x > pl.x && x < pl.x + pl.w) y = Math.min(y, pl.y); return y; }
// 世界座標 → 螢幕座標的方框
const toScreen = r => ({ x: (r.x + offX) * scale, y: (r.y + offY) * scale, w: r.w * scale, h: r.h * scale });

// ---------------------------------------------------------------------
// 音效：用 Web Audio 現場合成，不需要音檔
// ---------------------------------------------------------------------
let ac = null;
function audioInit() {
  goFullscreen();
  if (!ac) {
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {}
    if (ac) { try { const s = ac.createBufferSource(); s.buffer = ac.createBuffer(1, 1, 22050); s.connect(ac.destination); s.start(0); } catch (e) {} }   // iPhone：要在點擊的當下放一個無聲的聲音，之後的音效才會出來
  }
  if (ac && ac.state !== 'running') ac.resume?.().catch(() => {});   // iPhone 切出去再回來，音效會被暫停：點一下就恢復
}
let muted = false;                                       // 音效開關（暫停選單裡切換，會記住）
try { muted = localStorage.getItem('fg-mute') === '1'; } catch (e) {}
function tone(freq, dur, type = 'square', vol = .15, slide = 0) {
  if (!ac || muted) return;
  const o = ac.createOscillator(), v = ac.createGain(), t = ac.currentTime;
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
  v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(v); v.connect(ac.destination); o.start(t); o.stop(t + dur);
}
function noiseBurst(dur, vol = .2, hp = 800) {
  if (!ac || muted) return;
  const n = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate), d = n.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain();
  s.buffer = n; f.type = 'highpass'; f.frequency.value = hp; v.gain.value = vol;
  s.connect(f); f.connect(v); v.connect(ac.destination); s.start();
}
const SFX = {
  slash: () => noiseBurst(.08, .12, 2500),
  hit: () => { tone(180, .12, 'square', .12, .5); noiseBurst(.06, .15, 1200); },
  hurt: () => { tone(320, .25, 'sawtooth', .14, .3); },
  jump: () => tone(420, .1, 'sine', .08, 1.6),
  dash: () => noiseBurst(.12, .1, 600),
  slam: () => { tone(70, .4, 'sine', .35, .5); noiseBurst(.25, .25, 200); },
  shatter: () => noiseBurst(.1, .08, 3000),
  roar: () => { tone(90, 1.1, 'sawtooth', .2, .6); tone(135, 1.1, 'sawtooth', .12, .55); },
  warn: () => tone(880, .07, 'sine', .05),
  mark: () => { tone(900, .12, 'triangle', .06, 1.8); noiseBurst(.08, .06, 4000); },
  blink: () => { noiseBurst(.15, .2, 1800); tone(1400, .12, 'sawtooth', .05, .3); },
  burst2: () => { tone(220, .8, 'sawtooth', .1, 3); tone(440, .8, 'triangle', .08, 2); noiseBurst(.5, .15, 2000); },
  ready: () => tone(1320, .08, 'triangle', .04),
  swing: id => { noiseBurst(id === 'n2' ? .1 : .07, .14, id === 'n3' ? 3500 : 2500); tone(id === 'n2' ? 500 : 380, .08, 'triangle', .04, 1.6); },
  charge: () => { tone(300, .3, 'sawtooth', .05, 3); noiseBurst(.3, .05, 5000); },
  heavy: () => { tone(60, .5, 'sine', .4, .5); noiseBurst(.35, .3, 300); tone(1800, .15, 'square', .05, .3); },
  windup: d => { tone(220, d, 'sawtooth', .05, 2.2); tone(880, .12, 'sine', .07); setTimeout(() => tone(880, .12, 'sine', .07), 160); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, .3, 'triangle', .12), i * 140))
};

// ---------------------------------------------------------------------
// 遊戲狀態
// ---------------------------------------------------------------------
let dodgeSlow = 0;   // 完美閃避後的子彈時間（秒，真實時間）
let paused = false;                                      // 暫停中：遊戲不更新，只畫畫面
let endAt = 0, state = 'title', player, boss, hazards, parts, texts, shake = 0, hitstop = 0, slowmo = 1, timer = 0, hitsTaken = 0, flash = 0;
const snow = Array.from({ length: 220 }, () => ({ x: rand(0, VW), y: rand(0, VH), z: Math.random(), ph: rand(0, 6.28) }));
