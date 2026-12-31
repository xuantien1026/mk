// Dùng chung cho trang và script Illustrator (cú pháp ES3)
function bmFix(p, T) {
  var i, j, s, r, o = [0, 0, 0, 0], sum = 0;
  if (p[0] + p[1] + p[2] + p[3] < 0.01) return o;
  if (T.pairs) { // màu đã so: lấy đúng mã đã chọn; dưới 12 màu thì các màu khác giữ nguyên
    for (i = 0; i < T.pairs.length; i++) {
      s = 0;
      for (j = 0; j < 4; j++) s = Math.max(s, Math.abs(p[j] - T.pairs[i][0][j]));
      if (s <= 1) return T.pairs[i][1].slice(0);
    }
    if (T.pairs.length < 12) return p.slice(0);
  }
  for (j = 0; j < 4; j++) o[j] = p[j] + T.b[j];
  for (i = 0; i < T.c.length; i++) {
    s = 0;
    for (j = 0; j < 4; j++) s += (p[j] - T.c[i][j]) * (p[j] - T.c[i][j]);
    r = -Math.sqrt(s);
    for (j = 0; j < 4; j++) o[j] += T.w[i][j] * r;
  }
  for (j = 0; j < 4; j++) { o[j] = Math.max(0, Math.min(100, o[j])); if (o[j] < 1) o[j] = 0; sum += o[j]; }
  if (sum > 300) { s = (300 - o[3]) / (sum - o[3]); for (j = 0; j < 3; j++) o[j] *= s; }
  for (j = 0; j < 4; j++) o[j] = Math.round(o[j] * 10) / 10;
  return o;
}
function bmRead(txt) {
  var L = txt.split(/\r\n|\r|\n/), T = { c: [], w: [], b: null, name: "", pairs: [] }, i, j, a, n;
  if (L[0].replace(/^\uFEFF/, "").indexOf("BUMAU1") !== 0) return null;
  for (i = 1; i < L.length; i++) {
    a = L[i].split(" ");
    if (a[0] === "T") { T.name = L[i].substring(2); continue; }
    if (a[0] !== "B" && a[0] !== "K" && a[0] !== "P") continue;
    n = [];
    for (j = 1; j < a.length; j++) { n.push(parseFloat(a[j])); if (isNaN(n[j - 1])) return null; }
    if (a[0] === "B" && n.length === 4) T.b = n;
    else if (a[0] === "K" && n.length === 8) { T.c.push(n.slice(0, 4)); T.w.push(n.slice(4)); }
    else if (a[0] === "P" && n.length === 8) T.pairs.push([n.slice(0, 4), n.slice(4)]);
    else return null;
  }
  return T.b && T.c.length ? T : null;
}
/* Phần chạy trong Illustrator (ExtendScript, cú pháp ES3). Mọi hàm trả về chuỗi đã mã hóa, dòng đầu là trạng thái. */
function bmOut(a) { return encodeURIComponent(a.join("\n")); }

// Nhật ký từng bước, để nếu Illustrator tắt đột ngột còn biết dừng ở đâu. Chỉ ghi số lượng, không ghi nội dung thiết kế.
var bmLogFile = null, bmLogDir = null;
function bmLog(m, first) {
  try { if (!bmLogFile) return; bmLogFile.encoding = "UTF-8"; if (!bmLogFile.open(first ? "w" : "a")) return; bmLogFile.writeln(m); bmLogFile.close(); } catch (e) {}
}
function bmLogTo(n) { bmLogFile = bmLogDir ? new File(bmLogDir + "/" + n) : null; }
function bmInit(pEnc) { bmLogDir = decodeURIComponent(pEnc); return bmOut(["OK"]); }

var BM_MARK = "DA BU MAU";
function bmMark(doc) { // ô swatch đánh dấu file đã bù; Ctrl+Z sẽ gỡ luôn dấu này
  for (var i = 0; i < doc.swatches.length; i++) if (doc.swatches[i].name.indexOf(BM_MARK) === 0) return doc.swatches[i];
  return null;
}
function bmPickDir() {
  var f = Folder.selectDialog("Chọn thư mục chung trong Google Drive");
  return bmOut(f ? ["OK", f.fsName] : ["NO"]);
}
function bmOpenTxt() {
  var f = File.openDialog("Chọn file bù màu (.txt)"), s;
  if (!f) return bmOut(["NO"]);
  f.encoding = "UTF-8"; if (!f.open("r")) return bmOut(["FAIL", "Không mở được file."]);
  s = f.read(); f.close(); return bmOut(["OK", s]);
}
function bmSaveTxt(nEnc, tEnc) {
  var f = new File(Folder.desktop.absoluteURI + "/" + nEnc).saveDlg("Lưu file bù màu"), ok;
  if (!f) return bmOut(["NO"]);
  if (!/\.txt$/i.test(f.name)) f = new File(f.absoluteURI + ".txt");
  f.encoding = "UTF-8"; if (!f.open("w")) return bmOut(["FAIL", "Không ghi được file."]);
  ok = f.write(decodeURIComponent(tEnc)); f.close();
  return bmOut(ok ? ["OK", "Đã lưu " + f.displayName] : ["FAIL", "Không ghi được file."]);
}
// ---- Màu trong thiết kế: quét rồi thay đúng từng mã ----
function bmCmyk(c) { // màu CMYK thực của một màu bất kỳ, null nếu không đổi được
  var k, t;
  if (!c) return null;
  if (c.typename === "CMYKColor") return [c.cyan, c.magenta, c.yellow, c.black];
  if (c.typename === "GrayColor") return [0, 0, 0, c.gray];
  if (c.typename === "SpotColor") {
    if (c.spot.colorType === ColorModel.REGISTRATION) return null;
    k = bmCmyk(c.spot.color); if (!k) return null;
    t = c.tint / 100; return [k[0] * t, k[1] * t, k[2] * t, k[3] * t];
  }
  return null;
}
function bmKey(k) { return Math.round(k[0]) + "-" + Math.round(k[1]) + "-" + Math.round(k[2]) + "-" + Math.round(k[3]); }

