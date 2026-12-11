// =====================================================================
// 通關進度與關卡鎖定（跟溢彩畫一樣的規則）
// 記住過了哪幾關、每關最好的成績（存在這台裝置的瀏覽器裡）。登入帳號後，js/cloud.js 會同步到雲端。
// 規則：第一關永遠可以玩；其他關要先過前一關才會解鎖。管理員帳號登入後全部解鎖。
// =====================================================================
(function () {
  const KEY = 'bc-progress-v1';              // { cleared: [關卡id], best: { 關卡id: { t 秒, hits 受傷次數, char 角色 } } }
  const KEY_RETRY = 'bc-retries-pending-v1'; // 還沒上傳的重開次數 { 關卡id: 次數 }
  const KEY_ADMIN = 'bc-admin-v1';
  const listeners = [];
  let cloudSave = null;      // 登入後由 cloud.js 設定：把新的進度上傳
  let retryUploader = null;  // 登入後由 cloud.js 設定：把重開次數上傳

  const load = (k, def) => { try { const v = JSON.parse(localStorage.getItem(k)); return v && typeof v === 'object' ? v : def; } catch (e) { return def; } };
  const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const okRec = r => r && Number.isFinite(r.t) && Number.isFinite(r.hits);
  // 成績比較：受傷次數少的比較好；一樣的話時間短的比較好
  const better = (a, b) => !okRec(b) || (okRec(a) && (a.hits < b.hits || (a.hits === b.hits && a.t < b.t)));

  let data = load(KEY, {});
  let cleared = new Set((Array.isArray(data.cleared) ? data.cleared : []).filter(Number.isFinite));
  let best = data.best && typeof data.best === 'object' ? data.best : {};
  let pendingRetries = load(KEY_RETRY, {});
  let adminAll = (() => { try { return localStorage.getItem(KEY_ADMIN) === '1'; } catch (e) { return false; } })();

  function save() {
    store(KEY, { cleared: [...cleared].sort((a, b) => a - b), best });
    listeners.forEach(fn => { try { fn(); } catch (e) {} });
  }
  const levelIds = () => (typeof LEVELS !== 'undefined' ? LEVELS.map(l => l.id) : []);

  window.Progress = {
    list: () => [...cleared].sort((a, b) => a - b),
    isCleared: id => cleared.has(id),
    best: id => best[id] || null,
    allBest: () => Object.assign({}, best),

    // 第一關永遠開放；之後要過了前一關（或自己已經過過）才開放
    isUnlocked(id) {
      if (adminAll) return true;
      const ids = levelIds(), i = ids.indexOf(id);
      if (i <= 0) return true;
      return cleared.has(id) || cleared.has(ids[i - 1]);
    },

    // 打倒 Boss：記下過關，成績比以前好就更新；有新東西才上傳
    markCleared(id, rec) {
      if (!Number.isFinite(id)) return;
      const up = {};
      if (!cleared.has(id)) { cleared.add(id); up.cleared = [id]; }
      if (okRec(rec) && better(rec, best[id])) { best[id] = { t: Math.round(rec.t * 100) / 100, hits: rec.hits, char: rec.char || '' }; up.best = { [id]: best[id] }; }
      if (!up.cleared && !up.best) return;
      save();
      if (cloudSave) cloudSave(up).catch(() => {});
    },

    // 把雲端的進度合併進來（兩邊都保留，成績取比較好的），回傳要補傳回雲端的部分
    merge(cloud) {
      const up = { cleared: [], best: {} };
      const cc = new Set((cloud && Array.isArray(cloud.cleared) ? cloud.cleared : []).filter(Number.isFinite));
      const cb = cloud && cloud.best && typeof cloud.best === 'object' ? cloud.best : {};
      cc.forEach(id => cleared.add(id));
      cleared.forEach(id => { if (!cc.has(id)) up.cleared.push(id); });
      for (const k of new Set([...Object.keys(cb), ...Object.keys(best)])) {
        if (better(cb[k], best[k])) best[k] = cb[k];
        else if (okRec(best[k]) && better(best[k], cb[k])) up.best[k] = best[k];
      }
      save();
      return up;
    },

    // ----- 重開次數（給管理員看哪一關最難）-----
    // 輸了再打、或暫停選「重新開始」都算一次。沒登入先存在這台裝置，登入後補上傳。
    addRetry(id) {
      if (!Number.isFinite(id)) return;
      pendingRetries[id] = (pendingRetries[id] || 0) + 1;
      store(KEY_RETRY, pendingRetries);
      this.flushRetries();
    },
    flushRetries() {
      if (!retryUploader || !Object.keys(pendingRetries).length) return;
      const batch = pendingRetries;
      pendingRetries = {}; store(KEY_RETRY, pendingRetries);
      retryUploader(batch).catch(() => {           // 上傳失敗就放回去，下次再試
        for (const [k, v] of Object.entries(batch)) pendingRetries[k] = (pendingRetries[k] || 0) + v;
        store(KEY_RETRY, pendingRetries);
      });
    },
    setRetryUploader(fn) { retryUploader = fn; this.flushRetries(); },

    // 登出時清空這台裝置的進度，下一個人從第一關開始
    reset() { cleared = new Set(); best = {}; pendingRetries = {}; store(KEY_RETRY, pendingRetries); this.setAdmin(false); },

    setAdmin(on) {
      adminAll = !!on;
      try { on ? localStorage.setItem(KEY_ADMIN, '1') : localStorage.removeItem(KEY_ADMIN); } catch (e) {}
      save();
    },
    isAdmin: () => adminAll,
    setCloud(fn) { cloudSave = fn; },
    onChange(fn) { listeners.push(fn); }
  };

  // ===== 作弊指令：解除前 n 關的封鎖（跟溢彩畫一樣）=====
  // 用法：瀏覽器按右鍵「檢查」→ Console（主控台）→ 輸入 unlock(3) 按 Enter
  // 會把第 1～n 關標成已通過（第 n+1 關跟著解鎖，不會有成績）；有登入的話會一起存到帳號。最多前 UNLOCK_MAX 關。
  const UNLOCK_MAX = 5;
  window.unlock = window.解鎖 = function (n = 3) {
    n = Math.floor(Number(n));
    if (!(n > 0)) { console.log(`用法：unlock(3) 解除前 3 關（最多 ${UNLOCK_MAX} 關）`); return; }
    if (n > UNLOCK_MAX) { console.log(`最多只能解除前 ${UNLOCK_MAX} 關，已改成解除前 ${UNLOCK_MAX} 關。`); n = UNLOCK_MAX; }
    const ids = levelIds().slice(0, n).filter(id => !cleared.has(id));
    ids.forEach(id => cleared.add(id));
    save();
    if (ids.length && cloudSave) cloudSave({ cleared: ids }).catch(() => {});
    console.log(`已解除前 ${Math.min(n, levelIds().length)} 關的封鎖` + (cloudSave ? '，並存到帳號。' : '。（沒有登入，只存在這台裝置）'));
  };

  // 另一個分頁改了進度（例如在遊戲頁過關），選關頁也跟著更新
  window.addEventListener('storage', e => {
    if (e.key !== KEY) return;
    data = load(KEY, {});
    cleared = new Set((Array.isArray(data.cleared) ? data.cleared : []).filter(Number.isFinite));
    best = data.best && typeof data.best === 'object' ? data.best : {};
    listeners.forEach(fn => { try { fn(); } catch (e2) {} });
  });
})();
