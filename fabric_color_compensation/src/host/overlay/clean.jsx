// Removing the specks and pinholes that noise in a picture leaves in its tracing.

var SPECK = 0.0004;   // of the artwork's box

// Removes the paths smaller than `least` from a list, but never the last one.
function removeSpecks(paths, least) {
    for (var i = paths.length - 1; i >= 0; i--) {
        if (paths.length > 1 && paths[i].typename === 'PathItem' && Math.abs(paths[i].area) < least) paths[i].remove();
    }
}

// Cleans a traced shape; box is the artwork's.
function cleanShape(shape, box) {
    var least = Math.abs(boxWidth(box) * boxHeight(box)) * SPECK;
    if (shape.typename !== 'GroupItem') return;
    for (var i = 0; i < shape.pageItems.length; i++) {
        if (shape.pageItems[i].typename === 'CompoundPathItem') removeSpecks(shape.pageItems[i].pathItems, least);
    }
    removeSpecks(shape.pageItems, least);
}
