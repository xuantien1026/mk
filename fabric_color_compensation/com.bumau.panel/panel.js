(() => {
const $ = i => document.getElementById(i), KEY = 'bumauapp2', cep = window.__adobe_cep__;
const call = (fn, ...a) => new Promise(ok => {
  if (!cep) return ok(['FAIL', 'Hãy mở app này trong Illustrator.']);
  cep.evalScript(fn + '(' + a.map(v => JSON.stringify(typeof v === 'string' ? encodeURIComponent(v) : v)).join(',') + ')', r => {
    try { ok(r === 'EvalScript error.' || !r ? ['FAIL', 'Illustrator báo lỗi khi chạy.'] : decodeURIComponent(r).split('\n')); } catch (e) { ok(['FAIL', 'Không đọc được trả lời.']); }
  });
});
const id = p => p.slice(0, 4).join('-');
let st = { n: 24, cur: id(TARGETS[0]), d: {}, tab: 3, ov: true, op: 60 };
try { Object.assign(st, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
st.tab = 3;
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
const view = () => TARGETS.slice(0, st.n), Q = k => { const e = Sync.get(k); return e && e.q; }; // Q: màu vải đang dùng cho một màu thiết kế
const pairs = () => Sync.keys().map(k => [k.split('-').map(Number), Q(k)]);
const when = t => { const d = new Date(t), z = v => ('0' + v).slice(-2); return z(d.getDate()) + '/' + z(d.getMonth() + 1) + ' ' + z(d.getHours()) + ':' + z(d.getMinutes()); };
const who = e => e.by || 'máy này';
const cur = () => { const V = view(), i = V.findIndex(t => id(t) === st.cur); return i < 0 ? 0 : i; };
const diff = (a, b) => ['C', 'M', 'Y', 'K'].map((l, j) => [l, Math.round(b[j] - a[j])]).filter(x => x[1]).map(x => x[0] + (x[1] > 0 ? ' +' : ' −') + Math.abs(x[1])).join(', ') || 'không đổi';
const esc = s => s.replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
let T = null, busy = false;

// ---- Bảng Pantone của xưởng ----
const PAL = PAL_S.split('\n').map((s, i) => {
  const a = s.split('|'), p = a[0].split('-').map(Number);
  return { i, id: 'P' + ('000' + (i + 1)).slice(-4), p, f: +a[1], t: +a[2], m: +a[3], c: a.slice(4).map(x => { const b = x.split(':'); return { b: PAL_B[+b[0]], n: b[1], p: b[2] ? b[2].split('-').map(Number) : p }; }) };
});
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[\u0110\u00d0]/g, 'D').replace(/\s+/g, ' ').trim();
const NAMES = []; for (const o of PAL) for (const c of o.c) NAMES.push({ o, p: c.p, n: c.n, b: c.b, k: plain(c.n), kb: plain(c.b + ' ' + c.n) });
function find(s) { // mọi ô có đúng mã này
  const k = plain(s), m = k.match(/^P\s*(\d{1,4})$/); if (m) { const o = PAL[m[1] - 1]; return o ? [{ o, p: o.p, n: o.id, b: '' }] : []; }
  let L = NAMES.filter(x => x.k === k); const u = s.trim().toUpperCase().normalize('NFC');
  const e = L.filter(x => x.n.toUpperCase().normalize('NFC') === u); if (e.length) L = e; // gõ đúng Đ thì lấy Đ
  return L;
}
const uniq = L => L.filter((x, i) => L.findIndex(y => id(y.p) === id(x.p)) === i);
const codeOf = s => { const q = parseCode(s); if (q) return q; const L = uniq(find(s)); return L.length === 1 ? L[0].p : null; };
const codeMsg = s => { const L = uniq(find(s)); return L.length > 1 ? 'Mã này có ở nhiều khối: ' + L.map(x => x.b + ' là ' + x.o.id).join(', ') + '. Hãy gõ mã P.' : 'Không có mã này trên bảng màu.'; };
const lab = p => {
  const c = cmykRgb(p), v = (c[0] === '#' ? [1, 3, 5].map(i => parseInt(c.substr(i, 2), 16)) : c.match(/\d+/g).slice(0, 3).map(Number)).map(x => { x /= 255; return x > .04045 ? Math.pow((x + .055) / 1.055, 2.4) : x / 12.92; });
  const f = t => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  const x = f((.4124 * v[0] + .3576 * v[1] + .1805 * v[2]) / .9505), y = f(.2126 * v[0] + .7152 * v[1] + .0722 * v[2]), z = f((.0193 * v[0] + .1192 * v[1] + .9505 * v[2]) / 1.089);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
};
const near = (p, n) => { // các màu gần nhất theo mắt nhìn
  const a = lab(p), ca = Math.hypot(a[1], a[2]);
  return PAL.map(o => {
    const b = o.L || (o.L = lab(o.p)), cb = Math.hypot(b[1], b[2]), dl = a[0] - b[0], dc = ca - cb, dh = Math.max(0, (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2 - dc * dc);
    return [dl * dl + (dc / (1 + .045 * ca)) ** 2 + dh / (1 + .015 * ca) ** 2 + o.p.reduce((s, v, j) => s + Math.abs(v - p[j]), 0) / 50, o];
  }).sort((x, y) => x[0] - y[0]).slice(0, n).map(x => x[1]);
};
let want = -1, pf = -1, sel = null; // want: hàng màu thiết kế đang chọn cho
const cell = o => `<button type="button" data-i="${o.i}" title="${o.id}  ${id(o.p)}" aria-label="${o.id}, ${PAL_F[o.f]}, ${id(o.p)}" style="background:${cmykRgb(o.p)}"></button>`;
const block = (L, k) => `<div class="pg ${k}">${L.map(cell).join('')}</div>`;
let hits = [];
function palDraw() {
  const s = $('q').value.trim(), w = want >= 0 && found[want];
  $('want').hidden = !w; if (w) { $('want').querySelector('i').style.background = cmykRgb(w.p); $('want').querySelector('b').textContent = 'Chọn màu vải cho ' + w.k; }
  $('chips').innerHTML = `<button type="button" data-f="-1" aria-pressed="${!s && pf < 0}" style="padding-left:8px">Tất cả</button>` + PAL_F.map((n, f) => { const L = PAL.filter(o => o.f === f && o.m), c = L.reduce((a, b) => { const g = o => { const l = o.L || (o.L = lab(o.p)); return Math.hypot(l[1], l[2]); }; return f === 14 ? a : f === 13 ? (Math.abs(b.L ? b.L[0] - 45 : lab(b.p)[0] - 45) < Math.abs(lab(a.p)[0] - 45) ? b : a) : g(b) > g(a) ? b : a; }); return `<button type="button" data-f="${f}" aria-pressed="${!s && pf === f}"><i style="background:${cmykRgb(c.p)}"></i>${n}</button>`; }).join('');
  let h = ''; hits = [];
  if (s) {
    const q = parseCode(s), k = plain(s);
    if (q) h = '<h3>Gần ' + q.join('-') + ' nhất</h3>' + block(near(q, 48), 'n');
    else {
      hits = find(s); const more = NAMES.filter(x => hits.indexOf(x) < 0 && (x.k.indexOf(k) === 0 || x.kb.indexOf(k) >= 0)); hits = hits.concat(more).slice(0, 120);
      h = hits.length ? '<h3>' + (hits.length === 120 ? '120 ô đầu tiên' : hits.length + ' ô') + '</h3><div class="fd">' + hits.map((x, i) => `<button type="button" data-h="${i}"><i style="background:${cmykRgb(x.p)}"></i><span><b>${esc(x.n)}</b><br>${esc(x.b || PAL_F[x.o.f])}</span></button>`).join('') + '</div>' : '<p>Không có mã này trên bảng.</p>';
    }
  } else {
    if (w) h += '<h3>Gần màu thiết kế nhất</h3>' + block(near(w.p, 24), 'n');
    if (pf < 0) PAL_F.forEach((n, f) => { const L = PAL.filter(o => o.f === f && o.m).sort((a, b) => a.m - b.m); h += `<h3>${n} <button type="button" class="lk" data-f="${f}" style="font-weight:400">Xem đủ ${PAL.filter(o => o.f === f).length} màu</button></h3>` + [0, 1].map(t => L.filter(o => o.t === t)).filter(x => x.length).map(x => block(x, 'm')).join(''); });
    else for (const t of [0, 1]) { const L = PAL.filter(o => o.f === pf && o.t === t); if (L.length) h += `<h3>${PAL_F[pf]}${t ? pf === 13 ? ' pha' : ' trầm' : ''} (${L.length})</h3>` + block(L, ''); }
  }
  $('grid').innerHTML = h; detail();
}
function detail() {
  $('det').hidden = !sel || st.tab !== 1; if (!sel) return;
  const w = want >= 0 && found[want], o = sel.o, I = $('det').querySelectorAll('.dv i'), g = {};
  I[0].hidden = !w; if (w) I[0].style.background = cmykRgb(w.p); I[1].style.background = cmykRgb(sel.p);
  for (const c of o.c) (g[c.b] = g[c.b] || []).push(c.n);
  const L = Object.keys(g).map(b => b + ' ' + g[b].join(', '));
  $('dn').innerHTML = `<b>${sel.n ? esc(sel.n) : o.id}</b>  C ${sel.p[0]}  M ${sel.p[1]}  Y ${sel.p[2]}  K ${sel.p[3]}<br>${sel.n && sel.n !== o.id ? 'Mã mới ' + o.id + '. ' : ''}Trên bảng cũ: ${esc(L.slice(0, 5).join('; '))}${L.length > 5 ? ' và ' + (L.length - 5) + ' khối khác' : ''}`;
  $('dk').innerHTML = near(sel.p, 16).sort((a, b) => b.L[0] - a.L[0]).map(cell).join('');
  $('use').hidden = !w;
  document.querySelectorAll('.pg button').forEach(b => { b.className = +b.dataset.i === o.i ? 'on' : ''; });
}
const pick = (o, p, n) => { sel = { o, p: p || o.p, n: n || '' }; detail(); };
function use() { const i = want; if (i < 0 || !sel || !found[i]) return; want = -1; st.tab = 3; const q = sel.p; draw(); setRow(i, q); row(i).scrollIntoView({ block: 'center' }); boxes(i)[0].focus(); }
function choose(i, s) { want = i; sel = null; st.tab = 1; $('q').value = s || ''; draw(); palDraw(); window.scrollTo(0, 0); }
const palClick = e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.f !== undefined) { pf = +b.dataset.f; $('q').value = ''; palDraw(); if (e.currentTarget.id === 'grid') window.scrollTo(0, 0); }
  else if (b.dataset.h !== undefined) { const x = hits[+b.dataset.h]; pick(x.o, x.p, (x.b ? x.b + ' ' : '') + x.n); }
  else pick(PAL[+b.dataset.i]);
};
for (const k of ['chips', 'grid', 'dk']) $(k).onclick = palClick;
$('grid').ondblclick = $('dk').ondblclick = e => { if (e.target.closest('.pg,.fd')) use(); };
$('q').oninput = () => palDraw(); $('use').onclick = use; $('wx').onclick = () => $('t3').onclick();
$('pchart').onclick = async () => { $('pmsg').textContent = 'Đang mở…'; $('pmsg').textContent = (await call('bmOpenChart', cep ? cep.getSystemPath('extension') : '', 'PANTONE 14 TRANG.pdf'))[1]; };

function preview() {
  const t = view()[cur()], s = $('code').value.trim(), q = codeOf(s);
  $('bt').style.background = cmykRgb(t); $('bq').style.background = cmykRgb(q || t);
  $('msg').textContent = !s ? '' : !q ? codeMsg(s) : 'Sẽ in ' + q.join('-') + ' (' + diff(t, q) + ').' + (q.some((v, j) => Math.abs(v - t[j]) > 40) ? ' Lệch khá lớn, hãy kiểm tra lại mã.' : '');
}
function draw() {
  const V = view(), i = cur(), t = V[i], P = pairs(), a = nearCode(t, 'DEF'), b = nearCode(t, 'ABC'), q = Q(id(t)), ready = P.length >= 12;
  $('set').value = st.n; $('prog').textContent = `Đã so ${V.filter(t => Q(id(t))).length} / ${V.length} màu`;
  $('nm').textContent = `${i + 1}. ${t[4]}`; $('val').textContent = `Thiết kế ${id(t)}. ${a[1] || b[1] ? 'Ô gần nhất' : 'Ô gốc'}: ${a[0]} (bảng lớn), ${b[0]} (bảng nhỏ).`;
  $('code').value = q ? q.join('-') : ''; $('del').disabled = !q;
  $('list').innerHTML = V.map((t, k) => { const q = Q(id(t)); return `<button type="button" data-id="${id(t)}" aria-current="${k === i}"><i style="background:linear-gradient(90deg,${cmykRgb(t)} 50%,${q ? cmykRgb(q) : 'transparent'} 50%)"></i><span>${k + 1}. ${esc(t[4])}${q ? '<br>' + q.join('-') : ''}</span></button>`; }).join('');
  T = P.length ? fitTable(P) : null;
  $('run').disabled = !ready; $('save').disabled = !P.length;
$('mode').textContent = ready ? `Đã so ${P.length} màu, dùng được.` : `Cần so ít nhất 12 màu ở mục So màu chung bên dưới (đang có ${P.length}). Thiết kế ít màu thì dùng tab Màu thiết kế.`;
  for (const k of [1, 2, 3]) { $('p' + k).hidden = st.tab !== k; $('t' + k).setAttribute('aria-selected', st.tab === k); }
  preview(); keep(); setDraw();
}
const text = () => ['BUMAU1', 'T ' + (Sync.info().set || 'may nay'), 'B ' + T.b.map(v => v.toFixed(6)).join(' ')]
  .concat(T.c.map((c, i) => 'K ' + c.concat(T.w[i].map(v => v.toFixed(8))).join(' ')), pairs().map(p => 'P ' + p[0].concat(p[1]).join(' '))).join('\r\n') + '\r\n';
const go = d => { const V = view(); st.cur = id(V[(cur() + d + V.length) % V.length]); draw(); };
const put = q => { const k = id(view()[cur()]); if (!Sync.set({ [k]: q })) { $('msg').textContent = 'Màu này đã khóa, không đổi được.'; return; } go(1); $('code').focus(); };

$('t1').onclick = () => { st.tab = 1; draw(); palDraw(); }; $('t2').onclick = () => { st.tab = 2; draw(); }; $('t3').onclick = () => { want = -1; st.tab = 3; draw(); };
$('ask').onsubmit = e => { e.preventDefault(); const q = codeOf($('code').value); if (q) put(q); else $('msg').textContent = codeMsg($('code').value); };
$('same').onclick = () => put(view()[cur()].slice(0, 4)); $('prev').onclick = () => go(-1); $('next').onclick = () => go(1);
$('del').onclick = () => { if (!Sync.set({ [id(view()[cur()])]: null })) $('msg').textContent = 'Màu này đã khóa, không xóa được.'; };
$('code').oninput = preview; $('set').onchange = e => { st.n = +e.target.value; draw(); };
$('list').onclick = e => { const b = e.target.closest('button'); if (b) { st.cur = b.dataset.id; draw(); $('ask').scrollIntoView(); } };
$('chart').onclick = async () => { $('amsg').textContent = (await call('bmOpenChart', cep ? cep.getSystemPath('extension') : ''))[1]; };
$('save').onclick = async () => { const r = await call('bmSaveTxt', 'Bu mau ' + (Sync.info().set || 'vai') + '.txt', text()); if (r[1]) $('fmsg').textContent = r[1]; };
$('load').onclick = async () => {
  const r = await call('bmOpenTxt'); if (r[0] === 'NO') return; if (r[0] !== 'OK') { $('fmsg').textContent = r[1]; return; }
  const t = bmRead(r.slice(1).join('\n')); if (!t || !t.pairs.length) { $('fmsg').textContent = 'File này không phải file bù màu.'; return; }
  const o = {}; let kept = 0; for (const x of t.pairs) { const k = id(x[0]), e = Sync.any(k); if (e && e.lock) kept++; else o[k] = x[1]; }
  Sync.set(o);
  $('fmsg').textContent = `Đã đưa ${Object.keys(o).length} màu vào bộ này.` + (kept ? ` ${kept} màu đã khóa nên giữ nguyên.` : ''); draw();
};
$('run').onclick = async () => {
  if (busy) return; busy = true; $('run').disabled = true; $('rmsg').textContent = 'Đang bù màu…';
  let r = await call('bmListColors', true);
  if (r[0] === 'OK' && r[1] === '1') r = ['FAIL', 'File này đã bù màu rồi, bù lần nữa sẽ sai màu. Hãy bấm Ctrl+Z về màu gốc hoặc mở file gốc.'];
  else if (r[0] === 'OK') {
    T.pairs = pairs(); const L = [];
    for (const x of r.slice(4).filter(x => x)) { const k = x.split(' ')[0], q = id(bmFix(k.split('-').map(Number), T).map(Math.round)); if (q !== k) L.push(k + '>' + q); }
    r = L.length ? await call('bmReplace', L.join('\n'), true, true, 0) : ['FAIL', 'Không có màu nào cần đổi.'];
  }
  $('rmsg').textContent = r[1]; busy = false; draw();
};

// ---- Màu trong thiết kế ----
let found = [], picking = -1, pickT = 0, imgs = 0; // found: {p, k, n, v:[4 chuỗi], old}
const PEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 21l1.5-4.5L14 7l3 3-9.5 9.5L3 21zM12.5 5.5l6 6M15 6l2.2-2.2a2.1 2.1 0 013 3L18 9"/></svg>';
const val = r => r.v.every(x => /^\d{1,3}([.,]\d+)?$/.test(x.trim()) && parseFloat(x.replace(',', '.')) <= 100) ? r.v.map(x => Math.round(parseFloat(x.replace(',', '.')))) : null;
const blank = r => r.v.every(x => !x.trim());
const row = i => $('rows').children[i], boxes = i => row(i).querySelectorAll('input');
const lockOf = r => { const e = Sync.any(r.k); return e && e.lock && !r.done ? e : null; };
const draft = (r, q) => { if (q) st.d[r.k] = { q, t: Date.now(), s: Sync.info().set }; else delete st.d[r.k]; keep(); }; // nháp trên máy này, chưa gửi đi
const startQ = k => { const e = Sync.any(k), d = st.d[k]; if (e && e.lock) return e.q; if (d && d.s === Sync.info().set && (!e || d.t > e.t)) return d.q; return e && e.q; };
const show = i => boxes(i).forEach((e, n) => { e.value = found[i].v[n]; });
function setRow(i, q) { const r = found[i]; if (lockOf(r)) return; r.v = q.map(String); r.mod = true; show(i); draft(r, q); rowSync(i); }
function rowSync(i) {
  const r = found[i], el = row(i), q = val(r), s = el.querySelector('small'), typing = el.contains(document.activeElement) && /^[A-ZĐ]/i.test((document.activeElement.value || '').trim()), letters = r.v.some(x => /^[A-ZĐ]/i.test(x.trim()));
  el.querySelectorAll('.sw i')[1].style.background = cmykRgb(q || r.p);
  const bad = !q && r.v.some(x => x.trim() && !(/^\d{1,3}([.,]\d*)?$/.test(x.trim()) && parseFloat(x) <= 100) && !(typing && /^[A-ZĐ]/i.test(x.trim())));
  el.className = bad ? 'row bad' : 'row';
  s.textContent = bad ? letters ? 'Không có mã này trên bảng.' : 'Mỗi ô từ 0 đến 100.' : q ? (id(q) === r.k ? 'Giữ nguyên' : 'Đổi: ' + diff(r.p, q)) : `${r.n} hình`;
  const e = Sync.get(r.k), L = lockOf(r); boxes(i).forEach(x => { x.readOnly = !!L; }); el.querySelector('.pen').hidden = !!L;
  const own = e && q && id(q) === id(e.q), b = (a, t) => `<button type="button" class="lk" data-a="${a}" tabindex="-1">${t}</button> `;
  el.querySelector('.ac').innerHTML = r.done ? '' : (L ? `<b>Đã khóa</b> ${esc(who(L))}. ` + b('skip', blank(r) ? 'Dùng màu đã khóa' : 'Không đổi trong file này') + (L.mine ? b('unlock', 'Mở khóa') : '') : (own ? esc(who(e)) + ' chọn ' + when(e.t) + '. ' : e && q ? 'Chưa lưu. ' : '') + b('pal', 'Chọn trong bảng mẫu') + (q ? b('lock', 'Khóa màu') : ''));
  if (r.old && blank(r)) s.innerHTML = 'Có thể đã bù rồi. <button type="button" class="lk" data-a="old" tabindex="-1">Vẫn dùng ' + r.old.join('-') + '</button>';
  sumUp();
}
const change = () => found.filter(r => { const q = val(r); return q && id(q) !== r.k; });
const unsaved = () => found.filter(r => { const q = val(r), e = Sync.any(r.k); return q && !lockOf(r) && !(e && e.q && id(e.q) === id(q)); }); // màu đã chọn mà bộ màu chưa có
function sumUp() {
  const u = unsaved().length; $('sv').disabled = busy || picking >= 0 || !u || found.some(r => !blank(r) && !val(r)); $('sv').textContent = u ? `Lưu ${u} màu` : 'Lưu màu'; $('svb').checked = !!st.sv; $('clr').hidden = !found.some(r => !blank(r));
  const c = change(), bad = found.some(r => !blank(r) && !val(r));
  $('im').hidden = !imgs; $('ov').checked = st.ov; $('ovn').textContent = `Phủ trắng Overlay lên ${imgs} chi tiết không đổi màu được (ảnh, pattern, symbol…)`;
  if (document.activeElement !== $('op')) $('op').value = st.op;
  $('act').hidden = !found.length && !imgs; $('rf').disabled = $('rs').disabled = busy || picking >= 0 || !(c.length || imgs && st.ov) || bad;
  $('sum').textContent = picking >= 0 ? 'Đang hút màu: bấm vào màu cần lấy trong file. Bấm lại cây bút để hủy.' : bad ? 'Có màu chưa nhập đủ 4 ô C M Y K.' : `Sẽ đổi ${c.length} / ${found.length} màu. Để trống thì giữ nguyên.` + (c.length && !st.sv && u ? ' Bù màu lần này không lưu.' : '');
}
function settle() { // cập nhật danh sách sau khi bù mà không quét lại, để một lần Ctrl+Z là về màu cũ
  const L = [];
  for (const r of found) { const q = val(r) || r.p, k = id(q), o = L.find(x => x.k === k); if (o) o.n += r.n; else L.push({ k, p: q, n: r.n, v: ['', '', '', ''], old: Q(k) && id(Q(k)) !== k ? Q(k) : null, done: true }); }
  found = L; $('smsg').textContent = 'Đây là màu sau khi bù. Nếu Ctrl+Z, hãy quét chọn lại toàn bộ thiết kế rồi bấm quét màu, vì Illustrator có thể bỏ sót vài hình khỏi vùng chọn.'; render();
}
function render() {
  $('rows').innerHTML = found.map((r, i) => `<div class="row" data-i="${i}"><div class="sw"><i style="background:${cmykRgb(r.p)}"></i><i></i></div><div><b>${r.k}</b><small></small><div class="ac"></div><div class="cm">${'CMYK'.split('').map((l, n) => `<label><span>${l}</span><input data-n="${n}" aria-label="${l} mới cho màu ${r.k}" autocomplete="off" spellcheck="false" maxlength="8" value="${r.v[n]}"></label>`).join('')}<button type="button" class="pen" tabindex="-1" title="Hút màu trong file" aria-label="Hút màu trong file cho ${r.k}">${PEN}</button></div></div></div>`).join('');
  found.forEach((r, i) => rowSync(i)); sumUp();
}
async function scan() {
  if (picking >= 0) await pickEnd();
  const r = await call('bmListColors', false);
  imgs = r[0] === 'OK' ? +r[3] : 0;
  if (r[0] !== 'OK') { found = []; $('rows').textContent = ''; $('smsg').textContent = r[1]; sumUp(); return; }
  Sync.pull();
  const done = r[1] === '1', made = {}; for (const k of Sync.keys()) if (id(Q(k)) !== k) made[id(Q(k))] = 1;
  found = r.slice(4).filter(x => x).map(x => { const a = x.split(' '), q = startQ(a[0]), hold = q && id(q) !== a[0] && (done || made[a[0]]); return { k: a[0], p: a[0].split('-').map(Number), n: +a[1], v: q && !hold ? q.map(String) : ['', '', '', ''], old: hold ? q : null, mod: !!hold }; });
  $('smsg').textContent = `Có ${found.length} màu trong vùng chọn. ${r[2]}` + (done ? ' File này đã được bù màu, đây là màu sau khi bù.' : '');
  render(); $('amsg2').hidden = true; const f = $('rows').querySelector('input'); if (f) f.focus();
}
$('scan').onclick = scan;
const at = e => +e.target.closest('.row').dataset.i;
$('rows').oninput = e => {
  const i = at(e), r = found[i]; r.v[+e.target.dataset.n] = e.target.value;
  r.mod = true; if (blank(r)) draft(r, null); else if (val(r)) draft(r, val(r));
  rowSync(i);
};
$('rows').addEventListener('focusin', e => { if (e.target.select) e.target.select(); });
$('rows').addEventListener('focusout', e => {
  if (!e.target.dataset || e.target.dataset.n === undefined || !e.target.closest('.row')) return;
  const i = at(e), r = found[i], t = e.target.value.trim(), L = /^[A-ZĐ]/i.test(t);
  if (L) { // gõ mã ô vải như DDTR3, P0036, D0056 vào một ô thì điền cả 4 ô
    const q = codeOf(t); if (q) setRow(i, q); else if (uniq(find(t)).length > 1) { r.v[+e.target.dataset.n] = ''; e.target.value = ''; choose(i, t); } else setTimeout(() => rowSync(i), 0);
    return;
  }
  if (row(i).contains(e.relatedTarget) || blank(r) || val(r)) return;
  if (r.v.every(x => !x.trim() || /^\d{1,3}([.,]\d+)?$/.test(x.trim()) && parseFloat(x) <= 100)) setRow(i, r.v.map(x => Math.round(parseFloat(x.replace(',', '.')) || 0))); // rời hàng: ô bỏ trống tính là 0
});
$('rows').onkeydown = e => { if (e.key !== 'Enter' || !e.target.dataset.n) return; e.preventDefault(); const n = row(at(e) + 1); if (n) n.querySelector('input').focus(); else e.target.blur(); };
$('rows').onclick = e => {
  const pen = e.target.closest('.pen'), lk = e.target.closest('.lk');
  if (lk) {
    const i = +lk.closest('.row').dataset.i, r = found[i], a = lk.dataset.a;
    if (a === 'pal') choose(i);
    if (a === 'old') { const q = r.old; r.old = null; r.done = false; const L = lockOf(r); if (L) { r.v = L.q.map(String); show(i); rowSync(i); } else setRow(i, q); }
    if (a === 'skip') { r.v = blank(r) ? lockOf(r).q.map(String) : ['', '', '', '']; r.mod = blank(r); show(i); rowSync(i); }
    if (a === 'lock') { const q = val(r); if (q && Sync.lock(r.k, q)) { draft(r, null); r.mod = false; } fresh(); }
    if (a === 'unlock') { Sync.unlock(r.k); fresh(); }
  }
  if (pen) { const i = +pen.closest('.row').dataset.i; if (picking === i) pickEnd(); else pickStart(i); }
};
function pens() { $('rows').querySelectorAll('.pen').forEach((b, i) => { b.className = i === picking ? 'pen on' : 'pen'; }); sumUp(); }
async function pickStart(i) {
  if (busy) return; if (picking >= 0) await pickEnd();
  const r = await call('bmPickStart'); if (r[0] !== 'OK') { $('amsg2').hidden = false; $('amsg2').textContent = r[1]; return; }
  picking = i; pens(); const end = Date.now() + 120000;
  const poll = async () => {
    if (picking !== i) return;
    const p = await call('bmPickPoll'); if (picking !== i) return;
    if (p[0] === 'OK') { setRow(i, p.slice(1, 5).map(Number)); await pickEnd(); return; }
    if (p[0] === 'STOP' || p[0] === 'FAIL' || Date.now() > end) { await pickEnd(); $('sum').textContent = p[1] || 'Đã dừng hút màu.'; return; }
    if (p[0] === 'NONE') $('sum').textContent = p[1];
    pickT = setTimeout(poll, 300);
  };
  pickT = setTimeout(poll, 300);
}
async function pickEnd() { clearTimeout(pickT); picking = -1; await call('bmPickStop'); pens(); }
async function replace(whole) {
  const c = change(); if (busy || !(c.length || imgs && st.ov)) return;
  Sync.pull(); // lấy màu mới nhất trước khi đổi
  if (c.some(x => { const L = lockOf(x); return L && id(L.q) !== id(val(x)); })) { fresh(); $('amsg2').hidden = false; $('amsg2').textContent = 'Có màu vừa được người khác khóa. App đã cập nhật, hãy xem lại rồi bấm bù màu.'; return; }
  busy = true; sumUp(); $('amsg2').hidden = false; $('amsg2').textContent = 'Đang đổi màu…';
  const r = await call('bmReplace', c.map(x => x.k + '>' + id(val(x))).join('\n'), whole, false, st.ov ? st.op : 0);
  busy = false; $('amsg2').textContent = r[1]; window.scrollTo(0, 0);
  if (r[0] === 'OK') { // chỉ lưu và gửi cho mọi người khi có tích ô lưu
    const o = {}; for (const x of c) { delete st.d[x.k]; if (!lockOf(x)) o[x.k] = val(x); } keep();
    if (st.sv && Object.keys(o).length) { Sync.set(o); $('amsg2').textContent += ' Đã lưu màu.'; }
    draw(); if (st.ov) imgs = 0; settle();
  }
  sumUp();
}
$('svb').onchange = e => { st.sv = e.target.checked; keep(); sumUp(); };
$('sv').onclick = () => { // lưu màu đã chọn, không đổi gì trong file
  Sync.pull(); fresh(); const L = unsaved(); if (busy || !L.length) return;
  const o = {}; for (const x of L) { delete st.d[x.k]; o[x.k] = val(x); x.mod = false; } keep(); Sync.set(o); fresh();
  const s = Sync.info(); $('amsg2').hidden = false; $('amsg2').textContent = `Đã lưu ${L.length} màu vào ${s.set ? 'bộ ' + s.set : 'máy này'}. File thiết kế chưa đổi.` + (s.set && !s.ok ? ' ' + s.msg : ''); window.scrollTo(0, 0);
};
$('clr').onclick = () => { found.forEach((x, i) => { x.v = ['', '', '', '']; x.mod = true; draft(x, null); show(i); rowSync(i); }); };
$('ov').onchange = e => { st.ov = e.target.checked; keep(); sumUp(); };
$('op').onchange = e => { st.op = Math.max(1, Math.min(100, Math.round(parseFloat(e.target.value)) || 60)); e.target.value = st.op; keep(); };
$('rf').onclick = () => replace(true); $('rs').onclick = () => replace(false);
// nạp lại phần chạy trong Illustrator mỗi khi mở hoặc tải lại app
if (cep) cep.evalScript('$.evalFile(new File(decodeURIComponent("' + encodeURIComponent(cep.getSystemPath('extension')) + '") + "/host.jsx"))', () => call('bmInit', cep.getSystemPath('extension')));
// ---- Bộ màu dùng chung ----
function fresh() { // có màu mới từ người khác: điền vào các ô chưa sửa tay
  found.forEach((r, i) => {
    if (r.done || !row(i)) return; const L = lockOf(r), typing = row(i).contains(document.activeElement) && document.activeElement.tagName === 'INPUT';
    if (L ? !(r.mod && blank(r)) : !r.mod && !typing) { const q = L ? L.q : startQ(r.k); r.v = q ? q.map(String) : ['', '', '', '']; show(i); }
    rowSync(i);
  }); sumUp();
}
function bar() {
  const s = Sync.info(); $('bar').innerHTML = `<b>${s.set ? esc(s.set) : 'Chưa chọn bộ màu chung'}</b> ` + (s.ok ? 'đã đồng bộ ' + when(s.at).slice(6) : s.set ? 'đang mất kết nối' : '') + ' <button type="button" class="lk">' + (s.set ? 'Đổi bộ' : 'Cài đồng bộ') + '</button>';
}
let find2 = '';
function setDraw() {
  bar(); const s = Sync.info(), L = s.root ? Sync.sets() : []; if (s.set && L.indexOf(s.set) < 0) L.push(s.set);
  if (document.activeElement !== $('me')) $('me').value = s.name;
  $('dirn').textContent = s.root ? 'Đang dùng: ' + s.root : 'Chưa chọn thư mục chung.'; $('dirb').textContent = s.root ? 'Đổi thư mục' : 'Chọn thư mục chung';
  $('gd').hidden = !!s.root; $('setr').hidden = $('dirx').hidden = !s.root; $('sets').innerHTML = (s.set ? '' : '<option value="">Chọn bộ màu</option>') + L.map(n => `<option${n === s.set ? ' selected' : ''}>${esc(n)}</option>`).join('');
  $('smg').textContent = s.ok ? 'Đã đồng bộ lúc ' + when(s.at) + '.' : s.msg;
  const m = Sync.local().length; $('brr').hidden = !m; $('br').textContent = `Đưa ${m} màu đã chọn trên máy vào bộ này`;
  const K = Sync.keys().filter(k => { const e = Sync.any(k); return !find2 || plain(k + ' ' + id(e.q) + ' ' + who(e) + (e.lock ? ' khoa' : '')).indexOf(plain(find2)) >= 0; }).sort((a, b) => Sync.any(b).t - Sync.any(a).t);
  $('cnt').textContent = `Màu trong bộ (${Sync.keys().length}, ${Sync.keys().filter(k => Sync.any(k).lock).length} đã khóa)`;
  $('all').innerHTML = K.slice(0, 200).map(k => {
    const e = Sync.any(k), b = (a, t, x) => `<button type="button" class="lk" data-a="${a}" data-k="${k}"${x || ''}>${t}</button> `;
    return `<div class="row"><div class="sw"><i style="background:${cmykRgb(k.split('-').map(Number))}"></i><i style="background:${cmykRgb(e.q)}"></i></div><div>${k} thành <b>${id(e.q)}</b><br><small>${e.lock ? '<b>Đã khóa</b> ' : ''}${esc(who(e))}, ${when(e.t)}. ${e.lock ? e.mine ? b('unlock', 'Mở khóa') : '' : b('lock', 'Khóa màu') + b('del', 'Xóa')}${!e.lock && e.hist.length ? '<br>Lần trước: ' + e.hist.map(h => b('back', id(h[0]) + (h[2] ? ' (' + esc(h[2]) + ')' : ''), ` data-q="${id(h[0])}"`)).join('') : ''}</small></div></div>`;
  }).join('') || '<p>' + (find2 ? 'Không tìm thấy.' : 'Chưa có màu nào. Chọn màu ở tab Màu thiết kế rồi bấm Bù màu hoặc Khóa màu.') + '</p>';
}
$('all').onclick = e => {
  const b = e.target.closest('.lk'); if (!b) return; const k = b.dataset.k, a = b.dataset.a;
  if (a === 'del' && b.textContent !== 'Bấm lần nữa để xóa') { b.textContent = 'Bấm lần nữa để xóa'; return; }
  if (a === 'lock') Sync.lock(k, Q(k)); if (a === 'unlock') Sync.unlock(k); if (a === 'del') Sync.set({ [k]: null }); if (a === 'back') Sync.set({ [k]: b.dataset.q.split('-').map(Number) });
};
$('bar').onclick = e => { if (e.target.closest('.lk')) { $('t2').onclick(); window.scrollTo(0, 0); } };
$('me').oninput = e => Sync.name(e.target.value); $('me').onchange = () => Sync.namePush();
$('dirb').onclick = async () => {
  if (!Sync.info().name) { $('smg').textContent = 'Hãy nhập tên của bạn trước.'; $('me').focus(); return; }
  const r = await call('bmPickDir'); if (r[0] === 'NO') return; if (r[0] !== 'OK') { $('smg').textContent = r[1]; return; }
  Sync.root(r[1]); const L = Sync.sets(); if (L.length === 1) Sync.use(L[0]);
};
$('gdl').onclick = () => { const u = 'https://www.google.com/drive/download/'; if (window.cep && window.cep.util) window.cep.util.openURLInDefaultBrowser(u); else window.open(u); };
$('dirx').onclick = () => Sync.leave();
$('sets').onchange = e => { if (e.target.value) Sync.use(e.target.value); };
$('mk').onsubmit = e => { e.preventDefault(); const m = Sync.make($('mkn').value); if (m) $('smg').textContent = m; else $('mkn').value = ''; };
$('br').onclick = () => Sync.bring(); $('brx').onclick = () => Sync.drop();
$('fnd').oninput = e => { find2 = e.target.value; setDraw(); };
Sync.on(() => { draw(); fresh(); });
setInterval(() => { bar(); const s = Sync.info(); if (s.ok) $('smg').textContent = 'Đã đồng bộ lúc ' + when(s.at) + '.'; }, 5000);
$('reload').onclick = () => location.reload();
draw();
})();
