// Đồng bộ màu đã chọn qua thư mục chung (Google Drive). Mỗi máy chỉ ghi file của mình nên không ghi đè nhau.
const Sync = (() => {
  const KEY = 'bumausync2', MARK = 'bo-mau.json', fs = () => window.cep && window.cep.fs;
  let S = { id: '', name: '', root: '', set: '', own: {}, cache: {} }, E = {}, subs = [], state = { ok: false, msg: '', at: 0 };
  try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  if (!S.id) S.id = 'may-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
  const low = s => String(s || '').trim().toLowerCase();
  const okQ = q => Array.isArray(q) && q.length === 4 && q.every(v => typeof v === 'number' && v >= 0 && v <= 100);
  const okT = t => typeof t === 'number' && isFinite(t) && t > 0 && t < 1e14;
  const at = () => S.set ? S.root + '|' + S.set : '', mine = () => S.own[at()] || (S.own[at()] = {}); // tách riêng theo thư mục và bộ
  const got = {};
  const dir = () => S.root + '/' + S.set, myFile = () => S.id + '.json';
  function clean(o) { // chỉ nhận dữ liệu đúng dạng
    if (!o || o.app !== 'bumau' || typeof o.items !== 'object' || !o.items) return null;
    const r = { id: String(o.id || '').slice(0, 40), name: String(o.name || '').slice(0, 40), items: {} };
    for (const k in o.items) {
      const x = o.items[k], p = /^\d{1,3}-\d{1,3}-\d{1,3}-\d{1,3}$/.test(k) && k.split('-').map(Number); if (!p || !okQ(p) || !x || typeof x !== 'object') continue;
      const y = {}; if (okQ(x.q)) y.q = x.q.map(Math.round); else if (x.q === null) y.q = null;
      if (okT(x.t)) y.t = x.t; if (okT(x.lt)) y.lt = x.lt; if (okT(x.u)) y.u = x.u;
      if (Array.isArray(x.h)) y.h = x.h.filter(h => Array.isArray(h) && okQ(h[0]) && okT(h[1])).slice(0, 5);
      r.items[k] = y;
    }
    return r;
  }
  function merge() {
    const C = S.cache[at()] || {}, F = [{ id: S.id, name: S.name, items: mine() }];
    for (const f in C) if (C[f].d && C[f].d.id !== S.id) F.push(C[f].d);
    const keys = {}, R = {}; F.forEach(f => { for (const k in f.items) keys[k] = 1; });
    for (const k in keys) {
      const L = F.filter(f => f.items[k]).map(f => ({ id: f.id, by: f.name, x: f.items[k] })), same = (a, b) => a.id === b.id || low(a.by) && low(a.by) === low(b.by);
      let locks = L.filter(a => a.x.q && a.x.lt && !L.some(b => b.x.u && b.x.u > a.x.lt && same(a, b))), w = null;
      if (locks.length) w = locks.sort((a, b) => a.x.lt - b.x.lt || (a.id < b.id ? -1 : 1))[0]; // khóa trước thắng
      else w = L.filter(a => a.x.q !== undefined && a.x.t).sort((a, b) => b.x.t - a.x.t || (a.id < b.id ? -1 : 1))[0]; // chọn sau thắng
      if (!w) continue;
      const H = []; L.forEach(a => { if (a.x.q && a !== w) H.push([a.x.q, a.x.t || 0, a.by]); (a.x.h || []).forEach(h => H.push([h[0], h[1], a.by])); });
      const seen = {}; if (w.x.q) seen[w.x.q.join('-')] = 1;
      R[k] = { q: w.x.q, by: w.by, t: w.x.t || 0, lock: !!locks.length, mine: !!locks.length && same(w, { id: S.id, by: S.name }),
        top: Math.max.apply(null, L.map(a => Math.max(a.x.t || 0, a.x.lt || 0, a.x.u || 0))), hist: H.sort((a, b) => b[1] - a[1]).filter(h => { const j = h[0].join('-'); if (seen[j]) return false; return seen[j] = 1; }).slice(0, 3) };
    }
    const a = JSON.stringify(E), b = JSON.stringify(R); E = R; return a !== b;
  }
  const fire = () => subs.forEach(f => f());
  const list = p => { const r = fs() && fs().readdir(p); return r && r.err === 0 ? r.data : null; };
  const read = p => { const r = fs().readFile(p); if (r.err !== 0) return null; try { return JSON.parse(String(r.data).replace(/^\ufeff/, '')); } catch (e) { return null; } };
  const setState = (ok, msg) => { state = { ok, msg, at: ok ? Date.now() : state.at }; };
  function push() { // ghi file của máy này; lỗi thì giữ lại trên máy, lần sau ghi tiếp
    save(); if (!S.root || !S.set) return false;
    if (!got[at()]) { S.dirty = true; pull(); merge(); return !S.dirty; } // luôn đọc file chung trước khi ghi lần đầu
    const r = fs() ? fs().writeFile(dir() + '/' + myFile(), JSON.stringify({ app: 'bumau', v: 1, id: S.id, name: S.name, items: mine() })) : { err: 1 };
    S.dirty = r.err !== 0; save(); if (S.dirty) setState(false, 'Chưa ghi được vào thư mục chung. Màu vẫn giữ trên máy này, app sẽ tự ghi lại.'); return !S.dirty;
  }
  function pull() {
    if (!S.root) { setState(false, 'Chưa nối thư mục chung. Màu chỉ lưu trên máy này.'); return false; }
    if (!S.set) { setState(false, 'Hãy chọn hoặc tạo một bộ màu.'); return false; }
    const L = list(dir());
    if (!L) { setState(false, 'Không thấy thư mục chung. Hãy kiểm tra Google Drive đang chạy. App đang dùng màu đã lưu trên máy.'); return false; }
    if (!got[at()] && L.indexOf(myFile()) >= 0) { // lấy lại màu của chính máy này nếu file chung có bản mới hơn
      const d = clean(read(dir() + '/' + myFile())), top = x => x ? Math.max(x.t || 0, x.lt || 0, x.u || 0) : -1;
      if (d) { const M = mine(); for (const k in d.items) if (top(d.items[k]) > top(M[k])) M[k] = d.items[k]; }
    }
    got[at()] = 1;
    const old = S.cache[at()] || {}, C = {};
    for (const f of L) {
      if (!/\.json$/i.test(f) || f === MARK || f === myFile()) continue;
      const s = fs().stat(dir() + '/' + f), m = s && s.err === 0 && s.data && s.data.mtime ? +new Date(s.data.mtime) : 0;
      if (old[f] && m && old[f].m === m) { C[f] = old[f]; continue; }
      const d = clean(read(dir() + '/' + f)); if (d) C[f] = { m, d }; else if (old[f]) C[f] = old[f];
    }
    S.cache[at()] = C; save(); setState(true, ''); if (S.dirty || L.indexOf(myFile()) < 0 && Object.keys(mine()).length) push();
    return true;
  }
  function tick(force) { const a = state.msg + state.ok; pull(); if (merge() || force || a !== state.msg + state.ok) fire(); }
  const now = k => Math.max(Date.now(), E[k] ? E[k].top + 1 : 0);
  const keepOld = (x, t) => { const h = (x.h || []).slice(); if (x.q) h.unshift([x.q, x.t || t]); return h.slice(0, 5); };
  function put(k, q, lock) {
    const e = E[k]; if (e && e.lock) return false;
    if (!lock && e && e.q && q && e.q.join() === q.join()) return true;
    const x = mine()[k] || {}, t = now(k), y = { q, t }; if (x.u) y.u = x.u; if (lock) y.lt = t;
    const h = x.q && q && x.q.join() === q.join() ? x.h || [] : keepOld(x, t); if (h.length) y.h = h; mine()[k] = y; merge(); return true;
  }
  const api = {
    get: k => E[k] && E[k].q ? E[k] : null, any: k => E[k] || null, keys: () => Object.keys(E).filter(k => E[k].q), info: () => ({ id: S.id, name: S.name, root: S.root, set: S.set, ok: state.ok, msg: state.msg, at: state.at }),
    set(o) { for (const k in o) if (!put(k, o[k], false)) return false; push(); fire(); return true; }, // o: {mã: màu hoặc null}
    lock(k, q) { const r = put(k, q, true); push(); fire(); return r; },
    unlock(k) { const e = E[k]; if (!e || !e.lock || !e.mine) return false; const x = mine()[k] || {}, t = now(k); if (!x.q) { x.q = e.q; x.t = t; } delete x.lt; x.u = t; mine()[k] = x; merge(); push(); fire(); return true; },
    name(n) { S.name = n.trim().slice(0, 40); merge(); save(); fire(); }, namePush() { if (Object.keys(mine()).length) push(); },
    leave() { S.root = ''; S.set = ''; S.dirty = false; save(); tick(true); },
    root(p) { S.root = p.replace(/\\/g, '/').replace(/\/+$/, ''); S.set = ''; save(); tick(true); },
    sets() { const L = S.root && list(S.root); return (L || []).filter(n => n[0] !== '.' && fs().stat(S.root + '/' + n + '/' + MARK).err === 0).sort(); },
    use(n) { S.set = n; save(); tick(true); },
    make(n) {
      n = n.replace(/[\\/:*?"<>|\x00-\x1f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60).replace(/[. ]+$/, ''); if (!n) return 'Hãy đặt tên bộ màu.';
      if (!S.root || !fs()) return 'Hãy chọn thư mục chung trước.'; if (api.sets().some(x => low(x) === low(n))) return 'Đã có bộ màu tên này.';
      const p = S.root + '/' + n; fs().makedir(p); if (fs().writeFile(p + '/' + MARK, JSON.stringify({ app: 'bumau', name: n })).err !== 0) return 'Không tạo được bộ màu. Hãy kiểm tra bạn có quyền chỉnh sửa thư mục này.';
      api.use(n); return '';
    },
    local: () => S.set ? Object.keys(S.own[''] || {}).filter(k => S.own[''][k].q) : [], // màu chọn lúc chưa nối thư mục
    bring() { const o = S.own[''] || {}; let n = 0; for (const k in o) if (o[k].q && !api.any(k) && put(k, o[k].q, false)) n++; S.own[''] = {}; push(); fire(); return n; },
    drop() { S.own[''] = {}; save(); fire(); }, pull: () => tick(false), on: f => subs.push(f),
  };
  pull(); merge(); setInterval(() => tick(false), 15000); return api;
})();
