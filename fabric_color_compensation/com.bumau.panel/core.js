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
