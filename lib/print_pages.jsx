// Building the print page from a print command (CSV), shared by nhap_ten_so.jsx and
// xep_don_so_luong.jsx. Needs names.jsx, config.jsx, utils.jsx, print_command.jsx,
// print_dialogs.jsx, sheet_layout.jsx, step1_parts.jsx, large_canvas.jsx.

var CUSTOMER_NAME_MAX_WIDTH = {
    'XS':  28.0 * 10 * PT_PER_MM,
    'S':   29.5 * 10 * PT_PER_MM,
    'M':   31.0 * 10 * PT_PER_MM,
    'L':   32.5 * 10 * PT_PER_MM,
    'XL':  34.0 * 10 * PT_PER_MM,
    '2XL': 35.5 * 10 * PT_PER_MM,
    '3XL': 37.0 * 10 * PT_PER_MM,
    '4XL': 38.5 * 10 * PT_PER_MM,
    '5XL': 40.0 * 10 * PT_PER_MM,
    '6XL': 41.5 * 10 * PT_PER_MM
};

// Fill every text frame named fieldName in container with value, or remove them
// when value is empty. maxW (optional) caps the rendered width.
function applyField(container, fieldName, value, maxW) {
    var fields = findAllItemsByName(container, fieldName);
    for (var i = 0; i < fields.length; i++) {
        var f = fields[i];
        if (f.typename !== 'TextFrame') continue;
        if (value !== null && value !== '') {
            f.contents = value;
            if (maxW) {
                var b = f.geometricBounds;
                var w = b[2] - b[0];
                if (w > maxW) f.resize((maxW / w) * 100, 100, true, true, true, true, false, Transformation.CENTER);
            }
        } else {
            f.remove();
        }
    }
}

// Gap between the digits of a vector SO, as a fraction of the number's tallest digit.
var SO_DIGIT_GAP = 0.1;

// A shirt's vector SO (SO_AO) may be at most the shirt's width less this; a wider one is
// squeezed horizontally to fit. The pant's (SO_QUAN) has no limit.
var SO_AO_MARGIN_CM = 20;

// The prepared digits of a pasted vector digit set (SO_AO / SO_QUAN, named name;
// validate.jsx checks the design has them all): { '0': { item, bounds }, … }, bounds
// the digit's visibleBounds.
function soDigits(soVector, name) {
    var digits = {};
    for (var d = 0; d <= 9; d++) {
        var item = requireItem(soVector.pageItems, String(d), name);
        digits[d] = { item: item, bounds: item.visibleBounds };
    }
    return digits;
}

// The SO text frames inside container, in findAllItemsByName order.
function soTextFrames(container) {
    var all = findAllItemsByName(container, SO), frames = [];
    for (var i = 0; i < all.length; i++) if (all[i].typename === 'TextFrame') frames.push(all[i]);
    return frames;
}

// The box each SO text frame in container marks out for a vector number, in
// soTextFrames order: its visible glyphs (the frame's own box reaches the font's
// ascender and descender lines), or the frame's box when it has no glyphs to outline.
function soBoxes(container) {
    var frames = soTextFrames(container), boxes = [];
    for (var i = 0; i < frames.length; i++) {
        var box = frames[i].geometricBounds;
        try {
            var outlined = frames[i].duplicate().createOutline();
            var vb = outlined.visibleBounds;
            outlined.remove();
            if (vb[2] - vb[0] > 0 && vb[1] - vb[3] > 0) box = vb;
        } catch (e) { /* empty text: keep the frame's box */ }
        boxes.push(box);
    }
    return boxes;
}

// The vector counterpart of applyField for SO: replace each SO text frame in container
// with value (digits only, see hasNonDigit) built from digits (soDigits), as tall as the frame's box (boxes, from
// soBoxes on the master container was duplicated from — the same place, as it hasn't
// moved yet) and centered on it; or remove the frames when value is empty. maxW
// (optional) caps the number's width: a wider number is squeezed horizontally to maxW,
// about its center, keeping its height. Returns whether any number was squeezed.
function applyVectorNumber(container, value, digits, boxes, maxW) {
    var frames = soTextFrames(container), squeezed = false;
    for (var i = 0; i < frames.length; i++) {
        var f = frames[i];
        if (value !== null && value !== '') {
            var num = buildVectorNumber(value, digits, f.layer, boxes[i]);
            if (maxW) {
                var nb = num.visibleBounds;
                var nw = nb[2] - nb[0];
                if (nw > maxW) {
                    num.resize((maxW / nw) * 100, 100, true, true, true, true, false, Transformation.CENTER);
                    squeezed = true;
                }
            }
            num.move(f, ElementPlacement.PLACEBEFORE);
        }
        f.remove();
    }
    return squeezed;
}

