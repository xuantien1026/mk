// Where the SIZE label goes inside a part, ported from nhay_size.jsx placeSizeLabel.
//
// The bottom of a piece isn't always its bounding box: a sleeve narrows, and a hem can
// curve upward so its middle sits well above the box bottom. Start at the box bottom
// and step up until the label (plus `gap` on every side) fits inside the actual shape,
// centred on the shape's span at that height.
'use strict';

const { mm } = require('../domain/units');
const { pathBounds, flattenPath } = require('../geometry/path');
const { center } = require('../geometry/bounds');
const { roomAround, bottomCenterX } = require('../geometry/scanline');

const PLACEMENT = Object.freeze({
    glyphHeight: mm(5),     // the label's ink height
    gap: mm(1),             // free space kept around the label
    step: mm(0.5),          // how far up each try moves
    bottomTolerance: mm(1), // what counts as "on the bottom edge" for the centre
    scanlines: 8,           // scanlines checked across the label's band
    curveSteps: 24          // pieces per segment when flattening the shape
});

// The label's centre line: the middle of the shape's bottom edge, else of its box.
function referenceX(pieces, box, options) {
    const x = bottomCenterX(pieces, box.bottom, options.bottomTolerance);
    return x === null ? center(box)[0] : x;
}

// How far inside the bottom edge the lowest scanline is kept. A scanline exactly on
// the bottom runs along the hem and cuts it at every vertex, so its crossings pair up
// into nonsense; whether the first try hits that depends on the last bit of a float.
const EDGE_NUDGE = 1e-6;

// The first height (and its free span) where the label fits, or null.
function firstFit(pieces, box, refX, labelWidth, o) {
    const midY = center(box)[1];
    for (let y = box.bottom + o.gap; y <= midY; y += o.step) {
        const bandBottom = Math.max(y - o.gap, box.bottom + EDGE_NUDGE);
        const room = roomAround(pieces, refX, bandBottom, y + o.glyphHeight + o.gap, o.scanlines);
        if (room && room.right - room.left >= labelWidth + 2 * o.gap) return { y, room };
    }
    return null;
}

// { left, bottom } for the label's ink inside `maskPath`. When it fits nowhere below
// the middle, it sits `gap` above the bottom on the centre line, as in nhay_size.jsx.
function labelPosition(maskPath, labelWidth, options = PLACEMENT) {
    const box = pathBounds(maskPath);
    const pieces = flattenPath(maskPath, options.curveSteps);
    const refX = referenceX(pieces, box, options);
    const fit = firstFit(pieces, box, refX, labelWidth, options);
    const centerX = fit ? (fit.room.left + fit.room.right) / 2 : refX;
    const bottom = fit ? fit.y : box.bottom + options.gap;
    return { left: centerX - labelWidth / 2, bottom };
}

module.exports = { PLACEMENT, EDGE_NUDGE, referenceX, firstFit, labelPosition };
