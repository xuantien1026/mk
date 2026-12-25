// The element tree the pipeline works on. Every element is a plain, immutable object
// with a `kind`, an optional `name` and a `matrix` (geometry/matrix) that places it
// in its parent's space. Primitives return new elements; nothing is mutated.
//
//   shape   { path, paint }                a filled and/or stroked vector path
//   group   { children }                   elements drawn in order, bottom first
//   clip    { mask, children }             children clipped to the `mask` path
//   placed  { source, width, height }      an external drawing (e.g. a PDF page)
//                                          occupying the box (0, 0)-(width, height)
'use strict';

const { IDENTITY } = require('../geometry/matrix');

// fill / stroke: CMYK arrays [c, m, y, k] in 0..1, or null for none.
function makePaint({ fill = null, stroke = null, strokeWidth = 0, evenOdd = false } = {}) {
    return { fill, stroke, strokeWidth, evenOdd };
}

function makeShape(path, paint, name) {
    return { kind: 'shape', name, matrix: IDENTITY, path, paint };
}

function makeGroup(children, name) {
    return { kind: 'group', name, matrix: IDENTITY, children };
}

function makeClip(mask, children, name) {
    return { kind: 'clip', name, matrix: IDENTITY, mask, children };
}

function makePlaced(source, width, height, name) {
    return { kind: 'placed', name, matrix: IDENTITY, source, width, height };
}

function withName(element, name) {
    return { ...element, name };
}

module.exports = { makePaint, makeShape, makeGroup, makeClip, makePlaced, withName };
