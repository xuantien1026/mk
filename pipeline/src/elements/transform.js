// Moving, scaling and mirroring elements. Each returns a new element whose matrix
// has the change applied on top of what it already had.
'use strict';

const { IDENTITY, compose, about, translation, scaling } = require('../geometry/matrix');
const { center, width, height } = require('../geometry/bounds');
const { transformPath } = require('../geometry/path');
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

// Turn half a turn about the element's own centre: resize(-100, -100), which is
// what rotate(180) does to the bounds and the content.
function rotate180(el) {
    return scale(el, -1, -1);
}

// Move so the bounds' top-left corner lands on (left, top).
function moveTo(el, left, top) {
    const b = elementBounds(el);
    return translate(el, left - b.left, top - b.top);
}

// Stretch (non-uniformly) so the bounds become exactly `box`: nhay_size's resize of
// the design onto the size's outline.
function fitMatrix(el, box) {
    const b = elementBounds(el);
    const sx = width(box) / width(b), sy = height(box) / height(b);
    if (!(sx > 0 && sy > 0 && isFinite(sx) && isFinite(sy))) {
        throw new Error(`Cannot fit a ${width(b)} x ${height(b)} element into a ${width(box)} x ${height(box)} box`);
    }
    const [cx, cy] = center(box), [ox, oy] = center(b);
    return compose(translation(cx - ox, cy - oy), about(scaling(sx, sy), [ox, oy]));
}

function fitTo(el, box) {
    return transform(el, fitMatrix(el, box));
}

// A shape with its matrix applied to the path's points instead. It looks the same,
// except that its stroke width stays as written: a PDF (like Illustrator with
// "scale strokes" on) scales strokes by the matrix they are drawn through.
function bakeShape(shape) {
    if (shape.kind !== 'shape') throw new Error(`Only shapes can be baked, not "${shape.kind}"`);
    return { ...shape, path: transformPath(shape.path, shape.matrix), matrix: IDENTITY };
}

module.exports = { transform, translate, scale, mirrorHorizontal, rotate180, moveTo, fitMatrix, fitTo, bakeShape };
