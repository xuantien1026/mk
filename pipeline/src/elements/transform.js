// Moving, scaling and mirroring elements. Each returns a new element whose matrix
// has the change applied on top of what it already had.
'use strict';

const { compose, about, translation, scaling } = require('../geometry/matrix');
const { center, width, height } = require('../geometry/bounds');
const { elementBounds } = require('./bounds');

function transform(el, m) {
    return { ...el, matrix: compose(m, el.matrix) };
}

function translate(el, dx, dy) {
    return transform(el, translation(dx, dy));
}

// Scale by sx, sy about `origin`; by default about the element's own centre, like
// Illustrator's resize(..., Transformation.CENTER). Negative factors mirror.
function scale(el, sx, sy, origin = center(elementBounds(el))) {
    return transform(el, about(scaling(sx, sy), origin));
}

// Flip left-right about the element's own vertical centre line: resize(-100, 100).
function mirrorHorizontal(el) {
    return scale(el, -1, 1);
}

// Move so the bounds' top-left corner lands on (left, top).
function moveTo(el, left, top) {
    const b = elementBounds(el);
    return translate(el, left - b.left, top - b.top);
}

// Stretch (non-uniformly) so the bounds become exactly `box`: nhay_size's resize of
// the design onto the size's outline.
function fitTo(el, box) {
    const b = elementBounds(el);
    const sx = width(box) / width(b), sy = height(box) / height(b);
    if (!(sx > 0 && sy > 0 && isFinite(sx) && isFinite(sy))) {
        throw new Error(`Cannot fit a ${width(b)} x ${height(b)} element into a ${width(box)} x ${height(box)} box`);
    }
    const [cx, cy] = center(box), [ox, oy] = center(b);
    return translate(scale(el, sx, sy, [ox, oy]), cx - ox, cy - oy);
}

module.exports = { transform, translate, scale, mirrorHorizontal, moveTo, fitTo };
