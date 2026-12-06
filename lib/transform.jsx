// transform.jsx — transform primitives that behave exactly like Illustrator's own
// Object > Transform commands, so EVERYTHING attached to an item follows it.
//
// Why not the DOM's resize()/transform()/translate()/.position =: they skip artwork
// the DOM can't see. Opacity masks are the known case — the art changes and the mask
// stays behind (verified by SVG export). A UI-level transform carries everything, and
// a script can trigger one only by playing an Action. Each primitive does that, checks
// its inputs first and verifies its result after, so a call either does exactly what
// it says or throws.
//
// Public surface:
//   Transform.resize(doc, item, sx, sy)
//       Scale by sx% horizontally and sy% vertically — gradients and pattern fills scale
//       with the art, stroke widths stay untouched (same as the DOM's resize(sx, sy,
//       true, true, true, true, false)) — about the point Illustrator's own Scale
//       uses: the centre of the item's visible box — for a clipped group that is the
//       clip path, not geometricBounds — or, for point text, its anchor. Size is exact;
//       read the new position from the returned item.
//       Returns a LIVE reference to the item: use it, not the one passed in, which is
//       dead after the action plays. Throws — with the document unchanged — on bad
//       input, a locked/hidden item, or a result that would leave the canvas; throws
//       if the measured result isn't the expected one.
//   Transform.move(doc, item, dx, dy)
//       Move by dx, dy points (+dy = up, like the DOM). Pattern fills move with the
//       item, exactly as with `.position =`. Returns the LIVE reference; same checks
//       and guarantees as resize.
//   Transform.cleanup()
//       Unload the action set. Call once at the end of a run, including on errors.
//   Transform.stats      { plays } — for tests and diagnostics.
//   Transform.canvasBox(doc)   [left, top, right, bottom] the primitives keep items
//                        inside (the canvas, less a little slack) — for diagnostics.
//
// Hard-won facts this relies on (each was measured, see test/transform.test.jsx):
// - Only RECORDED action steps play; hand-written ones load but play as "not currently
//   available". transform.aia is the recorded Scale step, only numbers swapped.
//   Its 'delX'/'delY' parameters are an offset from the selection centre: kept at 0.
// - app.doScript does NOT throw when a step can't run (it shows a dialog and does
//   nothing), so every call is verified by measuring the result.
// - The first Scale played after a selection change uses the PREVIOUS selection's
//   centre as its origin. Playing a no-op (100%) action first fixes that, so each set
//   holds NOOP + RESIZE and both are played: one load, two plays.
// - doScript plays against the UI selection, which only follows the DOM after
//   app.redraw(); without one, Adobe's "magic undo" can also revert the action.
// - A selection left in ANY open document stops `.selected = true` working here.
// - doc.pageItems is a cache refreshed on redraw: getByName misses a name set since the
//   last redraw. The reference passed in is dead after doScript, so the item is found
//   again by a unique temporary name — after a redraw.
// - Past the canvas edge, bounds are clamped (pinned to the edge), so a result there
//   can't be measured. The truthful area is probed once per document.
// - Repeated load/unload can wear out the action engine for the session: one set name,
//   unload only right before the next load, never right after a play.

