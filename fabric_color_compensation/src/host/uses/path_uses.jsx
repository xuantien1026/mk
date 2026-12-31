// The colours of paths and compound paths. leaf: { id, item }.

function addPathUse(found, leaf, target, property, area) {
    var paint = readPaint(found, leaf.item, property, target[property]);
    if (!paint) return;
    found.uses.push({
        kind: paint.gradient ? 'gradient' : 'path', id: leaf.id, item: leaf.item, area: area,
        target: target, property: property, cmyk: paint.cmyk, gradient: paint.gradient
    });
}

function addPathUses(found, leaf, target, area) {
    if (target.filled) addPathUse(found, leaf, target, 'fillColor', area);
    if (target.stroked) addPathUse(found, leaf, target, 'strokeColor', 0);
}

// Some paths have no area to give; it is only used to sort the colours.
function pathArea(path) {
    return Math.abs(optionalValue(path, 'area', 0));
}

function addPathItem(found, leaf) {
    addPathUses(found, leaf, leaf.item, pathArea(leaf.item));
}

function roughArea(bounds) {
    return Math.abs((bounds[2] - bounds[0]) * (bounds[1] - bounds[3])) / 2;
}

// A compound path has one colour for all its paths, so only the first is read and changed:
// a traced logo can have thousands.
function addCompoundPath(found, leaf) {
    var paths = leaf.item.pathItems;
    if (paths.length) addPathUses(found, leaf, paths[0], roughArea(leaf.item.geometricBounds));
}
