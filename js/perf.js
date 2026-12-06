// =====================================================================
// 效能顯示與效能測試
//
// 效能顯示（暫停選單，或網址加 ?perf=1／?perf=2）
//   簡單：每秒幾張、每幀程式花幾毫秒、畫質、WebGL 還是 2D（不影響速度）
//   詳細：每一項畫完都逼顯示卡畫完再計時 → 看得出卡在哪一項（會讓遊戲變慢，數字只看「比例」）
//         只逼「那一項用到的畫布」：2D 的東西只等 2D 畫布、背景只等背景層、光暈等光暈層；遊戲邏輯不用等顯示卡
//         （以前每一項都把三張畫布全部等一遍，WebGL 模式光是「等」就花掉幾十毫秒，數字不準）
//
// 效能測試（暫停選單的「效能測試」，或網址 ?bench=2d）
//   ① 自動玩 12 秒（正常速度）→ 每秒張數、卡頓、最卡的幾幀當時的狀況
//   ①' （網址加 &full=1 才跑）再玩 12 秒但不用特效圖庫＝對照組；② 分項計時也只有 full=1 才跑
//   ② 重新載入，再玩 12 秒「分項計時」（每一項逼顯示卡畫完）→ 用手機自己的顯示卡量出：每一項平均花多少、最慢的幀裡誰最重
//   （?bench=gl 可以單獨測 WebGL）測試時角色不會死、畫質固定 2 倍（不會自動降）
// =====================================================================
const PERF = (() => {
  const Q = new URLSearchParams(location.search), BENCH = Q.get('bench');
  let mode = +(Q.get('perf') ?? (() => { try { return localStorage.getItem('bc_perf') || 0; } catch (e) { return 0; } })()) || 0;
  if (BENCH) mode = BENCH === 'prof' ? 2 : 1;
  const box = document.createElement('div'); box.id = 'perfBox'; box.hidden = !mode; document.body.appendChild(box);
  const T = {}; let frames = 0, jsSum = 0, jsMax = 0, t0 = performance.now(), drawSum = 0;
  const c2 = cv.getContext('2d'), px = new Uint8Array(4);
  const wait2D = () => c2.getImageData(0, 0, 1, 1);
  const waitGL = i => { if (GLR.on && GLR._ctx) { const c = GLR._ctx[i]; c.readPixels(0, 0, 1, 1, c.RGBA, c.UNSIGNED_BYTE, px); } };
  const GROUP = { updatePlayer: '邏輯', 'BD.update': '邏輯', 'BD.updateHazards': '邏輯', updateParts: '邏輯',
    drawBossTele: 'Boss', 'BD.draw': 'Boss', drawTeleBack: 'Boss', drawTeleFront: 'Boss', drawTeleRelease: 'Boss',
    'BD.drawHazards': '招式', 'BD.drawBack': '招式', 'BD.drawFront': '招式', drawPlayerFaded: '角色', drawParts: '粒子',
    drawGlowLayer: '光暈', drawUI: '介面', drawLock: '介面', drawAim: '介面', drawAir: '介面', drawPlats: '介面', 'GLR.drawBack': '背景' };
  // 每一項要等哪張畫布：0＝不用等（遊戲邏輯）、'2d'、'back'（背景層）、'glow'（2D＋光暈層）
  const WAIT = l => GROUP[l] === '邏輯' ? 0 : l === 'GLR.drawBack' ? 'back' : l === 'drawGlowLayer' ? 'glow' : '2d';
  const doWait = w => { if (w === '2d') wait2D(); else if (w === 'back') waitGL(0); else if (w === 'glow') { wait2D(); waitGL(1); } };
  let depth = 0, wrapped = false;
  function wrap(obj, name, label) {
    const f = obj[name]; if (typeof f !== 'function') return;
    const w = WAIT(label);
    obj[name] = function () {
      if (mode < 2 || depth > 0) return f.apply(this, arguments);
      depth++; doWait(w); const s = performance.now();
      try { return f.apply(this, arguments); } finally { doWait(w); const k = GROUP[label]; T[k] = (T[k] || 0) + performance.now() - s; depth--; }
    };
  }
  function wrapAll() {
    if (wrapped) return; wrapped = true;
    for (const n of ['updatePlayer', 'updateParts', 'drawBossTele', 'drawTeleBack', 'drawTeleFront', 'drawTeleRelease', 'drawPlayerFaded', 'drawParts', 'drawGlowLayer', 'drawUI', 'drawLock', 'drawAim', 'drawAir', 'drawPlats']) wrap(window, n, n);
    for (const n of ['update', 'updateHazards', 'draw', 'drawHazards', 'drawBack', 'drawFront']) wrap(BD, n, 'BD.' + n);
    if (GLR.on) wrap(GLR, 'drawBack', 'GLR.drawBack');
    const d0 = window.draw;
    window.draw = function () { if (mode < 2) return d0(); wait2D(); const s = performance.now(); try { d0(); } finally { wait2D(); drawSum += performance.now() - s; } };
  }

  // ---- 效能測試 ----
  const B = BENCH ? { warm: 2000, len: 12000, t: 0, n: 0, js: 0, gaps: [], last: 0, spikes: [], seen: new Set(), prev: null, prof: [] } : null;
  // 卡頓記錄：每一幀記下「畫面上有什麼」，如果下一幀間隔超過 34 毫秒，就把上一幀的狀況記起來
  //   js：那一幀程式花多久（很大＝程式算太久；很小＝是顯示卡畫不完、或瀏覽器在清記憶體）
  //   新：那一幀第一次出現的招式／特效（第一次畫某種東西，瀏覽器要先準備，常常會頓一下）
  function snapCtx(js) {
    const hz = {}; for (const h of hazards || []) if (!h.dead) { const k = h.type || (h.fx ? 'fx' : '?'); hz[k] = (hz[k] || 0) + 1; }
    const fresh = []; for (const k in hz) if (!B.seen.has(k)) { B.seen.add(k); fresh.push(k); }
    const ps = player || {};
    const fl = []; if (impactT > 0) fl.push('衝擊幀'); if (shake > 6) fl.push('震動'); if (typeof cut !== 'undefined' && cut) fl.push('奧義');
    if (ps.atk) fl.push('攻擊:' + ps.atk.id); if (ps.dashT > 0) fl.push('閃避'); if (ps.hurtT > 0) fl.push('受傷');
    return { js, st: boss ? boss.st : '', ph: boss ? boss.phase : 0, hz, parts: (parts || []).length, fresh, fl };
  }
  function benchFrame(now, js) {
    if (state === 'title' && !B.start) { startGame(); B.start = now; B.last = now; return; }
    if (state !== 'play' || paused) { if (state === 'win' || state === 'lose') startGame(); B.last = now; return; }
    // 機器人：靠近 Boss、亂按攻擊／跳／閃避；角色不會死、Boss 也不會死
    player.hp = player.maxHp; if (boss.hp < boss.maxHp * .15) boss.hp = boss.maxHp * .6;
    const bx = boss.x + boss.w / 2, q = player.x + player.w / 2;
    keys.left = q > bx + 110; keys.right = q < bx - 110;
    const r = Math.random(); if (r < .08) pressed.attack = true; else if (r < .1) pressed.jump = true; else if (r < .115) pressed.dash = true;
    const el = now - B.start;
    box.innerHTML = `效能測試（${{ prof: '3／3 分項計時', nospr: '2／3 舊畫法對照', '2d': '1／3 新畫法', gl: 'WebGL' }[BENCH] || BENCH}）… 還有 ${Math.max(0, Math.ceil((B.warm + B.len - el) / 1000))} 秒，不用操作`;
    if (BENCH === 'prof') {                                   // 分項計時：這一幀每一項花多少（T、drawSum 每幀清掉）
      const f = { draw: drawSum }; for (const k in T) { f[k] = T[k]; delete T[k]; } drawSum = 0;
      if (el >= B.warm) B.prof.push(f);
    }
    if (el < B.warm) { B.last = now; B.prev = snapCtx(js); return; }
    const gap = now - B.last;
    B.n++; B.js += js; B.gaps.push(gap); B.last = now;
    if (gap > 34 && B.prev) B.spikes.push(Object.assign({ ms: gap, jsNow: js }, B.prev));
    B.prev = snapCtx(js);
    if (el >= B.warm + B.len) benchDone();
  }
  function benchDone() {
    B.done = true;
    const g = B.gaps.slice().sort((a, b) => a - b), sec = B.gaps.reduce((a, b) => a + b, 0) / 1000;
    const res = { fps: B.n / sec, js: B.js / B.n, p95: g[Math.floor(g.length * .95)] || 0, worst: g[g.length - 1] || 0, jank: g.filter(x => x > 34).length / sec,
      cap: Math.min(devicePixelRatio || 1, renderCap), px: cv.width + '×' + cv.height,
      spikes: B.spikes.sort((a, b) => b.ms - a.ms).slice(0, 6), prof: BENCH === 'prof' ? profSummary(B.prof) : null };
    let all = {}; try { all = JSON.parse(localStorage.getItem('bc_bench') || '{}'); } catch (e) {}
    if (BENCH === '2d' || BENCH === 'gl') all = {};
    all[BENCH] = res; all.level = LEVEL_ID;
    try { localStorage.setItem('bc_bench', JSON.stringify(all)); } catch (e) {}
    // 只有網址加 &full=1 才接著跑對照組和分項計時（手機上分項計時要一直等顯示卡，太慢、數字也不準；2026-12-07 實測新舊畫法一樣都穩 60）
    const FULL = Q.get('full') === '1';
    if (FULL && BENCH === '2d') { location.replace(`game.html?id=${LEVEL_ID}&bench=nospr&full=1`); return; }
    if (FULL && BENCH === 'nospr') { location.replace(`game.html?id=${LEVEL_ID}&bench=prof&full=1`); return; }
    showBench(all);
  }
  function spikeList(r, name) {                              // 最卡的幾幀：當時畫面上有什麼
    if (!r || !r.spikes || !r.spikes.length) return r ? `<div class="bb-s"><b>${name}</b>：沒有超過 34 毫秒的幀</div>` : '';
    const hzs = o => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => k + '×' + v).join(' ') || '無';
    return `<div class="bb-s"><b>${name} 最卡的幀</b>` + r.spikes.map(x => `<div>${x.ms.toFixed(0)} ms｜程式 ${x.js.toFixed(1)}→${x.jsNow.toFixed(1)}｜${x.ph}階 ${x.st}｜招式 ${hzs(x.hz)}｜粒子 ${x.parts}${x.fresh.length ? '｜<i>第一次:' + x.fresh.join(',') + '</i>' : ''}${x.fl.length ? '｜' + x.fl.join(' ') : ''}</div>`).join('') + '</div>';
  }
  function profSummary(F) {                                  // 每一項：平均、最慢 10% 的幀裡的平均
    if (!F.length) return null;
    const keys = new Set(); for (const f of F) for (const k in f) if (k !== 'draw') keys.add(k);
    const other = f => { let s = 0; for (const k in f) if (k !== 'draw' && k !== '邏輯') s += f[k]; return Math.max(0, f.draw - s); };
    const slow = F.slice().sort((a, b) => b.draw - a.draw).slice(0, Math.max(1, Math.floor(F.length / 10)));
    const avg = (A, fn) => A.reduce((s, f) => s + fn(f), 0) / A.length;
    const rows = [...keys].map(k => [k, avg(F, f => f[k] || 0), avg(slow, f => f[k] || 0)]);
    rows.push(['背景＋其他', avg(F, other), avg(slow, other)]);
    rows.sort((a, b) => b[2] - a[2]);
    return { draw: avg(F, f => f.draw), drawSlow: avg(slow, f => f.draw), rows };
  }
  function profTable(P) {
    if (!P) return '';
    return `<div class="bb-s"><b>分項計時（手機顯示卡實測；每一項都逼它畫完，所以總數會比平常大，只看比例）</b>
      <table class="bb-p"><tr><th>項目</th><th>平均</th><th>最慢的 10% 幀</th></tr>` +
      P.rows.map(([k, a, s]) => `<tr><td>${k}</td><td>${a.toFixed(1)}</td><td>${s.toFixed(1)}</td></tr>`).join('') +
      `<tr><td>畫圖合計</td><td>${P.draw.toFixed(1)}</td><td>${P.drawSlow.toFixed(1)}</td></tr></table></div>`;
  }
  function showBench(all) {
    paused = true; box.hidden = true;
    const row = (k, name) => { const r = all[k]; if (!r) return `<tr><td>${name}</td><td colspan=5>沒有資料</td></tr>`;
      return `<tr><td>${name}</td><td><b>${r.fps.toFixed(1)}</b></td><td>${r.js.toFixed(1)} ms</td><td>${r.p95.toFixed(0)} ms</td><td>${r.worst.toFixed(0)} ms</td><td>${r.jank.toFixed(1)}</td></tr>`; };
    const r2 = all['2d'] || {};
    const d = document.createElement('div'); d.id = 'benchBox';
    d.innerHTML = `<div class="bb-t">效能測試結果（第 ${all.level} 關，畫質 ${r2.cap || '?'}x，${r2.px || ''}）</div>
      <table><tr><th></th><th>每秒張數</th><th>程式</th><th>95% 的幀</th><th>最卡一幀</th><th>每秒卡頓</th></tr>${all.gl ? row('gl', 'WebGL') : ''}${row('2d', all.nospr ? '新（特效圖庫）' : '這支手機')}${all.nospr ? row('nospr', '舊（不用圖庫）') : ''}</table>
      ${spikeList(all.gl, 'WebGL')}${spikeList(all['2d'], all.nospr ? '新' : '這支手機')}${spikeList(all.nospr, '舊')}${profTable(all.prof && all.prof.prof)}
      <div class="bb-n">每秒張數越高越好（最多 60）。「95% 的幀」＝大部分的幀在幾毫秒內畫完（16.7＝60 張）。「每秒卡頓」＝每秒有幾幀超過 34 毫秒。截圖傳給 Claude 就可以。</div>
      <div class="bb-b"><button data-b="again">再測一次</button><button data-b="back">回到遊戲</button></div>`;
    document.body.appendChild(d);
    d.addEventListener('click', e => { const b = e.target.dataset.b; if (b === 'again') location.replace(`game.html?id=${LEVEL_ID}&bench=2d`); else if (b === 'back') location.replace(`game.html?id=${LEVEL_ID}`); });
  }
  if (BENCH) { window.autoQuality = () => {}; renderCap = 2; fit(); }

  // 每一幀呼叫：js＝這一幀程式花的時間
  function tick(js, now) {
    if (B && !B.done) { benchFrame(now, js); return; }
    if (!mode) return;
    frames++; jsSum += js; jsMax = Math.max(jsMax, js);
    if (now - t0 < 1000) return;
    const sec = (now - t0) / 1000, fps = frames / sec;
    let html = `<b>${Math.round(fps)}</b> fps　程式 ${(jsSum / frames).toFixed(1)} ms（最慢 ${jsMax.toFixed(0)}）　${GLR.on ? 'WebGL' : '2D'}　畫質 ${Math.min(devicePixelRatio || 1, renderCap)}x`;
    if (mode >= 2) {
      const all = drawSum / frames; let known = 0; const rows = [];
      for (const k in T) { const v = T[k] / frames; if (k !== '邏輯') known += v; rows.push([k, v]); }
      rows.push([GLR.on ? '其他' : '背景＋其他', Math.max(0, all - known)]);
      rows.sort((a, b) => b[1] - a[1]);
      html += `<br>畫圖 ${all.toFixed(1)} ms：` + rows.map(([k, v]) => `${k} ${v.toFixed(1)}`).join('　');
      for (const k in T) delete T[k]; drawSum = 0;
    }
    box.innerHTML = html; frames = 0; jsSum = 0; jsMax = 0; t0 = now;
  }
  function set(m) { mode = m; box.hidden = !m; try { localStorage.setItem('bc_perf', m); } catch (e) {} if (m >= 2) wrapAll(); }
  if (mode >= 2) wrapAll();
  // 每一幀程式花多少時間：把 game.js 的 frame 包起來量（frame 裡面用名字呼叫自己，所以換掉全域的 frame 就好）
  const f0 = window.frame;
  window.frame = function (now) { const s = performance.now(), before = lastDraw; f0(now); if (lastDraw !== before) tick(performance.now() - s, now); };
  return { set, get mode() { return mode; } };
})();
