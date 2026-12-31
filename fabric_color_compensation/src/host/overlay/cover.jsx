// Putting a white shape in Overlay mode on artwork whose colours cannot be replaced, which
// lightens it as the replaced colours around it are.

// Joins the pieces into one shape, and returns it; or the group when that fails.
function mergePieces(doc, group) {
    doc.selection = null;
    group.selected = true;
    app.executeMenuCommand('Live Pathfinder Add');
    app.executeMenuCommand('expandStyle');
    var merged = doc.selection;
    return merged && merged.length === 1 ? merged[0] : group;
}

function mergeAndClean(doc, group, box) {
    try {
        var shape = mergePieces(doc, group);
        cleanShape(shape, box);
        return shape;
    } catch (e) {
        logStep('  khong gop duoc: ' + e.message);
        return group;
    }
}

// A white shape with the item's outline, made in `layer`.
function tracedShape(doc, item, layer) {
    var group = layer.groupItems.add();
    var light = traceTone(doc, item, layer, false, group), dark = traceTone(doc, item, layer, true, group);
    logStep('  bien dang: sang ' + light + ', toi ' + dark);
    if (!light && !dark) throw new Error('khong tach duoc bien dang');
    return mergeAndClean(doc, group, item.geometricBounds);
}

// Traces on a layer of its own, which is gone after, whether it works or not.
function coverByTracing(doc, item) {
    var layer = doc.layers.add();
    try {
        var shape = tracedShape(doc, item, layer);
        shape.move(item, ElementPlacement.PLACEBEFORE);
        return shape;
    } finally {
        layer.remove();
    }
}

function coverByCopy(item) {
    var copy = item.duplicate(item, ElementPlacement.PLACEBEFORE);
    paintWhite(copy);
    return copy;
}

function coverItem(doc, item, opacity) {
    var overlay = item.typename === 'PathItem' ? coverByCopy(item) : coverByTracing(doc, item);
    overlay.name = OVERLAY_NAME;
    overlay.blendingMode = BlendModes.OVERLAY;
    overlay.opacity = opacity;
}

// Covers each leftover. In a whole file, what the user locked (a mockup's background) is
// left alone. { covered, failed, skipped }
function coverLeftovers(doc, leftovers, opacity, wholeFile) {
    var counts = { covered: 0, failed: 0, skipped: 0 };
    for (var i = 0; i < leftovers.length; i++) {
        if (wholeFile && leftovers[i].locked) { counts.skipped++; continue; }
        logStep('phu trang ' + i + ' ' + leftovers[i].item.typename);
        try {
            coverItem(doc, leftovers[i].item, opacity);
            counts.covered++;
        } catch (e) {
            counts.failed++;
            logStep('  phu loi: ' + e.message);
        }
    }
    return counts;
}