// A group named SO of value's digits (0–9 only) side by side, bottoms aligned, scaled uniformly so
// its tallest digit is as tall as box ([left, top, right, bottom]) and centered on it.
// Only the height comes from box (the placeholder's): the width follows the digit
// count, as text would. Built in layer, starting at the box so it stays on the canvas.
function buildVectorNumber(value, digits, layer, box) {
    var chars = String(value).split(''), h = 0, i, b;
    for (i = 0; i < chars.length; i++) {
        b = digits[chars[i]].bounds;
        if (b[1] - b[3] > h) h = b[1] - b[3];
    }

    var group = layer.groupItems.add();
    group.name = SO;
    var x = box[0];
    for (i = 0; i < chars.length; i++) {
        b = digits[chars[i]].bounds;
        var d = digits[chars[i]].item.duplicate(group, ElementPlacement.PLACEATEND);
        d.translate(x - b[0], box[3] - b[3]);
        x += (b[2] - b[0]) + SO_DIGIT_GAP * h;
    }

    var vb = group.visibleBounds;
    var s  = (box[1] - box[3]) / (vb[1] - vb[3]) * 100;
    scaleKeepingStrokeRatio(group, s);
    vb = group.visibleBounds;
    group.translate((box[0] + box[2]) / 2 - (vb[0] + vb[2]) / 2, (box[1] + box[3]) / 2 - (vb[1] + vb[3]) / 2);
    return group;
}

// Scale item uniformly by pct (%) about its center, its strokes by the same factor.
// resize()'s own changeLineWidths can't be used: in a Large Canvas document it leaves
// strokes at 1/100 of the right weight (scaleFactor², measured on a vector SO's outline
// — 0.13pt instead of 13.15pt). So resize without it and set each stroke by hand; the
// pasted digits' strokeWidth reads correctly (copy/paste keeps stroke weights).
function scaleKeepingStrokeRatio(item, pct) {
    var paths = strokedPaths(item), widths = [], i;
    for (i = 0; i < paths.length; i++) widths.push(paths[i].strokeWidth);
    item.resize(pct, pct, true, true, true, true, false, Transformation.CENTER);
    for (i = 0; i < paths.length; i++) paths[i].strokeWidth = widths[i] * pct / 100;
}

// Every stroked path under item, a compound path's sub-paths included (they carry its
// paint).
function strokedPaths(item, out) {
    out = out || [];
    var t = item.typename, i;
    if (t === 'GroupItem') {
        for (i = 0; i < item.pageItems.length; i++) strokedPaths(item.pageItems[i], out);
    } else if (t === 'CompoundPathItem') {
        for (i = 0; i < item.pathItems.length; i++) strokedPaths(item.pathItems[i], out);
    } else if (t === 'PathItem' && item.stroked && !item.clipping) {
        out.push(item);
    }
    return out;
}

