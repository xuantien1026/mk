#target illustrator
#include "../lib/mask_transform.jsx"

// Automated tests for MaskTransform.resize. They need Illustrator, so `npm test`
// (node --test, which only picks up .js files) doesn't run them: run this file from
// File > Scripts > Other Script... with any document open (or none). Everything happens in throw-away documents that are closed without
// saving; open documents only get their selection cleared.
//
// The mask test needs test/fixtures/opacity_mask.ai: one item named "GRADIENT MASK"
// whose opacity mask is a single rectangle filled with a linear gradient. Without the
// file that test is reported as SKIP.
//
// Set $.global.MK_TEST_NO_ALERT = true before including to get the report as the
// script's result instead of an alert (used when driving Illustrator from outside).

var MaskTransformTests = (function () {
    var FIXTURE = File(File($.fileName).parent + '/fixtures/opacity_mask.ai');
    var results = [];
    var docs = [];
    var tmpFiles = [];

    function newDoc() {
        var d = app.documents.add(DocumentColorSpace.CMYK, 4000, 4000);
        docs.push(d);
        return d;
    }
    function closeDocs() {
        for (var i = docs.length - 1; i >= 0; i--) {
            try { docs[i].close(SaveOptions.DONOTSAVECHANGES); } catch (e) {}
        }
        docs = [];
        for (var j = 0; j < tmpFiles.length; j++) {
            try { tmpFiles[j].remove(); } catch (e2) {}
        }
        tmpFiles = [];
    }
    function assert(cond, msg) { if (!cond) throw new Error(msg); }
    function near(a, b, tol, what) {
        assert(Math.abs(a - b) <= (tol || 0.05), what + ': mong đợi ' + b.toFixed(3) + ', thực tế ' + a.toFixed(3));
    }
    // `origin` defaults to the centre of `before`; tests that expect another origin
    // state it themselves (independently of the library's own calculation).
    function expectBounds(item, before, sx, sy, what, origin) {
        var o = origin || [(before[0] + before[2]) / 2, (before[1] + before[3]) / 2];
        var s = sx / 100, t = sy / 100, b = item.geometricBounds;
        near(b[0], o[0] + s * (before[0] - o[0]), 0.05, what + ' trái');
        near(b[1], o[1] + t * (before[1] - o[1]), 0.05, what + ' trên');
        near(b[2], o[0] + s * (before[2] - o[0]), 0.05, what + ' phải');
        near(b[3], o[1] + t * (before[3] - o[1]), 0.05, what + ' dưới');
    }
    function sameBounds(item, before, what) {
        var b = item.geometricBounds;
        for (var i = 0; i < 4; i++) near(b[i], before[i], 0.001, what + ' không được thay đổi [' + i + ']');
    }
    function expectThrow(fn, pattern, what) {
        var threw = null;
        try { fn(); } catch (e) { threw = e; }
        assert(threw, what + ': phải báo lỗi nhưng không');
        assert(pattern.test(threw.message), what + ': lỗi không đúng: ' + threw.message);
    }
    function rect(doc, left, top, w, h, name) {
        var r = doc.layers[0].pathItems.rectangle(top, left, w, h);
        if (name) r.name = name;
        return r;
    }
    function run(name, fn) {
        var t0 = new Date().getTime();
        try {
            var note = fn();
            results.push({ status: note === 'SKIP' ? 'SKIP' : 'PASS', name: name, msg: note && note !== 'SKIP' ? note : '',
                secs: (new Date().getTime() - t0) / 1000 });
        } catch (e) {
            results.push({ status: 'FAIL', name: name, msg: e.message + (e.line ? ' (dòng ' + e.line + ')' : ''), secs: 0 });
        } finally {
            closeDocs();
        }
    }

    // ------------------------------------------------------------------ tests

    run('rectangle 130% x 80%', function () {
        var d = newDoc(), r = rect(d, 1000, 3000, 400, 200);
        var b0 = r.geometricBounds;
        r = MaskTransform.resize(d, r, 130, 80);
        expectBounds(r, b0, 130, 80, 'rectangle');
    });

    run('stroke widths unchanged (group of stroked paths)', function () {
        var d = newDoc(), g = d.layers[0].groupItems.add();
        var a = g.pathItems.rectangle(3000, 1000, 300, 300), b = g.pathItems.ellipse(2900, 1400, 200, 100);
        a.stroked = b.stroked = true; a.strokeWidth = 4; b.strokeWidth = 7;
        var b0 = g.geometricBounds;
        g = MaskTransform.resize(d, g, 150, 60);
        expectBounds(g, b0, 150, 60, 'group');
        near(g.pathItems[0].strokeWidth + g.pathItems[1].strokeWidth, 11, 0.001, 'tổng độ dày nét');
    });

    run('compound path', function () {
        var d = newDoc(), cp = d.layers[0].compoundPathItems.add();
        cp.pathItems.rectangle(3000, 1000, 400, 400);
        var hole = cp.pathItems.rectangle(2900, 1100, 200, 200); hole.reverse = true;
        var b0 = cp.geometricBounds;
        cp = MaskTransform.resize(d, cp, 77.7, 123.4);
        expectBounds(cp, b0, 77.7, 123.4, 'compound path');
    });

    run('clipped group (hidden art larger than the clip)', function () {
        var d = newDoc(), g = d.layers[0].groupItems.add();
        g.pathItems.rectangle(3500, 500, 2000, 1500);       // art, mostly hidden
        var clip = g.pathItems.rectangle(3000, 1000, 400, 300);
        clip.move(g, ElementPlacement.PLACEATBEGINNING);
        g.clipped = true;
        var b0 = g.geometricBounds;
        g = MaskTransform.resize(d, g, 130, 80);
        expectBounds(g, b0, 130, 80, 'clipped group', [1200, 2850]);   // centre of the clip path
    });

    run('clipped group nested in a plain group (design-like)', function () {
        var d = newDoc(), outer = d.layers[0].groupItems.add();
        outer.pathItems.rectangle(2400, 1100, 100, 100);                // small visible art
        var g = outer.groupItems.add();
        g.pathItems.rectangle(3500, 500, 2000, 1500);                    // hidden art
        var clip = g.pathItems.rectangle(3000, 1000, 400, 300);
        clip.move(g, ElementPlacement.PLACEATBEGINNING);
        g.clipped = true;
        var b0 = outer.geometricBounds;
        outer = MaskTransform.resize(d, outer, 125, 90);
        // visible box = clip [1000,3000,1400,2700] ∪ small [1100,2400,1200,2300] → centre (1200, 2650)
        expectBounds(outer, b0, 125, 90, 'outer group', [1200, 2650]);
    });

    run('point text (scales about its anchor)', function () {
        var d = newDoc(), t = d.layers[0].textFrames.add();
        t.contents = 'XL 123'; t.position = [1000, 3000]; t.textRange.characterAttributes.size = 72;
        var b0 = t.geometricBounds, a = t.anchor;
        t = MaskTransform.resize(d, t, 140, 90);
        expectBounds(t, b0, 140, 90, 'text', [a[0], a[1]]);
    });

    run('area text', function () {
        var d = newDoc(), p = d.layers[0].pathItems.rectangle(3000, 1000, 400, 200);
        var t = d.layers[0].textFrames.areaText(p); t.contents = 'hello world';
        var b0 = t.geometricBounds;
        t = MaskTransform.resize(d, t, 130, 80);
        expectBounds(t, b0, 130, 80, 'area text');
    });

    run('nested child: only the child changes', function () {
        var d = newDoc(), g = d.layers[0].groupItems.add();
        var sib = g.pathItems.rectangle(3000, 1000, 300, 300); sib.name = 'SIB';
        var kid = g.pathItems.rectangle(3000, 1500, 300, 300); kid.name = 'KID';
        var sb = sib.geometricBounds, kb = kid.geometricBounds;
        kid = MaskTransform.resize(d, kid, 50, 200);
        expectBounds(kid, kb, 50, 200, 'child');
        assert(kid.parent.typename === 'GroupItem', 'child phải còn trong group');
        sameBounds(d.layers[0].groupItems[0].pageItems.getByName('SIB'), sb, 'sibling');
    });

    run('names: restored, unnamed stays unnamed, duplicate names untouched', function () {
        var d = newDoc();
        var a = rect(d, 1000, 3000, 200, 200, 'PART');
        var twin = rect(d, 2000, 3000, 200, 200, 'PART');
        var anon = rect(d, 1000, 2000, 200, 200);
        var tb = twin.geometricBounds, ab = a.geometricBounds;
        a = MaskTransform.resize(d, a, 120, 120);
        anon = MaskTransform.resize(d, anon, 120, 120);
        assert(a.name === 'PART', 'tên phải được giữ: "' + a.name + '"');
        assert(anon.name === '', 'đối tượng không tên phải giữ không tên: "' + anon.name + '"');
        expectBounds(a, ab, 120, 120, 'named');
        sameBounds(d.layers[0].pathItems[1], tb, 'twin');   // order: anon, twin, a (top first)
    });

    run('selection left in another document', function () {
        var other = newDoc(), o = rect(other, 1000, 3000, 100, 100);
        o.selected = true;
        var d = newDoc(), r = rect(d, 1000, 3000, 300, 300);
        var b0 = r.geometricBounds;
        r = MaskTransform.resize(d, r, 110, 90);
        expectBounds(r, b0, 110, 90, 'rectangle');
    });

    run('rejects: locked item, hidden item, locked layer, locked group', function () {
        var d = newDoc();
        var a = rect(d, 1000, 3000, 200, 200); a.locked = true;
        var ab = a.geometricBounds;
        expectThrow(function () { MaskTransform.resize(d, a, 120, 120); }, /khoá/, 'locked item');
        a.locked = false; sameBounds(a, ab, 'locked item');
        var h = rect(d, 1500, 3000, 200, 200); h.hidden = true;
        expectThrow(function () { MaskTransform.resize(d, h, 120, 120); }, /ẩn/, 'hidden item');
        var L = d.layers.add(), lr = L.pathItems.rectangle(2000, 1000, 200, 200), lb = lr.geometricBounds;
        L.locked = true;
        expectThrow(function () { MaskTransform.resize(d, lr, 120, 120); }, /layer.*khoá/, 'locked layer');
        L.locked = false; sameBounds(lr, lb, 'item on locked layer');
        var g = d.layers[0].groupItems.add(), gk = g.pathItems.rectangle(1500, 2000, 200, 200);
        g.locked = true;
        expectThrow(function () { MaskTransform.resize(d, gk, 120, 120); }, /khoá/, 'locked group');
    });

    run('rejects: invalid scale', function () {
        var d = newDoc(), r = rect(d, 1000, 3000, 200, 200), b0 = r.geometricBounds;
        var bad = [[0, 100], [100, -50], [NaN, 100], [100, Infinity], ['120', 100]];
        for (var i = 0; i < bad.length; i++) {
            expectThrow(function () { MaskTransform.resize(d, r, bad[i][0], bad[i][1]); }, /tỉ lệ/, 'scale ' + bad[i]);
        }
        sameBounds(r, b0, 'rectangle');
    });

    run('rejects: result would leave the canvas', function () {
        var d = newDoc(), r = rect(d, 9000, 2100, 2000, 200), b0 = r.geometricBounds;   // right edge near the canvas edge
        expectThrow(function () { MaskTransform.resize(d, r, 300, 100); }, /canvas/, 'grow past edge');
        sameBounds(r, b0, 'rectangle');
    });

    run('100% x 100% is a no-op without playing', function () {
        var d = newDoc(), r = rect(d, 1000, 3000, 200, 200), b0 = r.geometricBounds, p = MaskTransform.stats.plays;
        var out = MaskTransform.resize(d, r, 100, 100);
        assert(MaskTransform.stats.plays === p, 'không được chạy action');
        sameBounds(out, b0, 'rectangle');
    });

    run('extreme scales: 5% and 1000%', function () {
        var d = newDoc(), r = rect(d, 1500, 2500, 300, 200), b0 = r.geometricBounds;
        r = MaskTransform.resize(d, r, 5, 1000);
        expectBounds(r, b0, 5, 1000, 'rectangle');
    });

    run('stability: 30 resizes across 5 items at different places', function () {
        var d = newDoc(), i, k, names = [];
        for (k = 0; k < 5; k++) { rect(d, 300 + k * 650, 3600 - k * 650, 300, 150, 'S' + k); names.push('S' + k); }
        app.redraw();
        var t0 = new Date().getTime();
        for (i = 0; i < 6; i++) {
            for (k = 0; k < 5; k++) {
                var it = d.layers[0].pageItems.getByName(names[k]), b0 = it.geometricBounds, s = i % 2 ? 80 : 125;
                it = MaskTransform.resize(d, it, s, 100 * 100 / s);
                expectBounds(it, b0, s, 100 * 100 / s, names[k] + ' lần ' + (i + 1));
            }
        }
        return ((new Date().getTime() - t0) / 30000).toFixed(2) + 's / lần';
    });

    run('opacity mask follows the artwork (fixture)', function () {
        if (!FIXTURE.exists) return 'SKIP';
        // Work on a temporary copy: opening the fixture itself would act on (and then
        // close, unsaved) the user's own window if they have it open.
        var tmp = File(Folder.temp + '/_mk_opacity_mask_' + new Date().getTime() + '.ai');
        assert(FIXTURE.copy(tmp), 'không sao chép được fixture: ' + FIXTURE.error);
        var src;
        try { src = app.open(tmp); }
        finally { if (!src) tmp.remove(); }
        docs.push(src);
        tmpFiles.push(tmp);
        var item = src.pageItems.getByName('GRADIENT MASK');
        var before = maskRelative(src, item);
        item = MaskTransform.resize(src, item, 130, 80);
        var after = maskRelative(src, item);
        near(after.x, before.x * 1.3, 0.1, 'mask x');
        near(after.y, before.y * 0.8, 0.1, 'mask y');
        near(after.w, before.w * 1.3, 0.1, 'mask rộng');
        near(after.h, before.h * 0.8, 0.1, 'mask cao');
    });

    // The mask rectangle relative to the artwork's top-left, read from an SVG export
    // (the DOM can't see the mask). Artboard = the art's bounds, so the art starts at 0,0.
    function maskRelative(doc, item) {
        var b = item.visibleBounds;
        doc.artboards[0].artboardRect = b;
        var f = File(Folder.temp + '/_mk_mask_check.svg');
        doc.exportFile(f, ExportType.SVG, new ExportOptionsSVG());
        f.open('r'); var svg = f.read(); f.close(); f.remove();
        var m = /<mask[\s\S]*?<\/mask>/.exec(svg);
        assert(m, 'không thấy <mask> trong SVG — đối tượng không có opacity mask?');
        var r = /<rect\s+x="([-\d.]+)"\s+y="([-\d.]+)"[^>]*?width="([\d.]+)"\s+height="([\d.]+)"/.exec(m[0]);
        assert(r, 'mask không phải là một hình chữ nhật');
        return { x: +r[1], y: +r[2], w: +r[3], h: +r[4] };
    }

    MaskTransform.cleanup();

    var pass = 0, fail = 0, skip = 0, lines = [];
    for (var i = 0; i < results.length; i++) {
        var r = results[i];
        if (r.status === 'PASS') pass++; else if (r.status === 'FAIL') fail++; else skip++;
        lines.push(r.status + '  ' + r.name + (r.msg ? '  —  ' + r.msg : ''));
    }
    return 'MaskTransform.resize: ' + pass + ' PASS, ' + fail + ' FAIL, ' + skip + ' SKIP\n\n' + lines.join('\n');
})();

if ($.global.MK_TEST_NO_ALERT) MaskTransformTests; else alert(MaskTransformTests);
