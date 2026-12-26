// A warped field (Effect > Warp on the design's TEN or SO). Illustrator applies a warp
// live, after every transform, over the bounds of the text's outlines (strokes not
// included); so a warped field travels as a group carrying its warp, and is bent only
// once it is placed (stretched with the part).
'use strict';

const { compose } = require('../geometry/matrix');
const { transformPath, pathBounds } = require('../geometry/path');
const { unionBounds } = require('../geometry/bounds');
const { arcWarp } = require('../geometry/arc_warp');
const { warpPath } = require('../geometry/warp_path');
const { makeShape, makeGroup, makePaint } = require('../elements/element');
const { lengthScale } = require('../elements/visible_bounds');
const { transform } = require('../elements/transform');

// Longest piece a bent segment is cut into, in points (0.02 pt from the exact bend for
// the arcs measured).
const WARP_STEP = 5;

// The field's shapes as one group named `name` that will be bent by `warp`.
function warpedGroup(shapes, name, warp) {
    return { ...makeGroup(shapes, name), warp };
}

// The group's shapes with the group's matrix applied to their points; strokes scaled
// as the matrix would have drawn them.
function bakedShapes(group) {
    return group.children.map(c => {
        const m = compose(group.matrix, c.matrix);
        const paint = makePaint({ ...c.paint, strokeWidth: c.paint.strokeWidth * lengthScale(m) });
        return makeShape(transformPath(c.path, m), paint, c.name);
    });
}

// The group bent by its warp, as a plain group.
function bendGroup(group) {
    if (group.warp.style !== 'arc') throw new Error(`Hiệu ứng Warp "${group.warp.style}" chưa được hỗ trợ.`);
    const shapes = bakedShapes(group);
    const map = arcWarp(unionBounds(shapes.map(s => pathBounds(s.path))), group.warp.bend);
    return makeGroup(shapes.map(s => ({ ...s, path: warpPath(s.path, map, WARP_STEP) })), group.name);
}

// An overlay element placed by `m`; a warped field is bent where it lands.
function placeOverlay(el, m) {
    const placed = transform(el, m);
    return el.warp ? bendGroup(placed) : placed;
}

module.exports = { WARP_STEP, warpedGroup, bakedShapes, bendGroup, placeOverlay };
