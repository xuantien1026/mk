// The design's parts in either convention, as the one structure nhay_size uses: a
// part is an item whose last element is its bounding path (the fit box). Needs
// names.jsx.
//
// Old convention: each part is a named group, its last element the bounding path;
// TEN / SO are text frames named so inside it; a digit set (SO_AO / SO_QUAN) is a
// group of items named 0–9.
//
// New convention (the one the headless pipeline reads):
//   - each part on its own top-level layer named after it, on its own artboard,
//     which is its fit box;
//   - TEN and SO text frames on top-level layers named TEN and SO, each over the
//     artboard of the part it belongs to;
//   - a digit set on its own top-level layer, the items 0–9 directly in it.
// buildLayerParts rebuilds each part as an old-convention group (its art, its TEN /
// SO frames renamed so, then an invisible rectangle at its artboard), in a
// temporary layer of the design that cleanup() removes.

var PART_NAMES = [
    THAN_TRUOC, THAN_SAU, TAY_TRAI, TAY_PHAI,
    QUAN_TRAI, QUAN_PHAI,
    QUAN_TRAI1, QUAN_TRAI2, QUAN_PHAI1, QUAN_PHAI2
];
var FIELD_LAYER_NAMES = [TEN, SO];
var BUILD_LAYER_NAME = 'MK_NHAY_SIZE_TAM';   // the temporary layer buildLayerParts works in

// Bounds are Illustrator's [left, top, right, bottom], y up.

// The box covering every bounds in list, or null for none.
function unionBounds(list) {
    if (list.length === 0) return null;
    var u = list[0].slice();
    for (var i = 1; i < list.length; i++) {
        var b = list[i];
        u = [Math.min(u[0], b[0]), Math.max(u[1], b[1]), Math.max(u[2], b[2]), Math.min(u[3], b[3])];
    }
    return u;
}

// The area two boxes share (0 when apart).
function overlapArea(a, b) {
    var w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]);
    var h = Math.min(a[1], b[1]) - Math.max(a[3], b[3]);
    return w > 0 && h > 0 ? w * h : 0;
}

function boundsCenter(b) {
    return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
}

function containsPoint(rect, p) {
    return p[0] >= rect[0] && p[0] <= rect[2] && p[1] <= rect[1] && p[1] >= rect[3];
}

// The index of the artboard (rects: artboardRects') a box overlaps most, or -1 when
// it overlaps none. Art may bleed past its artboard onto the pasteboard or a
// neighbour; the most-overlapped artboard is its own.
function artboardOfBounds(b, rects) {
    var best = -1, bestArea = 0;
    for (var i = 0; i < rects.length; i++) {
        var a = overlapArea(b, rects[i]);
        if (a > bestArea) { best = i; bestArea = a; }
    }
    return best;
}

// The index of the artboard holding a point, or -1.
function artboardOfPoint(p, rects) {
    for (var i = 0; i < rects.length; i++) if (containsPoint(rects[i], p)) return i;
    return -1;
}

function artboardRects(doc) {
    var rects = [];
    for (var i = 0; i < doc.artboards.length; i++) rects.push(doc.artboards[i].artboardRect);
    return rects;
}

// The top-level layer named name, or null.
function topLayer(doc, name) {
    for (var i = 0; i < doc.layers.length; i++) if (doc.layers[i].name === name) return doc.layers[i];
    return null;
}

// Whether the design uses the new convention: a top-level layer named after a part.
function isLayerDesign(doc) {
    for (var i = 0; i < PART_NAMES.length; i++) if (topLayer(doc, PART_NAMES[i])) return true;
    return false;
}

// The box covering a layer's items, or null when it has none.
function layerBounds(layer) {
    var list = [];
    for (var i = 0; i < layer.pageItems.length; i++) list.push(layer.pageItems[i].geometricBounds);
    return unionBounds(list);
}

// Map part name -> the index of its artboard (-1 when its layer is empty or on none),
// for the part layers the design has.
function partArtboards(doc, rects) {
    var boards = {};
    for (var i = 0; i < PART_NAMES.length; i++) {
        var layer = topLayer(doc, PART_NAMES[i]);
        if (!layer) continue;
        var b = layerBounds(layer);
        boards[PART_NAMES[i]] = b ? artboardOfBounds(b, rects) : -1;
    }
    return boards;
}

