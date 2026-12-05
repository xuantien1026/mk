// Step 2 for a quantity order (đơn số lượng), for xep_don_so_luong.jsx and
// remote/run_job.jsx. Needs print_command.jsx, sheet_layout.jsx, step1_parts.jsx,
// utils.jsx; the parts go to nestNewPage (nest_page.jsx).

// One item per part to print, in print order (size by size; within a size every
// piece's shirt parts, then every piece's pant parts): { key ({size}_{side}), sz, n
// (the piece's number within its size), side, label, outline (the Step-1 part's cut
// outline in sourceDoc), w, h (its visible box, real pt) } — what layoutNest needs.
function quantityParts(sourceDoc, sizes, counts, scale) {
    var KINDS = ['SHIRT', 'PANT'], items = [];
    for (var s = 0; s < sizes.length; s++) {
        var sz = sizes[s];
        if (!counts[sz]) continue;
        for (var t = 0; t < KINDS.length; t++) {
            var sides = productSides(sourceDoc, KINDS[t], sz);
            for (var q = 1; q <= counts[sz]; q++) {
                for (var i = 0; i < sides.length; i++) {
                    var key = sz + '_' + sides[i];
                    var outline = requireItem(sourceDoc.pageItems, key + '_OUTLINE', sourceDoc.name);
                    var vb = outline.visibleBounds;
                    items.push({ key: key, sz: sz, n: q, side: sides[i], label: sz + '_' + q + '_' + sides[i],
                                 outline: outline, w: (vb[2] - vb[0]) * scale, h: (vb[1] - vb[3]) * scale });
                }
            }
        }
    }
    return items;
}

// The parts of run (readPrintRun's) to nest: its pieces counted per size, ignoring any
// size that was not prepared in Step 1, each checked to fit a sheet. Throws a UserError
// when no row matches a prepared size.
function quantityPrintParts(sourceDoc, run) {
    var scale = sourceDoc.scaleFactor || 1;
    var items = quantityParts(sourceDoc, run.sizes, quantityBySize(run.rows, run.sizes), scale);
    if (!items.length) throw new UserError('Khong co don hang nao khop size da chuan bi.');
    for (var i = 0; i < items.length; i++) checkFits({ width: items[i].w, height: items[i].h }, items[i].label);
    return items;
}