function bmWalk(items, visit, info) { // visit(chủ, thuộc tính, màu cmyk, diện tích, mã hình, hình)
  var seenG = {}, serial = 0;
  function add(it) { // chi tiết không đổi màu được, chưa có lớp phủ
    for (var q = 0; q < info.list.length; q++) if (info.list[q] === it) return;
    if (bmCovered(it)) info.cov++; else { info.list.push(it); info.lock.push(bmLocked(it)); }
  }
  function use(o, key, area, tid, it, ci, cn, c) {
    var k, i, g; if (c === undefined) c = o[key];
    if (!c || c.typename === "NoColor") return;
    if (c.typename === "PatternColor") { info.pat++; if (it && key === "fillColor") add(it); return; }
    if (c.typename === "GradientColor") {
      g = c.gradient; if (info.uses) info.uses(g, key, it, tid, ci, cn, c);
      i = bmGradSnap(g).sig; if (seenG[i]) return; seenG[i] = true; info.grad++; // nhiều màu chuyển có thể trùng tên
      for (i = 0; i < g.gradientStops.length; i++) { k = bmCmyk(g.gradientStops[i].color); if (k) visit(g.gradientStops[i], "color", k, area, tid, null); else info.other++; }
      return;
    }
    k = bmCmyk(c);
    if (k) visit(o, key, k, area, tid, it, ci, cn); else info.other++;
  }
  function chr(tr, i, key, id, it, n) { // đọc màu chuyển trên chữ đôi khi bị Illustrator báo lỗi: đọc lại vài lần
    var a, c, t, z;
    for (t = 0; ; t++) {
      try { a = tr[i].characterAttributes; c = a[key]; if (c && c.typename === "GradientColor") z = c.gradient.name + c.gradient.gradientStops[0].color.typename; break; }
      catch (e) { if (t >= 4) { bmLog("chu: doc loi " + e.message); throw e; } if (t === 1) $.sleep(60); }
    }
    if (t) bmLog("chu: doc lai " + t + " lan thi duoc");
    use(a, key, 0, id, it, i, n, c);
  }
  function path(p, area, id) {
    if (p.filled) use(p, "fillColor", area, id, p);
    if (p.stroked) use(p, "strokeColor", 0, id, p);
  }
  function one(it) {
    var i, t = it.typename, id, area = 0, tr, b, ps;
    if (it.name === BM_OV) return; // lớp phủ trắng do app tạo
    if (t === "GroupItem") { ps = it.pageItems; for (i = 0; i < ps.length; i++) one(ps[i]); return; }
    id = ++serial;
    try {
      if (t === "PathItem") { try { area = Math.abs(it.area); } catch (e0) {} path(it, area, id); }
      else if (t === "CompoundPathItem") {
        // cả hình ghép dùng chung một màu: chỉ đụng tới MỘT đường con (logo trace có thể có hàng nghìn đường)
        if (!it.pathItems.length) { info.special++; return; }
        try { b = it.geometricBounds; area = Math.abs((b[2] - b[0]) * (b[1] - b[3])) / 2; } catch (e1) {}
        path(it.pathItems[0], area, id);
      } else if (t === "TextFrame") {
        tr = it.textRanges;
        ps = info.look ? info.look(it, tr) : null;
        if (ps) { // màu nhìn thấy nằm trong Appearance, không phải ở ký tự
          if (ps.fill) visit(it, "fillColor", ps.fill, 0, id, it, "app");
          if (ps.stroke) visit(it, "strokeColor", ps.stroke, 0, id, it, "app");
          info.app++; return;
        }
        for (i = 0; i < tr.length; i++) { chr(tr, i, "fillColor", id, it, tr.length); chr(tr, i, "strokeColor", id, it, tr.length); }
      } else if (t === "RasterItem" || t === "PlacedItem") { info.img++; add(it); }
      else if (t === "SymbolItem" || t === "MeshItem" || t === "PluginItem") { info.special++; add(it); }
    } catch (e) { info.err++; }
  }
  for (var n = 0; n < items.length; n++) one(items[n]);
}
var BM_OV = "BU MAU - PHU TRANG";
function bmCovered(it) { // đã có lớp phủ cùng chỗ trong cùng nhóm chưa
  var ps, i, a, b;
  try {
    ps = it.parent.pageItems; a = it.geometricBounds;
    for (i = 0; i < ps.length; i++) if (ps[i].name === BM_OV) {
      b = ps[i].geometricBounds;
      if (Math.abs(a[0] + a[2] - b[0] - b[2]) < 4 && Math.abs(a[1] + a[3] - b[1] - b[3]) < 4) return true;
    }
  } catch (e) {}
  return false;
}
function bmLocked(it) { while (it && it.typename !== "Document" && it.typename !== "Application") { if (it.locked || it.hidden) return true; it = it.parent; } return false; }
function bmWhite() { var c = new CMYKColor(); c.cyan = 0; c.magenta = 0; c.yellow = 0; c.black = 0; return c; }
function bmRast(doc, it, b, res) {
  var o = new RasterizeOptions();
  o.colorModel = RasterizationColorModel.GRAYSCALE; o.transparency = false; o.backgroundBlack = false; o.clippingMask = false; o.padding = 0;
  o.antiAliasingMethod = AntiAliasingMethod.ARTOPTIMIZED; o.resolution = res;
  return doc.rasterize(it, b, o);
}
// Đặt hình trên nền đen (lấy phần sáng) hoặc nền trắng (lấy phần tối), rồi trace thành vector
function bmTracePart(doc, it, L, dark, G) {
  var d, b, w, m, res, rect, g, t, ex, c, i, n = 0, keep = [];
  function sort(x) {
    var j, p, k;
    if (x.typename === "GroupItem") { for (j = 0; j < x.pageItems.length; j++) sort(x.pageItems[j]); return; }
    p = x.typename === "CompoundPathItem" ? x.pathItems[0] : x;
    if (!p || !p.filled) return;
    k = bmCmyk(p.fillColor);
    if (!k && p.fillColor.typename === "RGBColor") k = [0, 0, 0, p.fillColor.red > 127 ? 0 : 100];
    j = x.geometricBounds; // mảnh lọt ra ngoài hình là viền thừa của vùng chụp
    if (j[0] < b[0] - m / 2 || j[1] > b[1] + m / 2 || j[2] > b[2] + m / 2 || j[3] < b[3] - m / 2) return;
    if (k && (k[0] + k[1] + k[2] + k[3] >= 50) === dark) keep.push([x, p]);
  }
  d = it.duplicate(L, ElementPlacement.PLACEATBEGINNING);
  d.opacity = 100; d.blendingMode = BlendModes.NORMAL;
  b = d.visibleBounds; w = Math.max(b[2] - b[0], b[1] - b[3]);
  res = Math.max(72, Math.min(300, Math.floor(3000 * 72 / w)));
  m = Math.max(2, w * 0.02);
  rect = L.pathItems.rectangle(b[1] + 3 * m, b[0] - 3 * m, b[2] - b[0] + 6 * m, b[1] - b[3] + 6 * m); // rộng hơn vùng chụp để mép không lọt nền
  c = bmWhite(); if (!dark) c.black = 100;
  rect.stroked = false; rect.filled = true; rect.fillColor = c;
  g = L.groupItems.add(); rect.move(g, ElementPlacement.PLACEATBEGINNING); d.move(g, ElementPlacement.PLACEATBEGINNING);
  t = bmRast(doc, g, [b[0] - m, b[1] + m, b[2] + m, b[3] - m], res).trace(); d = t.tracing.tracingOptions;
  d.tracingMode = TracingModeType.TRACINGMODEBLACKANDWHITE; d.threshold = dark ? 170 : 90; // hai phần chồng nhẹ lên nhau để không hở
  d.fills = true; d.strokes = false; d.ignoreWhite = false;
  try { d.pathFidelity = 90; d.cornerFidelity = 75; d.noiseFidelity = 4; } catch (e0) {}
  try { ex = t.tracing.expandTracing(false); } catch (e1) { bmLog("  trace can redraw: " + e1.message); app.redraw(); ex = t.tracing.expandTracing(false); }
  sort(ex);
  for (i = 0; i < keep.length; i++) { keep[i][1].filled = true; keep[i][1].fillColor = bmWhite(); keep[i][1].stroked = false; keep[i][0].move(G, ElementPlacement.PLACEATEND); n++; }
  try { ex.remove(); } catch (e2) {}
  return n;
}
function bmClean(G, b) { // bỏ lỗ và đốm li ti do nhiễu ảnh
  var lim = Math.abs((b[2] - b[0]) * (b[1] - b[3])) * 0.0004, i, j, x, n = 0;
  if (G.typename !== "GroupItem") return;
  for (i = G.pageItems.length - 1; i >= 0; i--) {
    x = G.pageItems[i];
    if (x.typename === "CompoundPathItem") { for (j = x.pathItems.length - 1; j >= 0; j--) if (x.pathItems.length > 1 && Math.abs(x.pathItems[j].area) < lim) { x.pathItems[j].remove(); n++; } }
    else if (x.typename === "PathItem" && G.pageItems.length > 1 && Math.abs(x.area) < lim) { x.remove(); n++; }
  }
  if (n) bmLog("  bo " + n + " dom nho");
}
function bmShape(doc, it, L) { // mảng trắng đặc trùng biên dạng
  var G = L.groupItems.add(), a, b, s;
  a = bmTracePart(doc, it, L, false, G); b = bmTracePart(doc, it, L, true, G);
  if (!a && !b) throw new Error("khong tach duoc bien dang");
  try { // gộp thành một mảng liền
    doc.selection = null; G.selected = true;
    app.executeMenuCommand("Live Pathfinder Add"); app.executeMenuCommand("expandStyle");
    s = doc.selection; if (s && s.length === 1) G = s[0];
    bmClean(G, it.geometricBounds);
  } catch (e) { bmLog("  khong gop duoc: " + e.message); }
  bmLog("  bien dang: sang " + a + ", toi " + b + " -> " + G.typename + " " + (G.pageItems ? G.pageItems.length : 1));
  return G;
}
function bmCover(doc, it, op) { // mảng vector trắng cùng biên dạng, Overlay, nằm ngay trên chi tiết
  var L = null, r;
  if (it.typename === "PathItem") {
    r = it.duplicate(it, ElementPlacement.PLACEBEFORE); r.filled = true; r.fillColor = bmWhite(); r.stroked = false;
  } else {
    L = doc.layers.add();
    try { r = bmShape(doc, it, L); r.move(it, ElementPlacement.PLACEBEFORE); } catch (e) { try { L.remove(); } catch (e2) {} throw e; }
    L.remove();
  }
  r.name = BM_OV; r.blendingMode = BlendModes.OVERLAY; r.opacity = op;
}
// Gradient dùng chung nhiều nơi: tạo bản riêng cho vùng chọn thay vì sửa bản gốc
var BM_GEO = ["angle", "hiliteAngle", "hiliteLength", "length", "origin", "matrix"];
function bmGeo(c) { var o = {}, i; for (i = 0; i < BM_GEO.length; i++) try { o[BM_GEO[i]] = c[BM_GEO[i]]; } catch (e) {} return o; } // góc, độ dài, vị trí màu chuyển
function bmGeoTo(o) { var c = new GradientColor(), i; for (i = 0; i < BM_GEO.length; i++) try { if (o && o[BM_GEO[i]] !== undefined) c[BM_GEO[i]] = o[BM_GEO[i]]; } catch (e) {} return c; }
function bmGradSnap(g) { // chép hết số liệu của màu chuyển ngay khi đọc được
  var d = { type: g.type, a: [] }, i, t, k, o, z = g.gradientStops.length, sig = [String(g.name), String(g.type)];
  for (i = 0; i < z; i++) {
    t = g.gradientStops[i]; k = bmCmyk(t.color); o = { k: k, c: k && t.color.typename === "CMYKColor" ? null : t.color, r: t.rampPoint, m: 50, o: 100 };
    try { o.m = t.midPoint; } catch (e) {} try { o.o = t.opacity; } catch (e1) {}
    if (k && !o.c) o.raw = [t.color.cyan, t.color.magenta, t.color.yellow, t.color.black];
    d.a.push(o); sig.push((k ? bmKey(k) : "x") + "@" + Math.round(o.r) + "/" + Math.round(o.m) + "/" + Math.round(o.o));
  }
  d.sig = "g" + sig.join("|"); return d;
}
function bmGradHit(d, m) { for (var i = 0; i < d.a.length; i++) if (d.a[i].k && m["c" + bmKey(d.a[i].k)]) return true; return false; }
function bmGradMake(doc, d, m) {
  var n = doc.gradients.add(), i, s, k, q, z = d.a.length; n.type = d.type;
  while (n.gradientStops.length < z) n.gradientStops.add();
  for (i = 0; i < z; i++) {
    s = n.gradientStops[i]; q = d.a[i]; s.rampPoint = q.r; if (i < z - 1) { try { s.midPoint = q.m; } catch (e) {} }
    try { s.opacity = q.o; } catch (e1) {}
    k = (q.k && m["c" + bmKey(q.k)]) || q.raw;
    if (k) { q = new CMYKColor(); q.cyan = k[0]; q.magenta = k[1]; q.yellow = k[2]; q.black = k[3]; s.color = q; } else s.color = q.c;
  }
  return n;
}
function bmTop(ls, s) { for (var a = 0; a < ls.length; a++) { if (!ls[a].visible) continue; for (var b = 0; b < ls[a].pageItems.length; b++) s.push(ls[a].pageItems[b]); bmTop(ls[a].layers, s); } return s; }
function bmInfo() { return { pat: 0, grad: 0, other: 0, img: 0, special: 0, err: 0, app: 0, look: null, list: [], lock: [], cov: 0, uses: null }; }
function bmSame(a, b) { return Math.abs(a[0] - b[0]) < 0.6 && Math.abs(a[1] - b[1]) < 0.6 && Math.abs(a[2] - b[2]) < 0.6 && Math.abs(a[3] - b[3]) < 0.6; }
function bmOnly(doc, it) { // chọn đúng một hình; false nếu không chọn được (bị khóa, ẩn)
  doc.selection = null; it.selected = true;
  return doc.selection && doc.selection.length === 1;
}
function bmLook(doc, it, tr) { // trả về {fill, stroke} nếu chữ được tô trong Appearance, ngược lại null
  var f = null, k = null, a, b, i, hitF = false, hitS = false, n = Math.min(tr.length, 40);
  if (!tr.length || !bmOnly(doc, it)) return null;
  try { if (doc.defaultFilled) f = bmCmyk(doc.defaultFillColor); } catch (e) {}
  try { if (doc.defaultStroked) k = bmCmyk(doc.defaultStrokeColor); } catch (e1) {}
  for (i = 0; i < n; i++) {
    try { a = bmCmyk(tr[i].characterAttributes.fillColor); } catch (e2) { a = null; } try { b = bmCmyk(tr[i].characterAttributes.strokeColor); } catch (e3) { b = null; }
    if (f && a && bmSame(f, a)) hitF = true;
    if (k && b && bmSame(k, b)) hitS = true;
  }
  bmLog("chu: thay " + (f ? bmKey(f) : "-") + " vien " + (k ? bmKey(k) : "-") + " | ky tu " + (a ? bmKey(a) : "-") + " vien " + (b ? bmKey(b) : "-"));
  if ((f && !hitF) || (k && !hitS)) return { fill: f, stroke: k };
  return null;
}
function bmHold(doc) { var s = doc.selection, a = [], i; if (s && s.length && s.typename !== "TextRange") for (i = 0; i < s.length; i++) a.push(s[i]); return a; }
function bmBack(doc, a) { try { doc.selection = a.length ? a : null; } catch (e) { bmLog("khong tra lai duoc vung chon: " + e.message); } }
function bmWarn(f) {
  var w = [];
  if (f.other) w.push(f.other + " màu không phải CMYK"); if (f.err) w.push(f.err + " chỗ bị lỗi");
  return w.length ? "Không đọc/đổi được: " + w.join(", ") + "." : "";
}
function bmSel(doc) { var s = doc.selection; return s && s.length && s[0] && s[0].typename !== "TextRange" && s.typename !== "TextRange" ? s : null; }
function bmDoc() {
  if (!app.documents.length) throw new Error("Hãy mở file thiết kế trước.");
  if (app.activeDocument.documentColorSpace !== DocumentColorSpace.CMYK) throw new Error("File là RGB. Hãy đổi ở File > Document Color Mode > CMYK Color.");
  return app.activeDocument;
}