var Transform = (function () {
    var SET_NAME  = 'MK_TRANSFORM';
    var TOLERANCE = 0.05;   // pt
    var stats     = { plays: 0 };
    var canvasCache = {};   // doc.name -> [left, top, right, bottom] where bounds are truthful

    var libFolder = File($.fileName).parent;
    var templates = {};     // kind ('scale' | 'move') -> text of transform_<kind>.aia

    function fail(msg) {
        throw new Error('Transform: ' + msg);
    }

    function readTemplate(kind) {
        if (templates.hasOwnProperty(kind)) return templates[kind];
        var f = File(libFolder + '/transform_' + kind + '.aia');
        if (!f.exists) fail('không tìm thấy file action:\n' + f.fsName);
        f.encoding = 'UTF-8';
        f.open('r');
        templates[kind] = f.read();
        f.close();
        return templates[kind];
    }

    // Name fields are stored as `[ <byte count>\n<hex>\n]` (ASCII names only).
    function nameField(s) {
        var h = '';
        for (var i = 0; i < s.length; i++) {
            var c = s.charCodeAt(i).toString(16);
            h += (c.length < 2 ? '0' + c : c);
        }
        return '[ ' + s.length + '\n' + h + '\n]';
    }

    // `unit real` values must carry a decimal point; toFixed also keeps exponent
    // notation (1e-7) out of the file.
    function real(v) {
        return Number(v).toFixed(6);
    }

    function fill(kind, values) {
        return readTemplate(kind).replace(/\{\{(\w+)\}\}/g, function (whole, key) {
            if (!values.hasOwnProperty(key)) fail('placeholder không xác định: ' + whole);
            return values[key];
        });
    }

    function scaleAction(index, name, sx, sy) {
        return fill('scale', { ACTION_INDEX: String(index), ACTION_NAME: nameField(name), SCALE_H: real(sx), SCALE_V: real(sy) });
    }

    // +dy = up, same as the DOM's coordinates.
    function moveAction(index, name, dx, dy) {
        return fill('move', { ACTION_INDEX: String(index), ACTION_NAME: nameField(name), MOVE_H: real(dx), MOVE_V: real(dy) });
    }

    function loadSet(actions) {
        var text = '/version 3\n/name ' + nameField(SET_NAME) + '\n/isOpen 1\n/actionCount ' + actions.length + '\n'
            + actions.join('\n');
        var out = File(Folder.temp + '/' + SET_NAME + '.aia');
        out.encoding = 'UTF-8';
        out.open('w');
        out.write(text);
        out.close();
        try { app.unloadAction(SET_NAME, ''); } catch (e) {}
        app.loadAction(out);
        try { out.remove(); } catch (e2) {}
    }

    // ------------------------------------------------------------------ checks

    function describe(item) {
        return item.name ? '"' + item.name + '"' : '(' + item.typename + ' không tên)';
    }

    // `.selected = true` silently does nothing on a locked/hidden item or inside a
    // locked/hidden group or layer — catch it up front with a useful message.
    function checkSelectable(item) {
        var p = item;
        while (p && p.typename !== 'Document') {
            if (p.typename === 'Layer') {
                if (p.locked)   fail('layer "' + p.name + '" đang bị khoá.');
                if (!p.visible) fail('layer "' + p.name + '" đang bị ẩn.');
            } else {
                if (p.locked) fail(describe(p) + ' đang bị khoá.');
                if (p.hidden) fail(describe(p) + ' đang bị ẩn.');
            }
            p = p.parent;
        }
    }

    // The canvas (drawing area): a CANVAS_SIZE square, centred where the first artboard
    // was when the document was created — which the script can't read. Illustrator's own
    // transforms refuse to put any object completely past it ("…would make some objects
    // fall completely off the drawing area"); the DOM doesn't, but past the right and
    // bottom edges it reports clamped bounds. Only those two edges can be found from a
    // script, so they are measured — a 10pt probe square walked out from the artboard's
    // centre (binary search) until its bounds disagree with where it was put — and the
    // left and top edges are derived from the fixed size. (Measured on 4000pt and
    // 16299pt documents: the DOM accepts any left/top position, so probing those sides
    // finds nothing.) Uses a temporary layer so locked layers don't matter.
    var CANVAS_SIZE = 16383;   // pt, 227.54 in — non-Large-Canvas documents
    //
    // Cached per document name, but names get reused (a new "Untitled-2" after the old
    // one closed), so a cached entry is re-checked on every use — 4 probe squares, just
    // inside and just outside each measured edge — and measured again if it's wrong.
    function canvasBox(doc) {
        var ab = doc.artboards[0].artboardRect;
        var cx = (ab[0] + ab[2]) / 2, cy = (ab[1] + ab[3]) / 2;
        var layer = doc.layers.add();
        layer.name = '__MK_CANVAS_PROBE';
        function truthful(x, y) {
            var r = layer.pathItems.rectangle(y + 5, x - 5, 10, 10);
            var b = r.geometricBounds;
            r.remove();
            return Math.abs(b[0] - (x - 5)) < 0.01 && Math.abs(b[1] - (y + 5)) < 0.01
                && Math.abs(b[2] - (x + 5)) < 0.01 && Math.abs(b[3] - (y - 5)) < 0.01;
        }
        function reach(ddx, ddy) {
            var lo = 0, hi = 40000;
            if (truthful(cx + ddx * hi, cy + ddy * hi)) return hi;
            while (hi - lo > 1) {
                var mid = (lo + hi) / 2;
                if (truthful(cx + ddx * mid, cy + ddy * mid)) lo = mid; else hi = mid;
            }
            return lo;
        }
        // `right`/`bottom` are the furthest probe CENTRES whose bounds are truthful (1pt
        // precision), so the edge lies within 2pt beyond them.
        function stillValid(e) {
            return truthful(e.right, cy) && !truthful(e.right + 2, cy)
                && truthful(cx, e.bottom) && !truthful(cx, e.bottom - 2);
        }
        var edges;
        try {
            edges = canvasCache.hasOwnProperty(doc.name) ? canvasCache[doc.name] : null;
            if (!edges || !stillValid(edges)) {
                edges = { right: cx + reach(1, 0), bottom: cy - reach(0, -1) };
                canvasCache[doc.name] = edges;
            }
        } finally {
            layer.remove();
        }
        // 5pt of the probe square + a little slack on every side
        return [edges.right - CANVAS_SIZE + 10, edges.bottom + CANVAS_SIZE - 10, edges.right - 10, edges.bottom + 10];
    }

    // ------------------------------------------------------------------ origin

    // The Scale step scales about the centre of the selection box AS ILLUSTRATOR'S UI
    // SEES IT, which is not always geometricBounds (measured):
    //   - point text: about its anchor (left end of the baseline);
    //   - clipped group: the clip path's box — geometricBounds includes the hidden art;
    //   - a group: the union of its children's boxes, so a clipped group nested at any
    //     depth counts with its clip box.
    // Everything else (paths, compound paths, area text, plain groups — text inside a
    // group counts with its geometricBounds) uses geometricBounds.
    function union(a, b) {
        return a ? [Math.min(a[0], b[0]), Math.max(a[1], b[1]), Math.max(a[2], b[2]), Math.min(a[3], b[3])] : b;
    }

    function clipBox(group) {
        for (var i = 0; i < group.pageItems.length; i++) {
            var p = group.pageItems[i];
            if ((p.typename === 'PathItem' && p.clipping)
                || (p.typename === 'CompoundPathItem' && p.pathItems.length && p.pathItems[0].clipping)) {
                return p.geometricBounds;
            }
        }
        return null;
    }

    // True if a clipped group sits anywhere below `group`. Walks only the groups, not
    // every path: FADED groups hold hundreds of paths.
    function hasClippedDescendant(group) {
        for (var i = 0; i < group.groupItems.length; i++) {
            var g = group.groupItems[i];
            if (g.clipped || hasClippedDescendant(g)) return true;
        }
        return false;
    }

    function uiBox(item) {
        if (item.typename !== 'GroupItem') return item.geometricBounds;
        if (item.clipped) return clipBox(item) || item.geometricBounds;
        if (!hasClippedDescendant(item)) return item.geometricBounds;
        var box = null;
        for (var i = 0; i < item.pageItems.length; i++) {
            var p = item.pageItems[i];
            if (p.hidden) continue;
            box = union(box, uiBox(p));
        }
        return box || item.geometricBounds;
    }

    function scaleOrigin(item) {
        if (item.typename === 'TextFrame' && item.kind === TextType.POINTTEXT) return item.anchor;
        var b = uiBox(item);
        return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
    }

    // Pattern fills/strokes: the Scale step follows the user's "Transform Pattern Tiles"
    // preference (off by default — no scripting key found for it), so patterns would
    // stay unscaled. Scale ONLY the patterns with the DOM, about the same origin: with
    // changePositions = false no object moves, so nothing (a mask) can be left behind.
    // Result matches resize(..., changeFillPatterns = true) exactly, offsets included.
    function scalePatterns(item, o, sx, sy) {
        var m = app.getTranslationMatrix(-o[0], -o[1]);
        m = app.concatenateScaleMatrix(m, sx, sy);
        m = app.concatenateTranslationMatrix(m, o[0], o[1]);
        item.transform(m, false, true, false, true, 1, Transformation.DOCUMENTORIGIN);
    }

    // Same for the Move step: shift ONLY the patterns, objects stay put.
    function movePatterns(item, dx, dy) {
        item.translate(dx, dy, false, true, false, true);
    }

    // Where geometricBounds `b` lands when scaled sx% / sy% about `o`.
    function scaled(b, o, sx, sy) {
        var s = sx / 100, t = sy / 100;
        return [o[0] + s * (b[0] - o[0]), o[1] + t * (b[1] - o[1]), o[0] + s * (b[2] - o[0]), o[1] + t * (b[3] - o[1])];
    }

    function inside(b, box) {
        return b[0] >= box[0] && b[1] <= box[1] && b[2] <= box[2] && b[3] >= box[3];
    }

    function fmt(b) {
        return 'rộng=' + (b[2] - b[0]).toFixed(2) + ' cao=' + (b[1] - b[3]).toFixed(2)
            + ' trái=' + b[0].toFixed(2) + ' trên=' + b[1].toFixed(2);
    }

    // ------------------------------------------------------------------ play

    function clearAllSelections() {
        for (var i = 0; i < app.documents.length; i++) {
            try { app.documents[i].selection = null; } catch (e) {}
        }
    }

    function checkNumbers(a, b, what) {
        if (typeof a !== 'number' || typeof b !== 'number' || !isFinite(a) || !isFinite(b)) {
            fail(what + ' không hợp lệ: ' + a + ', ' + b + ' (phải là số).');
        }
    }

    // Checks shared by every primitive, all made BEFORE anything changes: document kind,
    // the item can be selected, and both where it is and where it will be are inside
    // the canvas (beyond it bounds are clamped, so the result couldn't be verified).
    function checkPlayable(doc, item, want, verb) {
        if (doc.scaleFactor !== 1) fail('chưa hỗ trợ tài liệu Large Canvas (scaleFactor=' + doc.scaleFactor + ').');
        checkSelectable(item);
        var box = canvasBox(doc), before = item.geometricBounds;
        if (!inside(before, box)) fail(describe(item) + ' nằm ngoài vùng canvas, không đo được kích thước.\n' + fmt(before));
        if (!inside(want, box))   fail('sau khi ' + verb + ', ' + describe(item) + ' sẽ vượt ra ngoài canvas.\n' + fmt(want));
    }

    // Load `actions` as the one set, select `item` alone, play `names` in order, then
    // find the item again and check its geometricBounds against `want`. Returns the
    // live reference. The item's name is restored whatever happens.
    function play(doc, item, actions, names, want) {
        var original = item.name;
        var tag = '__MK_TR_' + new Date().getTime() + '_' + Math.floor(Math.random() * 1e6);
        var live = null;
        try {
            item.name = tag;
            loadSet(actions);

            clearAllSelections();
            app.activeDocument = doc;
            app.redraw();
            item.selected = true;
            app.redraw();
            if (!doc.selection || doc.selection.length !== 1) {
                fail('không chọn được ' + describe(item) + ' để chạy action.');
            }
            for (var n = 0; n < names.length; n++) {
                app.doScript(names[n], SET_NAME);
                app.redraw();
            }
            stats.plays++;
            doc.selection = null;
            app.redraw();                       // refresh doc.pageItems before the lookup

            try { live = doc.pageItems.getByName(tag); }
            catch (e) { fail('mất dấu ' + (original || 'đối tượng') + ' sau khi chạy action.'); }

            var after = live.geometricBounds;
            for (var i = 0; i < 4; i++) {
                if (!(Math.abs(after[i] - want[i]) <= TOLERANCE)) {
                    fail('action không cho kết quả đúng với ' + (original ? '"' + original + '"' : 'đối tượng') + '.\n'
                        + 'Mong đợi: ' + fmt(want) + '\nThực tế: ' + fmt(after) + '\n'
                        + 'Thử khởi động lại Illustrator và xoá set "' + SET_NAME + '" trong bảng Actions.');
                }
            }
            return live;
        } finally {
            try { (live || item).name = original; } catch (e3) {}
        }
    }

    function resize(doc, item, sx, sy) {
        checkNumbers(sx, sy, 'tỉ lệ');
        if (sx <= 0 || sy <= 0) fail('tỉ lệ không hợp lệ: ' + sx + ' x ' + sy + ' (phải là số dương).');
        if (sx === 100 && sy === 100) { checkSelectable(item); return item; }

        var origin = scaleOrigin(item);
        var want   = scaled(item.geometricBounds, origin, sx, sy);
        checkPlayable(doc, item, want, 'đổi kích thước');

        // NOOP first: a Scale played after a selection change otherwise scales about
        // the PREVIOUS selection's centre.
        var live = play(doc, item, [scaleAction(1, 'NOOP', 100, 100), scaleAction(2, 'RESIZE', sx, sy)],
                        ['NOOP', 'RESIZE'], want);
        scalePatterns(live, origin, sx, sy);
        return live;
    }

    function move(doc, item, dx, dy) {
        checkNumbers(dx, dy, 'khoảng di chuyển');
        if (dx === 0 && dy === 0) { checkSelectable(item); return item; }

        var b = item.geometricBounds;
        var want = [b[0] + dx, b[1] + dy, b[2] + dx, b[3] + dy];
        checkPlayable(doc, item, want, 'di chuyển');

        var live = play(doc, item, [moveAction(1, 'MOVE', dx, dy)], ['MOVE'], want);
        movePatterns(live, dx, dy);
        return live;
    }

    function cleanup() {
        try { app.unloadAction(SET_NAME, ''); } catch (e) {}
        canvasCache = {};
    }

    return { resize: resize, move: move, cleanup: cleanup, stats: stats, canvasBox: canvasBox };
})();
