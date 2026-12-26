// A part as the nester sees it (lib/export_shapes.jsx's exportShape):
// { w, h, pad, rings } in pt, in the part's own frame: origin at the top-left of its
// visible box, x right, y DOWN, the frame the layouts place parts by.
//   - rings: every subpath of the part's outline, traced; the nester keeps the outer
//     boundary only.
//   - pad: half the outline's stroke, which the nester draws back around the rings. A
//     rập outline that is a filled ring (an outlined stroke) has pad 0: its outer
//     subpath already is the ink's edge.
'use strict';

const { mm } = require('../domain/units');
const { compose } = require('../geometry/matrix');
const { transformPath } = require('../geometry/path');
const { tracePath } = require('../geometry/trace');
const { halfStroke, visibleBounds } = require('../elements/visible_bounds');

const TRACE_STEP = mm(2);   // the longest chord a curve is traced with

function round3(v) {
    return Math.round(v * 1000) / 1000;
}

// The outline of a part (nhay_size's part group): its own shapes, on top of the clipped
// art.
function outlineOf(part) {
    const outline = part.children.filter(c => c.kind === 'shape');
    if (!outline.length) throw new Error(`${part.name}: không có đường viền để xếp tối ưu.`);
    return outline;
}

// [x, y] (y up) -> the frame whose origin is box's top-left, y down.
function toFrame([x, y], box) {
    return [round3(x - box.left), round3(box.top - y)];
}

// One outline shape's rings, flat [x0, y0, x1, y1, ...] as in a nester job.
function shapeRings(shape, outer, box) {
    const path = transformPath(shape.path, compose(outer, shape.matrix));
    return tracePath(path, TRACE_STEP).map(ring => ring.flatMap(p => toFrame(p, box)));
}

function nestShape(part) {
    const box = visibleBounds(part), outline = outlineOf(part);
    return {
        w: round3(box.right - box.left),
        h: round3(box.top - box.bottom),
        pad: round3(Math.max(...outline.map(s => halfStroke(s, part.matrix)))),
        rings: outline.flatMap(s => shapeRings(s, part.matrix, box))
    };
}

module.exports = { TRACE_STEP, round3, outlineOf, toFrame, shapeRings, nestShape };
