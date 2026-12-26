// An order's TEN or SO drawn where the design's placeholder was (decision 4): as
// outlines in the field's font, centred on the placeholder's horizontal centre, on
// its baseline, once per paint of the field's appearance, in order. In the part's own
// coordinates, so the part's fit stretches it with the design, as Illustrator did.
'use strict';

const { scaling, about, applyToPoint, compose } = require('../geometry/matrix');
const { transformPath } = require('../geometry/path');
const { makeShape } = require('../elements/element');
const { textPath } = require('../text/text_path');

function advance(font, text) {
    return font.getAdvanceWidth(text, 1);
}

// The value's outline in text space (1 em = 1), centred on the placeholder.
function centredRun(font, value, placeholder) {
    const shift = (advance(font, placeholder) - advance(font, value)) / 2;
    return transformPath(textPath(font, value), [1, 0, 0, 1, shift, 0]);
}

// How wide the value prints unsqueezed, in part units.
function fieldWidth(field, font, value) {
    return advance(font, value) * Math.hypot(field.matrix[0], field.matrix[1]);
}

// Whether the value is wider than maxWidth (0: no limit), so drawField squeezes it.
function isSqueezed(field, font, value, maxWidth) {
    return maxWidth > 0 && fieldWidth(field, font, value) > maxWidth;
}

// The field's text-space -> part matrix, squeezed horizontally about the
// placeholder's centre when the value would be wider than maxWidth (part units).
function fittedMatrix(field, font, value, maxWidth) {
    if (!isSqueezed(field, font, value, maxWidth)) return field.matrix;
    const width = fieldWidth(field, font, value);
    const centre = applyToPoint(field.matrix, [advance(font, field.placeholder) / 2, 0]);
    return compose(about(scaling(maxWidth / width, 1), centre), field.matrix);
}

// [shape per paint]; nothing for an empty value (the jsx removed the frame).
function drawField(field, value, font, maxWidth = 0) {
    if (value === '' || value === null || value === undefined) return [];
    const path = transformPath(centredRun(font, String(value), field.placeholder), fittedMatrix(field, font, String(value), maxWidth));
    return field.appearance.map(paint => makeShape(path, paint, field.layer));
}

module.exports = { advance, centredRun, fieldWidth, isSqueezed, fittedMatrix, drawField };
