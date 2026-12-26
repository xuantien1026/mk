// Getting and mirroring the outline (rập) shapes a size needs.
'use strict';

const { about, scaling } = require('../../geometry/matrix');
const { center } = require('../../geometry/bounds');
const { pathBounds, transformPath } = require('../../geometry/path');
const { transform, bakeShape } = require('../../elements/transform');
const { shapeName } = require('../../domain/rap_names');

function requireShape(shapes, size, position, style, rapName) {
    const name = shapeName(size, position, style);
    const shape = shapes.get(name);
    if (!shape) throw new Error(`Không tìm thấy "${name}" trong file rập ${rapName}`);
    return shape;
}

// The shape flipped left-right about its centre (resize(-100, 100)), outline too.
// Right-hand parts are built on this, so their SIZE label still reads normally.
function mirrorRapShape(shape) {
    const m = about(scaling(-1, 1), center(pathBounds(shape.path)));
    return {
        ...shape,
        path: transformPath(shape.path, m),
        outline: shape.outline.map(s => bakeShape(transform(s, m)))
    };
}

module.exports = { requireShape, mirrorRapShape };
