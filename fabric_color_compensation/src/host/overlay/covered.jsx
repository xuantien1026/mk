// The white overlays the panel puts over artwork whose colours it cannot replace.

var OVERLAY_NAME = 'BU MAU - PHU TRANG';

// Whether two boxes [left, top, right, bottom] have (nearly) the same centre.
function sameCenter(a, b) {
    return Math.abs(a[0] + a[2] - b[0] - b[2]) < 4 && Math.abs(a[1] + a[3] - b[1] - b[3]) < 4;
}

function hasOverlay(siblings, item) {
    for (var i = 0; i < siblings.length; i++) {
        if (siblings[i].name === OVERLAY_NAME && sameCenter(item.geometricBounds, siblings[i].geometricBounds)) return true;
    }
    return false;
}

// Whether an overlay lies on the item, in the same group.
function isCovered(item) {
    try { return hasOverlay(item.parent.pageItems, item); } catch (e) { return false; }   // some items have no bounds
}