// Everything a print run needs before building: the sizes Step 1 prepared in sourceDoc,
// the Large Canvas template (in scriptDir/lib), and the chosen CSV's rows — only the
// chosen FORM's when it has NỮ rows, and only the chosen Mẫu's when it mixes several. Alerts and returns null when something is
// missing; null too when the person cancels. Returns { sizes, template, rows }.
function readPrintRun(sourceDoc, scriptDir) {
    var sizes = detectPreparedSizes(sourceDoc);
    if (sizes.length === 0) {
        alert('Chua co thiet ke nao. Hay chay nhay_size.jsx truoc.');
        return null;
    }

    // Blank Large Canvas document: in Illustrator, File ▸ New with a width above 578cm
    // (e.g. 1000cm × 1000cm) — Illustrator switches to Large Canvas automatically — then
    // save it here. Scripts can't create a Large Canvas document themselves.
    var template = new File(scriptDir + '/lib/large_canvas.ai');
    if (!template.exists) {
        alert('Không tìm thấy file mẫu Large Canvas: ' + template.fsName + '\n'
            + 'Tạo file mới trong Illustrator (File ▸ New) rộng hơn 578cm, ví dụ 1000cm × 1000cm, '
            + 'rồi lưu vào đường dẫn trên.');
        return null;
    }

    var file = selectPrintCommandFile();
    if (!file) return null; // cancelled

    var rows = parsePrintCommand(file);
    if (rows.length === 0) { alert('Khong tim thay dong du lieu nao trong file.'); return null; }

    // If the CSV has FORM NỮ rows, ask NAM or NỮ and keep only those rows (NAM = the
    // rest). Done before Mẫu so the Mẫu choice only lists the chosen form's values.
    if (hasFemaleForm(rows)) {
        var female = selectForm();
        if (female == null) return null; // cancelled
        rows = filterByForm(rows, female);
        if (rows.length === 0) { alert('Khong co dong du lieu nao cho form da chon.'); return null; }
    }

    // If the CSV mixes several Mẫu, ask which one to print and keep only its rows.
    // A single distinct value (incl. no Mẫu column / all blank) needs no prompt.
    var distinct = distinctVariant(rows);
    if (distinct.length > 1) {
        var chosen = selectVariant(distinct);
        if (chosen == null) return null; // cancelled
        rows = filterByVariant(rows, chosen);
    }
    return { sizes: sizes, template: template, rows: rows };
}

// Build the print page: every order of orders ({ size: [orders] }, sizes in sizes'
// order) gets a copy of each of its product's Step-1 parts from sourceDoc, its texts
// filled in, packed in order onto 159cm × 500cm sheets. The page is a copy of template,
// left open. Returns { doc (the page), sheets (count), squeezed (the shirt numbers
// squeezed to fit), nonDigit (the numbers with a non-digit character) } — the last two
// for manual inspection: [{ name, number, sheet (its sheetName) }].
function buildPrintPage(sourceDoc, template, sizes, orders) {
    // Assign every product to a sheet + slot, using the master sizes (no duplication
    // needed — a duplicate is identical to its master).
    // Per size: all shirts first, then all pants — but only the products Step 1
    // actually produced for this design (shirt-only / pant-only / both).
    var KINDS  = [{ kind: 'SHIRT', label: 'Áo' }, { kind: 'PANT', label: 'Quần' }];
    var packer = createSheetPacker();
    var placements = []; // { sheet, offset, sz, sides, keys, layout, prefix, order }
    for (var s = 0; s < sizes.length; s++) {
        var sz   = sizes[s];
        var list = orders[sz];
        if (!list) continue;
        for (var t = 0; t < KINDS.length; t++) {
            var sides = productSides(sourceDoc, KINDS[t].kind, sz);
            if (sides.length === 0) continue;
            var boxes = productBoxes(sourceDoc, sz, sides);
            for (var b = 0; b < boxes.length; b++) checkFits(boxes[b], KINDS[t].label + ' size ' + sz + ' ' + sides[b]);
            var layout = productLayout(boxes); // wraps into rows when wider than a sheet
            var keys = [];
            for (var k = 0; k < sides.length; k++) keys.push(sz + '_' + sides[k]);
            for (var q = 0; q < list.length; q++) {
                var slot = packer.place(layout.height);
                placements.push({ sheet: slot.sheet, offset: slot.offset, sz: sz, sides: sides, keys: keys,
                                  layout: layout, prefix: sz + '_' + (q + 1), order: list[q] });
            }
        }
    }

    // Duplicate a product's parts and move each to its place in the product's block
    // (p.layout): the block horizontally centered in the sheet, top at the slot top.
    function buildProduct(page, p) {
        var r    = page.grid.rect(p.sheet);
        var left = r[0] + page.u((SHEET_W - p.layout.width) / 2);
        var top  = r[1] - page.u(p.offset);
        var squeezedBefore = page.squeezed.length, nonDigitBefore = page.nonDigit.length;
        for (var i = 0; i < p.sides.length; i++) {
            var ig  = page.dupPart(p.sz, p.sides[i], p.prefix + '_' + p.sides[i], p.order);
            var box = partBounds(ig.pageItems[1]); // the _FINAL, below its _OUTLINE
            var dx  = (left + page.u(p.layout.pos[i].x)) - box.left;
            var dy  = (top  - page.u(p.layout.pos[i].y)) - box.top;
            ig.position = [ig.position[0] + dx, ig.position[1] + dy];
        }
        var sheet = sheetName(p.sheet.index + 1, packer.sheets.length);
        for (var j = squeezedBefore; j < page.squeezed.length; j++) page.squeezed[j].sheet = sheet;
        for (var k = nonDigitBefore; k < page.nonDigit.length; k++) page.nonDigit[k].sheet = sheet;
    }

    var keys = [];
    for (var i = 0; i < placements.length; i++) {
        for (var j = 0; j < placements[i].keys.length; j++) {
            if (!contains(keys, placements[i].keys[j])) keys.push(placements[i].keys[j]);
        }
    }
    var squeezed = [], nonDigit = [];
    var doc = buildPage(sourceDoc, template, packer.sheets, keys, function (page) {
        for (var i = 0; i < placements.length; i++) buildProduct(page, placements[i]);
        squeezed = page.squeezed;
        nonDigit = page.nonDigit;
    });
    return { doc: doc, sheets: packer.sheets.length, squeezed: squeezed, nonDigit: nonDigit };
}