function bmListColors(whole) {
  var doc, s, m = {}, L = [], info = bmInfo(), i, r, held = null;
  try {
    doc = bmDoc(); s = whole ? bmTop(doc.layers, []) : bmSel(doc);
    bmLogTo("nhat-ky-quet.txt"); bmLog("QUET " + (whole ? "ca file" : "vung chon"), true);
    if (!s) return bmOut(["FAIL", "Hãy dùng công cụ Selection (phím V) quét chọn thiết kế trước."]);
    held = bmHold(doc); if (!whole) s = held;
    info.look = function (it, tr) { return bmLook(doc, it, tr); };
    bmWalk(s, function (o, key, k, area, id) {
      var n = bmKey(k), e = m["c" + n];
      if (!e) { e = m["c" + n] = { n: n, count: 0, area: 0, last: 0 }; L.push(e); }
      if (e.last !== id) { e.count++; e.last = id; }
      e.area += area;
    }, info);
    bmBack(doc, held); held = null;
    bmLog("quet xong, " + L.length + " mau");
    L.sort(function (x, y) { return y.area - x.area || y.count - x.count; });
    r = ["OK", bmMark(doc) ? "1" : "0", bmWarn(info) + (info.cov ? " " + info.cov + " chi tiết đã có lớp phủ trắng." : ""), info.list.length];
    for (i = 0; i < L.length; i++) r.push(L[i].n + " " + L[i].count);
    return bmOut(r);
  } catch (e2) { if (held) bmBack(doc, held); return bmOut(["FAIL", e2.message]); }
}

