// One graded part: the design stretched onto the size's shape and clipped by it, the
// SIZE label inside, and the shape's outline on top (nhay_size.jsx's _FINAL group).
'use strict';

const { width, height } = require('../../geometry/bounds');
const { pathBounds } = require('../../geometry/path');
const { makePaint, makeShape, makeGroup, makeClip } = require('../../elements/element');
const { compose } = require('../../geometry/matrix');
const { transform, fitMatrix } = require('../../elements/transform');
const { placeOverlay } = require('../../fields/warp_field');
const { sizeLabel } = require('../../label/size_label');

// Drawn when the rập shape has no outline of its own.
const CUT_LINE = Object.freeze(makePaint({ stroke: [0, 0, 0, 1], strokeWidth: 1 }));

function outlineOrCutLine(shape) {
    return shape.outline.length ? shape.outline : [makeShape(shape.path, CUT_LINE)];
}

// The box the design is stretched onto: the shape's bounds, which must have an area.
function fitBox(partName, shape, size) {
    const box = pathBounds(shape.path);
    if (!(width(box) > 0 && height(box) > 0)) {
        throw new Error(`Không thể nhảy size cho ${partName}, size ${size}: hình khuôn "${shape.name}" `
            + `trong file rập bị lỗi (rộng=${width(box)}, cao=${height(box)}).`);
    }
    return box;
}

// How the design is stretched onto the shape: the matrix of the part's fit.
function designFit(design, shape, size) {
    return fitMatrix(design, fitBox(design.name, shape, size));
}

// A group named `name`, carrying `info` { size, part, shape } for the manifest.
// overlay: elements in the design's coordinates (an order's fields), drawn over it and
// stretched with it (a warped field bent after: placeOverlay). label: the SIZE label's
// text (the size, or "M NU").
function buildPart({ design, shape, size, font, name, overlay = [], label = size }) {
    const fit = designFit(design, shape, size);
    const art = makeClip(shape.path, [
        transform(design, fit),
        ...overlay.map(el => placeOverlay(el, compose(fit, design.matrix))),
        sizeLabel(font, label, shape.path)
    ]);
    const group = makeGroup([art, ...outlineOrCutLine(shape)], name);
    return { ...group, info: { size, part: design.name, shape: shape.name } };
}

module.exports = { CUT_LINE, outlineOrCutLine, fitBox, designFit, buildPart };