// Build the print page of a layout engine's layout ({ sheets, placements: [{ sheet, x,
// y, rot, data: { sz, n, side } }] }, x/y real pt from the sheet's top-left, rot 0/180,
// as layoutNest gives) straight from the Step-1 parts in sourceDoc: each placement gets
// a copy of part {sz}_{side}, named {sz}_{n}_{side} with its SO / TEN
// removed, turned rot° and moved so its cut outline's top-left lands at (x, y). The page
// is a copy of template, left open; returns it. Afterwards each layout placement has
// outline (its printed part's cut outline).
function buildLayoutPage(sourceDoc, template, layout) {
    var BLANK = { number: '', nameAbove: '' };
    var keys = [];
    for (var i = 0; i < layout.placements.length; i++) {
        var it = layout.placements[i].data;
        if (!contains(keys, it.sz + '_' + it.side)) keys.push(it.sz + '_' + it.side);
    }

    function buildPart(page, p) {
        var it = p.data;
        var ig = page.dupPart(it.sz, it.side, it.sz + '_' + it.n + '_' + it.side, BLANK);
        if (p.rot === 180) ig.rotate(180, true, true, true, true, Transformation.CENTER);
        var vb = ig.pageItems[0].visibleBounds; // the _OUTLINE
        var r  = page.grid.rect(p.sheet);
        ig.position = [ig.position[0] + (r[0] + page.u(p.x)) - vb[0],
                       ig.position[1] + (r[1] - page.u(p.y)) - vb[1]];
        p.outline = ig.pageItems[0];
    }

    return buildPage(sourceDoc, template, layout.sheets, keys, function (page) {
        for (var i = 0; i < layout.placements.length; i++) buildPart(page, layout.placements[i]);
    });
}

