// Visible bounds: geometric bounds grown by half of each stroke, like Illustrator's
// visibleBounds, which Step 2 measures parts by (so the cut line's stroke stays
// inside the sheet and the gaps are kept between strokes, not between paths).
// Pointed (mitred) corners are not included.
'use strict';

const { IDENTITY, compose } = require('../geometry/matrix');
const { unionBounds, expandBounds } = require('../geometry/bounds');
const { elementBounds } = require('./bounds');

// How much a matrix scales lengths (the square root of its area scale).
function lengthScale(m) {
    return Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
}

// Half a shape's stroke width as drawn (scaled by outer and its own matrix); 0 when
// it has no stroke.
function halfStroke(el, outer = IDENTITY) {
    const stroked = el.paint.stroke !== null && el.paint.strokeWidth > 0;
    return stroked ? el.paint.strokeWidth / 2 * lengthScale(compose(outer, el.matrix)) : 0;
}

// outer: the matrix above the shape.
function shapeVisibleBounds(el, outer) {
    return expandBounds(elementBounds(el, outer), halfStroke(el, outer));
}

// Bounds of `el` after its matrix and then `outer`, strokes included; null for an
// empty group. A clip group is as big as its mask, as in Illustrator.
function visibleBounds(el, outer = IDENTITY) {
    const m = compose(outer, el.matrix);
    switch (el.kind) {
        case 'shape': return shapeVisibleBounds(el, outer);
        case 'group': return unionBounds(el.children.map(c => visibleBounds(c, m)));
        default: return elementBounds(el, outer);
    }
}

module.exports = { lengthScale, halfStroke, visibleBounds };
