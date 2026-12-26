// Geometric bounds of elements (stroke widths not included), in the space their
// matrix maps into, like Illustrator's geometricBounds.
'use strict';

const { IDENTITY, compose, applyToPoint } = require('../geometry/matrix');
const { boundsOfPoints, unionBounds } = require('../geometry/bounds');
const { transformPath, pathBounds } = require('../geometry/path');

function placedBounds(el, m) {
    const corners = [[0, 0], [el.width, 0], [el.width, el.height], [0, el.height]];
    return boundsOfPoints(corners.map(p => applyToPoint(m, p)));
}

// Bounds of `el` after its own matrix and then `outer`; null for an empty group.
// A clip group is as big as its mask, as in Illustrator.
function elementBounds(el, outer = IDENTITY) {
    const m = compose(outer, el.matrix);
    switch (el.kind) {
        case 'shape': return pathBounds(transformPath(el.path, m));
        case 'clip': return pathBounds(transformPath(el.mask, m));
        case 'group': return unionBounds(el.children.map(c => elementBounds(c, m)));
        case 'placed': return placedBounds(el, m);
        default: throw new Error(`Unknown element kind "${el.kind}"`);
    }
}

module.exports = { elementBounds };