// Build the print page: a copy of template holding sheets (makeSheet's), with the
// Step-1 parts keys ({size}_{side}) pasted in from sourceDoc as masters, build(page)
// called to place the parts, then one artboard per sheet. page = { u (real pt →
// document units), grid (sheetGrid), dupPart(sz, side, instanceName, order), squeezed
// (filled in by dupPart: [{ name, number }] of each instance whose shirt number was
// squeezed to SO_AO's width limit), nonDigit (likewise, each instance printed with a
// number that has a non-digit character) }. Returns the page document.
function buildPage(sourceDoc, template, sheets, keys, build) {
    var prevUIL = app.userInteractionLevel;
    app.userInteractionLevel = UserInteractionLevel.DONTDISPLAYALERTS;
    try {
        return makePage();
    } finally {
        app.userInteractionLevel = prevUIL;
    }

    function makePage() {
        var opened = openLargeCanvasCopy(template, new File(Folder.temp + '/_mk_page_' + (new Date()).getTime() + '.ai'));
        var doc    = opened.doc, scale = opened.scale;
        function u(realPt) { return realPt / scale; } // real pt → this document's units
        var grid = sheetGrid(doc.artboards[0].artboardRect, scale, sheets.length);

        // The parts go in the template's own layer: once the masters layer is gone it
        // is the page's only layer, which the layout engines read.
        var outLayer = doc.layers[0];

        // Bring over every master part once, so the per-order duplicates below are
        // same-document (fast).
        var mastersLayer = doc.layers.add();
        mastersLayer.name = 'MASTERS';
        // When Step 1 carried a vector digit set over from the design — SO_AO for the
        // shirt, SO_QUAN for the pant (their number designs differ) — every SO of that
        // product is built from it instead of being filled in as text.
        var VECTOR_SO_BY_KIND = { SHIRT: SO_AO, PANT: SO_QUAN };
        var vectorNames = [];
        for (var kind in VECTOR_SO_BY_KIND) {
            if (itemExists(sourceDoc, VECTOR_SO_BY_KIND[kind])) vectorNames.push(VECTOR_SO_BY_KIND[kind]);
        }
        var masters = pasteParts(sourceDoc, doc, mastersLayer, keys, scale, vectorNames);
        var digitsByKind = {}; // 'SHIRT' / 'PANT' → its soDigits, absent when its SO stays text
        for (kind in VECTOR_SO_BY_KIND) {
            var vn = VECTOR_SO_BY_KIND[kind];
            if (contains(vectorNames, vn)) digitsByKind[kind] = soDigits(requireItem(doc.pageItems, vn, doc.name), vn);
        }
        var boxesByKey = {}; // master key → its soBoxes, measured once
        var squeezed = [];   // see page.squeezed
        var nonDigit = [];   // see page.nonDigit

        // The widest a shirt's vector SO may be: the shirt's width (its FRONT's cut
        // outline, or this part's own when no FRONT was pasted) less SO_AO_MARGIN_CM.
        function shirtSoMaxWidth(sz, side) {
            var m  = masters[sz + '_FRONT'] || masters[sz + '_' + side];
            var vb = m.outline.visibleBounds;
            return (vb[2] - vb[0]) - u(SO_AO_MARGIN_CM * 10 * PT_PER_MM);
        }


        // Duplicate one master part for an order and fill in its texts. Returns the
        // instance group: its _OUTLINE, then its _FINAL.
        function dupPart(sz, side, instanceName, order) {
            var m = masters[sz + '_' + side];
            var g = m.design.duplicate(outLayer, ElementPlacement.PLACEATEND);  g.name = instanceName + '_FINAL';
            var o = m.outline.duplicate(outLayer, ElementPlacement.PLACEATEND); o.name = instanceName + '_OUTLINE';
            var maxW = CUSTOMER_NAME_MAX_WIDTH[sz] ? u(CUSTOMER_NAME_MAX_WIDTH[sz]) : null;
            applyField(g, TEN, order.nameAbove, maxW);
            if (isFemaleForm(order)) {
                var sizeLabels = findAllItemsByName(g, SIZE);
                for (var sl = 0; sl < sizeLabels.length; sl++) {
                    if (sizeLabels[sl].typename === 'TextFrame') sizeLabels[sl].contents += ' NU';
                }
            }
            var digits = digitsByKind[sideKind(side)];
            var mixed  = hasNonDigit(order.number);
            if (mixed && soTextFrames(g).length > 0) nonDigit.push({ name: instanceName, number: order.number });
            // A vector digit set can't spell a non-digit: such a number stays text, for
            // staff to adjust by hand.
            if (digits && !mixed) {
                var key = sz + '_' + side;
                if (!boxesByKey[key]) boxesByKey[key] = soBoxes(m.design);
                var soMaxW = sideKind(side) === 'SHIRT' ? shirtSoMaxWidth(sz, side) : null;
                if (applyVectorNumber(g, order.number, digits, boxesByKey[key], soMaxW)) {
                    squeezed.push({ name: instanceName, number: order.number });
                }
            } else {
                applyField(g, SO, order.number, null);
            }

            // Keep each part-instance's _OUTLINE and _FINAL together as a single group,
            // the same way Step 1 does, so they read as one unit in the print output.
            // Outline stays on top (PLACEATBEGINNING), final below.
            var instanceGroup = outLayer.groupItems.add();
            instanceGroup.name = instanceName;
            o.move(instanceGroup, ElementPlacement.PLACEATBEGINNING);
            g.move(instanceGroup, ElementPlacement.PLACEATEND);

            return instanceGroup;
        }

        build({ u: u, grid: grid, dupPart: dupPart, squeezed: squeezed, nonDigit: nonDigit });

        // One fixed-size artboard per sheet.
        for (var i = 0; i < sheets.length; i++) {
            doc.artboards.add(grid.rect(sheets[i])).name = sheetName(i + 1, sheets.length);
        }

        // Drop the masters and the template's own artboard, leaving only the products.
        mastersLayer.remove();
        doc.artboards.remove(0);
        return doc;
    }
}
