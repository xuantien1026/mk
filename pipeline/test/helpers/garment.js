'use strict';
// In-memory inputs for the nhay_size workflow: rập shapes and design parts.
const { rectPath } = require('../../src/geometry/path');
const { makePlaced, makePaint, makeShape } = require('../../src/elements/element');
const { expandBounds } = require('../../src/geometry/bounds');
const { shapeName } = require('../../src/domain/rap_names');

// A w x h rectangle at the origin, as the rập reader returns it.
function rapShape(name, w = 200, h = 300, outline = []) {
    return { name, path: rectPath({ left: 0, bottom: 0, right: w, top: h }), outline };
}

// An outline band 2 pt around a w x h rectangle.
function band(w, h) {
    return makeShape(rectPath(expandBounds({ left: 0, bottom: 0, right: w, top: h }, 2)), makePaint({ fill: [0, 0, 0, 1] }));
}

// Map name -> shape for every size x [position, style] pair; each size a bit bigger.
function rapShapes(sizes, positions) {
    const shapes = new Map();
    sizes.forEach((size, i) => {
        for (const [position, style] of positions) {
            const name = shapeName(size, position, style);
            shapes.set(name, rapShape(name, 200 + 10 * i, 300 + 10 * i));
        }
    });
    return shapes;
}

// Map part -> placed element, as readers/design returns it (no real source).
function designParts(names, w = 100, h = 150) {
    return new Map(names.map((n, i) => [n, makePlaced({ doc: null, pageIndex: i }, w, h, n)]));
}

module.exports = { rapShape, band, rapShapes, designParts };
