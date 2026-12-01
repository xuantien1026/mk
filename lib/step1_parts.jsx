// Reading the Step-1 (nhay_size.jsx) result document: which sizes and parts it produced,
// and how big they are. Needs SIZES (config.jsx), requireItem (utils.jsx); missingSo
// also needs SO (names.jsx).
//
// Step 1 names each part instance {size}_{side} — a group holding {size}_{side}_OUTLINE
// (the cut line) and {size}_{side}_FINAL (the clipped design).

var SLEEVE_SIDES = ['LEFT_SLEEVE', 'RIGHT_SLEEVE'];

// True if a page item with this name exists anywhere in the document.
function itemExists(doc, name) {
    try { doc.pageItems.getByName(name); return true; } catch (e) { return false; }
}

// The pant part "sides" Step 1 produced for a size — the 4-shape split (two pieces per
// leg) or the original 2-shape pant. Empty when the size has no pant parts.
function pantSides(doc, sz) {
    if (itemExists(doc, sz + '_LEFT_PANT_1_FINAL'))
        return ['LEFT_PANT_1', 'LEFT_PANT_2', 'RIGHT_PANT_1', 'RIGHT_PANT_2'];
    if (itemExists(doc, sz + '_LEFT_PANT_FINAL'))
        return ['LEFT_PANT', 'RIGHT_PANT'];
    return [];
}

// The sides making up one product ('SHIRT' or 'PANT') of a size. Empty when Step 1
// didn't produce that product (shirt-only / pant-only designs). A sleeveless shirt
// (e.g. basketball jersey) has no SLEEVE_SIDES.
function productSides(doc, kind, sz) {
    if (kind === 'PANT') return pantSides(doc, sz);
    if (!itemExists(doc, sz + '_BACK_FINAL')) return [];
    return itemExists(doc, sz + '_LEFT_SLEEVE_FINAL') ? ['FRONT', 'BACK'].concat(SLEEVE_SIDES) : ['FRONT', 'BACK'];
}

// The product ('SHIRT' or 'PANT') a side belongs to — pant sides are pantSides'.
function sideKind(side) {
    return /PANT/.test(side) ? 'PANT' : 'SHIRT';
}

// Sizes for which Step 1 produced shirt and/or pant parts, in SIZES order.
function detectPreparedSizes(doc) {
    var prepared = [];
    for (var i = 0; i < SIZES.length; i++) {
        if (productSides(doc, 'SHIRT', SIZES[i]).length || productSides(doc, 'PANT', SIZES[i]).length) {
            prepared.push(SIZES[i]);
        }
    }
    return prepared;
}

// The products whose numbers have nowhere to go: those Step 1 produced for a size with
// numbered orders (orders: { size: [orders] }), but with no SO text frame on any of their
// parts. One part is enough, as not every part has a number. Returns [{ kind ('SHIRT' /
// 'PANT'), sizes }], only the kinds missing it in some size.
function missingSo(doc, sizes, orders) {
    // Go from the document's few text frames up to their parts: much faster than
    // searching down through every part's artwork.
    var hasSo = {}; // size + '_' + kind → true
    for (var i = 0; i < doc.textFrames.length; i++) {
        var item = doc.textFrames[i];
        if (item.name !== SO) continue;
        for (var g = item.parent; g && g.typename === 'GroupItem'; g = g.parent) {
            var m = /^(.+?)_((?:FRONT|BACK|LEFT|RIGHT).*)_FINAL$/.exec(g.name);
            if (m) { hasSo[m[1] + '_' + sideKind(m[2])] = true; break; }
        }
    }

    var KINDS = ['SHIRT', 'PANT'], missing = [];
    for (var k = 0; k < KINDS.length; k++) {
        var without = [];
        for (var s = 0; s < sizes.length; s++) {
            var list = orders[sizes[s]] || [], numbered = false;
            for (var o = 0; o < list.length; o++) if (list[o].number !== '') numbered = true;
            if (numbered && !hasSo[sizes[s] + '_' + KINDS[k]] && productSides(doc, KINDS[k], sizes[s]).length > 0) {
                without.push(sizes[s]);
            }
        }
        if (without.length > 0) missing.push({ kind: KINDS[k], sizes: without });
    }
    return missing;
}

// The _OUTLINE is the sibling of the _FINAL clip group inside their instance group.
function outlineOf(finalGroup) {
    var ig = finalGroup.parent;
    return (ig.pageItems[0] === finalGroup) ? ig.pageItems[1] : ig.pageItems[0];
}

// Measure a part by its cut OUTLINE's visibleBounds (stroke included) — the same as
// Step 1 — so placement sits between the actual cut lines, not the design, and the
// stroke isn't clipped by the artboard edge.
function partBounds(finalGroup) {
    var b = outlineOf(finalGroup).visibleBounds; // [left, top, right, bottom]
    return { left: b[0], top: b[1], width: b[2] - b[0], height: b[1] - b[3] };
}

function partBoundsByName(doc, name) {
    return partBounds(requireItem(doc.pageItems, name, doc.name));
}

// A product's parts' Step-1 bounds, one per side, for productLayout (sheet_layout.jsx).
function productBoxes(doc, sz, sides) {
    var boxes = [];
    for (var i = 0; i < sides.length; i++) boxes.push(partBoundsByName(doc, sz + '_' + sides[i] + '_FINAL'));
    return boxes;
}