function bmReplace(mapEnc, whole, mark, op) { // mapEnc: "c-m-y-k>c-m-y-k" mỗi dòng
  var doc, s, L, m = {}, i, p, q, plan = [], info = bmInfo(), back = [], c, x, n = 0, bad = 0, ids = {}, objs = 0, texts = {}, held = [], ov = 0, ovBad = 0, ovLock = 0, k, gHit = {}, gUse = [], gNew = {}, gText = {}, gData = {};
  function free(it) { // mở khóa hình và các nhóm, lớp chứa nó; nhớ để khóa lại
    var ok = false;
    while (it && it.typename !== "Document" && it.typename !== "Application") { try { if (it.locked) { it.locked = false; back.push(it); ok = true; } } catch (e) {} it = it.parent; }
    return ok;
  }
  function col(k) { c = new CMYKColor(); c.cyan = k[0]; c.magenta = k[1]; c.yellow = k[2]; c.black = k[3]; return c; }
  function put(x) {
    var h = x[6], j, one = true;
    if (x[5] === "app") { // như chọn chữ rồi đổi ô Fill/Stroke bằng tay
      if (!bmOnly(doc, x[0])) throw new Error("khong chon duoc");
      if (x[1] === "fillColor") doc.defaultFillColor = col(x[2]); else doc.defaultStrokeColor = col(x[2]);
      h = bmCmyk(x[1] === "fillColor" ? doc.defaultFillColor : doc.defaultStrokeColor);
      if (!h || !bmSame(h, x[2])) throw new Error("mau khong doi");
      return;
    }
    if (!h) { x[0][x[1]] = col(x[2]); return; }
    for (j = 1; j < h.length; j++) if (h[j][1] !== h[0][1]) one = false;
    if (one && h.length === x[5]) { x[0].textRange.characterAttributes[x[1]] = col(x[2]); return; } // cả khung một màu: đổi một lần
    for (j = h.length - 1; j >= 0; j--) x[0].textRanges[h[j][0]].characterAttributes[x[1]] = col(h[j][1]);
  }
  function gcopy(nm) { if (!gNew[nm]) { gNew[nm] = bmGradMake(doc, gData[nm], m); bmLog("gradient rieng " + nm); } return gNew[nm]; } // gradient mới cho riêng vùng chọn
  function gradIs(o, key, nm) { try { var c = o[key]; return c.typename === "GradientColor" && c.gradient.name === gNew[nm].name; } catch (e) { return false; } }
  function gradText(x, i) { // chữ tô màu chuyển
    var it = x[0], key = x[1], dk = key === "fillColor" ? "defaultFillColor" : "defaultStrokeColor", c, g, nm = x[3], all = x[6] && x[2].length === x[5], j, ok;
    if (all) {
      free(it); if (!bmOnly(doc, it)) bmLog("  chu: khong chon rieng duoc");
      try { g = gcopy(nm); } catch (e1) { bmLog("  chu: tao gradient loi " + e1.message); return false; }
      // cách 1: như chọn chữ rồi đổi ô Fill bằng tay, giữ nguyên góc và vị trí màu chuyển
      try { c = doc[dk]; bmLog("  chu: mac dinh " + c.typename); if (c.typename !== "GradientColor") c = bmGeoTo(x[8]); c.gradient = g; doc[dk] = c; } catch (e2) { bmLog("  chu: cach 1 loi " + e2.message); }
      if (gradIs(doc, dk, nm)) { bmLog("  chu: cach 1 duoc"); return true; }
      // cách 2: gán lên ký tự
      try { j = it.textRange.characterAttributes; c = j[key]; c.gradient = g; j[key] = c; } catch (e3) { bmLog("  chu: cach 2 loi " + e3.message); }
      if (gradIs(it.textRange.characterAttributes, key, nm)) { bmLog("  chu: cach 2 duoc"); return true; }
      // cách 3: màu chuyển mới hoàn toàn
      try { c = bmGeoTo(x[8]); c.gradient = g; it.textRange.characterAttributes[key] = c; } catch (e4) { bmLog("  chu: cach 3 loi " + e4.message); }
      ok = gradIs(it.textRange.characterAttributes, key, nm); bmLog("  chu: cach 3 " + ok); return ok;
    }
    for (j = x[2].length - 1; j >= 0; j--) if (gHit[x[2][j][1]]) {
      nm = x[2][j][1]; ok = it.textRanges[x[2][j][0]].characterAttributes; c = ok[key]; c.gradient = gcopy(nm); ok[key] = c;
    }
    return true;
  }
  function grad(o, key, nm, i) {
    var c = o[key]; c.gradient = gcopy(nm); o[key] = c;
  }
  try {
    doc = bmDoc(); bmLogTo("nhat-ky-doi.txt"); bmLog("DOI MAU " + (whole ? "ca file" : "vung chon"), true);
    L = decodeURIComponent(mapEnc).split("\n");
    for (i = 0; i < L.length; i++) if (L[i]) { p = L[i].split(">"); q = p[1].split("-"); m["c" + p[0]] = [Number(q[0]), Number(q[1]), Number(q[2]), Number(q[3])]; }
    s = whole ? bmTop(doc.layers, []) : bmSel(doc);
    if (!s) return bmOut(["FAIL", "Vùng chọn đã mất. Hãy quét chọn lại thiết kế."]);
    held = bmHold(doc); if (!whole) s = held;
    info.look = function (it, tr) { free(it); return bmLook(doc, it, tr); };
    info.uses = function (g, key, it, tid, ci, cn, gc) { // quyết định ngay lúc đọc; không giữ tham chiếu tới ký tự
      var d = bmGradSnap(g), nm = d.sig, z;
      if (gHit[nm] === undefined) { gHit[nm] = bmGradHit(d, m); gData[nm] = d; }
      if (cn === undefined) { if (gHit[nm]) gUse.push([it, key, null, nm, tid]); return; }
      z = gText[tid + key]; if (!z) z = gText[tid + key] = [it, key, [], nm, tid, cn, true, false, bmGeo(gc)];
      z[2].push([ci, nm]); if (nm !== z[3]) z[6] = false;
      if (gHit[nm] && !z[7]) { z[7] = true; gUse.push(z); }
    };
    // đọc hết rồi mới đổi, để màu vừa đổi không bị đổi thêm lần nữa
    bmWalk(s, function (o, key, k2, area, id, it, ci, cn) {
      var t = m["c" + bmKey(k2)], g;
      if (!t) return;
      if (it === null) return; // gradient trong vùng chọn xử lý riêng bên dưới
      if (ci === "app") { plan.push([o, key, t, id, it, "app"]); return; }
      if (cn === undefined) { plan.push([o, key, t, id, it, 0]); return; }
      // chữ: không giữ tham chiếu tới từng ký tự, chỉ nhớ khung chữ và vị trí
      g = texts[id + key]; if (!g) { g = texts[id + key] = [it, key, t, id, it, cn, []]; plan.push(g); }
      g[6].push([ci, t]);
    }, info);
  } catch (e1) { if (doc) bmBack(doc, held); return bmOut(["FAIL", e1.message]); }
  bmLog("doc xong, can doi " + plan.length + " cho + " + gUse.length + " hinh gradient; anh " + info.img + ", dac biet " + info.special + ", pattern " + info.pat + ", gradient " + info.grad + ", loi " + info.err);
  try {
  if (!plan.length && !gUse.length && !(op && info.list.length)) { bmBack(doc, held); return bmOut(["FAIL", "Không tìm thấy màu nào trong danh sách để đổi."]); }
  for (i = 0; i < plan.length; i++) {
    x = plan[i];
    try { bmLog(i + " " + (x[4] ? x[4].typename + (x[4].parent ? "<" + x[4].parent.typename : "") + (x[4].clipping ? " clip" : "") + (x[4].guides ? " guide" : "") : "stop") + " " + x[1] + (x[5] === "app" ? " APPEARANCE" : "") + (x[6] ? " chu " + x[6].length + "/" + x[5] : "")); } catch (e9) { bmLog(i + " ?"); }
    try { put(x); } catch (e2) { try { if (!x[4] || !free(x[4])) throw e2; put(x); } catch (e3) { bad++; continue; } }
    n++; if (!ids["i" + x[3]]) { ids["i" + x[3]] = true; objs++; }
  }
  bmLog("doi xong " + n + ", loi " + bad);
  for (i = 0; i < gUse.length; i++) {
    x = gUse[i];
    try {
      if (x[2]) { if (!gradText(x, i)) throw new Error("chu mau chuyen khong doi"); }
      else { try { grad(x[0], x[1], x[3], i); } catch (e13) { if (!free(x[0])) throw e13; grad(x[0], x[1], x[3], i); } }
      n++;
      if (!ids["i" + x[4]]) { ids["i" + x[4]] = true; objs++; }
    } catch (e8) { bad++; bmLog("  gradient loi: " + e8.message); }
  }
  if (op) for (i = 0; i < info.list.length; i++) {
    try { // ảnh đang khóa (nền mockup...) thì không đụng tới
      if (whole && info.lock[i]) { ovLock++; continue; }
      bmLog("phu trang " + i + " " + info.list[i].typename); bmCover(doc, info.list[i], op); ov++;
    } catch (e7) { ovBad++; bmLog("  phu loi: " + e7.message); }
  }
  bmBack(doc, held);
  for (i = back.length - 1; i >= 0; i--) { try { back[i].locked = true; } catch (e4) {} }
  if (mark) { try { if (!bmMark(doc)) { x = doc.swatches.add(); c = new CMYKColor(); c.cyan = 0; c.magenta = 0; c.yellow = 0; c.black = 0; x.color = c; x.name = BM_MARK; } } catch (e5) {} }
  bmLog("KET THUC");
  return bmOut(["OK", "Đã đổi màu " + objs + " hình." + (bad ? " LỖI " + bad + " chỗ, hãy kiểm tra lại." : "") + (ov ? " Phủ trắng Overlay " + op + "% lên " + ov + " chi tiết." : "") + (ovBad ? " KHÔNG phủ được " + ovBad + " chi tiết." : "") + (ovLock ? " Bỏ qua " + ovLock + " ảnh đang khóa." : "") + (!op && info.list.length ? " Còn " + info.list.length + " chi tiết không đổi màu được." : "") + " " + bmWarn(info) + " Ctrl+Z để về màu gốc."]);
  } catch (e10) { // không để lệnh dừng giữa chừng mà không báo
    bmLog("LOI: " + e10.message + " dong " + e10.line); try { bmBack(doc, held); } catch (e11) {}
    for (i = back.length - 1; i >= 0; i--) { try { back[i].locked = true; } catch (e12) {} }
    return bmOut(["FAIL", (n ? "Đã đổi " + n + " chỗ rồi bị lỗi, hãy Ctrl+Z. " : "Chưa đổi được màu. ") + "Lỗi: " + e10.message]);
  }
}