// The part whose artboard is index, or null.
function partOnArtboard(boards, index) {
    for (var name in boards) if (boards.hasOwnProperty(name) && boards[name] === index) return name;
    return null;
}

// The items of the field layer fieldName, each with the part whose artboard holds
// its centre: [{ item, part }] (part null when on no part's artboard).
function fieldItems(doc, fieldName, boards, rects) {
    var layer = topLayer(doc, fieldName), out = [];
    if (!layer) return out;
    for (var i = 0; i < layer.pageItems.length; i++) {
        var item = layer.pageItems[i];
        out.push({ item: item, part: partOnArtboard(boards, artboardOfPoint(boundsCenter(item.geometricBounds), rects)) });
    }
    return out;
}

// Copies of a layer's items into group, in their stacking order.
function copyLayerItems(layer, group) {
    for (var i = 0; i < layer.pageItems.length; i++) layer.pageItems[i].duplicate(group, ElementPlacement.PLACEATEND);
}

// The part's group: its TEN / SO frames (renamed so) on top, as their layers sit
// over the parts; its art in its stacking order; then an invisible rectangle at its
// artboard, last, as the bounding path. (pageItems[0] is the topmost item.)
function buildPartGroup(doc, name, rect, fields, buildLayer) {
    var group = buildLayer.groupItems.add();
    group.name = name;
    copyLayerItems(topLayer(doc, name), group);
    for (var f = 0; f < fields.length; f++) {
        if (fields[f].part !== name) continue;
        var copy = fields[f].item.duplicate(group, ElementPlacement.PLACEATBEGINNING);
        copy.name = fields[f].field;
    }
    var box = group.pathItems.rectangle(rect[1], rect[0], rect[2] - rect[0], rect[1] - rect[3]);
    box.filled = false;
    box.stroked = false;
    box.move(group, ElementPlacement.PLACEATEND);
    return group;
}

// The digit set on layer name as a group named name holding copies of its items.
function buildDigitSetGroup(doc, name, buildLayer) {
    var group = buildLayer.groupItems.add();
    group.name = name;
    copyLayerItems(topLayer(doc, name), group);
    return group;
}

// A new-convention design as { parts: name -> group, soVectors: name -> group,
// cleanup() }. validateLayerDocument must have passed.
function buildLayerParts(doc) {
    doc.selection = null;   // a selection in the design blocks work on copies elsewhere
    var buildLayer = doc.layers.add();
    buildLayer.name = BUILD_LAYER_NAME;
    var cleanup = function () { buildLayer.locked = false; buildLayer.remove(); };
    try {
        var rects = artboardRects(doc), boards = partArtboards(doc, rects), fields = [];
        for (var k = 0; k < FIELD_LAYER_NAMES.length; k++) {
            var items = fieldItems(doc, FIELD_LAYER_NAMES[k], boards, rects);
            for (var j = 0; j < items.length; j++) { items[j].field = FIELD_LAYER_NAMES[k]; fields.push(items[j]); }
        }
        var parts = {}, soVectors = {};
        for (var name in boards) {
            if (boards.hasOwnProperty(name)) parts[name] = buildPartGroup(doc, name, rects[boards[name]], fields, buildLayer);
        }
        for (var v = 0; v < SO_VECTOR_NAMES.length; v++) {
            if (topLayer(doc, SO_VECTOR_NAMES[v])) soVectors[SO_VECTOR_NAMES[v]] = buildDigitSetGroup(doc, SO_VECTOR_NAMES[v], buildLayer);
        }
        return { parts: parts, soVectors: soVectors, cleanup: cleanup };
    } catch (e) {
        cleanup();
        throw e;
    }
}

// An old-convention design in the same shape: its named items, nothing to clean up.
function namedParts(doc) {
    var parts = {}, soVectors = {};
    function find(name) { try { return doc.pageItems.getByName(name); } catch (e) { return null; } }
    for (var i = 0; i < PART_NAMES.length; i++) { var p = find(PART_NAMES[i]); if (p) parts[PART_NAMES[i]] = p; }
    for (var v = 0; v < SO_VECTOR_NAMES.length; v++) { var s = find(SO_VECTOR_NAMES[v]); if (s) soVectors[SO_VECTOR_NAMES[v]] = s; }
    return { parts: parts, soVectors: soVectors, cleanup: function () {} };
}

// The design's parts, whichever convention it uses.
function designParts(doc) {
    return isLayerDesign(doc) ? buildLayerParts(doc) : namedParts(doc);
}
