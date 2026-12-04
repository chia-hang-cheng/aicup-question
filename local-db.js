/* local-db.js — GitHub 公開版用（2026-12-04）
 * 沒有 claude.ai 時，假裝成 claude.use('db'／'user'／'assets')，讓 cloud.js 的場次面板照常使用：
 *   - 場次、講師都存在「這台電腦的這個瀏覽器」（localStorage），不會傳到網路上，別台電腦看不到
 *   - 母版文字（master/content）是匯出時寫死的 window.__MASTER，網頁上不能改
 * 換電腦或清除瀏覽資料，就要重新設定場次。
 * 預設場次：匯出時從 claude.ai 版複製的場次（window.__PRESET，來自 sessions_snapshot.json），
 *   每台電腦一打開就有；在這台電腦改過就以本機為準，刪除只會在這台電腦藏起來。
 */
(function () {
  if (window.claude && window.claude.use) return;          // 在 claude.ai 裡就用真的
  window.__LOCAL_DB = true;
  var KEY = 'aicupq-local-db';
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } }
  function store(o) {
    try { localStorage.setItem(KEY, JSON.stringify(o)); }
    catch (e) { var err = new Error('quota'); err.code = 'quota_exceeded'; throw err; }
  }
  var PRESET = window.__PRESET || {};
  function view(col) {                                       // 預設場次＋本機場次（同 id 以本機為準）
    var out = {}, pre = PRESET[col] || {}, loc = load()[col] || {};
    Object.keys(pre).forEach(function (id) { out[id] = pre[id]; });
    Object.keys(loc).forEach(function (id) { out[id] = loc[id]; });
    Object.keys(out).forEach(function (id) { if (out[id] && out[id].__deleted) delete out[id]; });
    return out;
  }
  function genId() { return 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function clone(x) { return x == null ? x : JSON.parse(JSON.stringify(x)); }

  function doc(path) {
    var parts = path.split('/'), col = parts[0], id = parts[1];
    return {
      id: id,
      get: async function () {
        if (path === 'master/content') { var m = window.__MASTER || null; return { exists: !!m, data: function () { return clone(m); } }; }
        var d = view(col)[id];
        return { exists: !!d, data: function () { return clone(d); } };
      },
      set: async function (body) {
        if (col === 'master') return;                        // 母版不能在公開版改
        var all = load(); all[col] = all[col] || {}; all[col][id] = clone(body); store(all);
      },
      delete: async function () {
        var all = load(); all[col] = all[col] || {};
        if ((PRESET[col] || {})[id]) all[col][id] = { __deleted: true }; else delete all[col][id];
        store(all);
      }
    };
  }
  function collection(col) {
    var q = {
      orderBy: function () { return q; },
      limit: function () { return q; },
      get: async function () {
        var m = view(col);
        var docs = Object.keys(m).map(function (id) { return { id: id, data: function () { return clone(m[id]); } }; });
        docs.sort(function (a, b) { return String(b.data().updated || '').localeCompare(String(a.data().updated || '')); });
        return { docs: docs };
      },
      doc: function (id) { return doc(col + '/' + (id || genId())); }
    };
    return q;
  }
  var db = { doc: doc, collection: collection };
  var user = {
    canEdit: async function () { return false; },           // 母版文字、圖片不能改
    can: async function () { return true; },                // 場次可以新增、修改（只存在本機）
    id: async function () { return 'local'; }
  };
  window.claude = {
    use: async function (name) { return name === 'db' ? db : name === 'user' ? user : null; }
  };
})();