// ---- Bút hút màu: dùng chính công cụ Eyedropper của Illustrator ----
var bmPk = null, BM_SENT = [1.3, 2.7, 4.1, 3.3];
function bmPickStart() {
  var doc, c;
  try {
    doc = bmDoc(); if (bmPk) bmPickStop();
    bmPk = { doc: doc, held: bmHold(doc), fill: null, filled: true };
    doc.selection = null; // bỏ chọn, để bút không đổ màu vào thiết kế
    try { bmPk.filled = doc.defaultFilled; bmPk.fill = doc.defaultFillColor; } catch (e0) {}
    c = new CMYKColor(); c.cyan = BM_SENT[0]; c.magenta = BM_SENT[1]; c.yellow = BM_SENT[2]; c.black = BM_SENT[3];
    doc.defaultFilled = true; doc.defaultFillColor = c;
    app.selectTool("Adobe Eyedropper Tool");
    return bmOut(["OK"]);
  } catch (e) { bmPickStop(); return bmOut(["FAIL", "Không bật được bút hút màu: " + e.message]); }
}
function bmPickPoll() {
  var d, k;
  try {
    if (!bmPk || !app.documents.length || app.activeDocument !== bmPk.doc) return bmOut(["STOP", "Đã đổi sang file khác nên dừng hút màu."]);
    d = bmPk.doc;
    if (!d.defaultFilled) return bmOut(["NONE", "Chỗ đó không có màu tô, hãy bấm chỗ khác."]);
    k = bmCmyk(d.defaultFillColor);
    if (!k) return bmOut(["NONE", "Chỗ đó là gradient, pattern hoặc màu không phải CMYK, hãy bấm chỗ khác."]);
    if (bmSame(k, BM_SENT)) return bmOut(["WAIT"]);
    return bmOut(["OK", Math.round(k[0]), Math.round(k[1]), Math.round(k[2]), Math.round(k[3])]);
  } catch (e) { return bmOut(["STOP", e.message]); }
}
function bmPickStop() {
  var p = bmPk; bmPk = null;
  if (!p) return bmOut(["OK"]);
  try { p.doc.selection = null; if (p.fill && p.fill.typename !== "NoColor") p.doc.defaultFillColor = p.fill; p.doc.defaultFilled = p.filled; } catch (e) {}
  bmBack(p.doc, p.held);
  try { app.selectTool("Adobe Select Tool"); } catch (e2) {}
  return bmOut(["OK"]);
}

