// The SIZE label: the size name as outlined glyphs, white with a thin black outline,
// 5 mm tall on its actual ink (not the font's line box), placed inside the part.
'use strict';

const { mm } = require('../domain/units');
const { width, height } = require('../geometry/bounds');
const { makeShape, makePaint } = require('../elements/element');
const { elementBounds } = require('../elements/bounds');
const { scale, translate, bakeShape } = require('../elements/transform');
const { textPath } = require('../text/text_path');
const { PLACEMENT, labelPosition } = require('./placement');

const LABEL_PAINT = Object.freeze(makePaint({ fill: [0, 0, 0, 0], stroke: [0, 0, 0, 1], strokeWidth: mm(0.2) }));

// Move an element so its ink's bottom-left corner lands on (left, bottom).
function placeInk(el, left, bottom) {
    const b = elementBounds(el);
    return translate(el, left - b.left, bottom - b.bottom);
}

// `text` as a shape whose ink is exactly `glyphHeight` tall, bottom-left at (0, 0).
// Baked, so the outline keeps its real width instead of growing with the scale.
function inkLabel(font, text, glyphHeight, paint = LABEL_PAINT) {
    const unit = makeShape(textPath(font, text), paint, text);
    const b = elementBounds(unit);
    if (!b || height(b) === 0) throw new Error(`Không vẽ được nhãn size "${text}": font không có nét cho chữ này`);
    const s = glyphHeight / height(b);
    return bakeShape(placeInk(scale(unit, s, s, [0, 0]), 0, 0));
}

// The SIZE label for `sizeName`, placed inside `maskPath`.
function sizeLabel(font, sizeName, maskPath, options = PLACEMENT) {
    const label = inkLabel(font, sizeName, options.glyphHeight);
    const { left, bottom } = labelPosition(maskPath, width(elementBounds(label)), options);
    return bakeShape(placeInk(label, left, bottom));
}

module.exports = { LABEL_PAINT, placeInk, inkLabel, sizeLabel };