function bmOpenChart(pEnc, nEnc) {
  try { // mở một bản chép ở Desktop để không sửa bản trong app
    var n = nEnc || "Mau%20chuan%2048%20mau.pdf", a = new File(decodeURIComponent(pEnc) + "/" + n), b = new File(Folder.desktop.absoluteURI + "/" + n);
    if (!b.exists && !a.copy(b)) return bmOut(["FAIL", "Không chép được bảng màu ra Desktop."]);
    var d = app.open(b);
    if (n.indexOf("14%20TRANG") >= 0 && d.artboards.length === 1) { // chia thành 14 artboard 60 x 60 cm
      var N = ["01 DO", "02 DO DO", "03 HONG TUOI VA CAM", "04 HONG TRAM", "05 TIM", "06 XANH DUONG", "07 XANH DEN", "08 XANH YA NGOC", "09 XANH LA", "10 DA CHUOI VA REU", "11 VANG VA RAT NHAT", "12 NAU DONG TUOI", "13 NAU DONG TRAM", "14 XAM DEN"], R = d.artboards[0].artboardRect, S = 600 * 72 / 25.4, P = 620 * 72 / 25.4, i, x, y, q;
      for (i = 0; i < N.length; i++) {
        x = R[0] + (i % 5) * P; y = R[1] - Math.floor(i / 5) * P; q = [x, y, x + S, y - S];
        if (i) d.artboards.add(q); else d.artboards[0].artboardRect = q;
        d.artboards[i].name = N[i];
      }
      d.artboards.setActiveArtboardIndex(0);
      return bmOut(["OK", "Đã mở bảng 14 trang, mỗi trang một artboard 60 x 60 cm."]);
    }
    return bmOut(["OK", "Đã mở bảng màu, bản chép nằm ở Desktop."]);
  } catch (e) { return bmOut(["FAIL", "Không mở được bảng màu: " + e.message]); }
}
