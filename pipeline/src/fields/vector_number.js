// A number built from a pre-drawn digit set (SO_AO for shirts, SO_QUAN for pants),
// as lib/print_pages.jsx's buildVectorNumber: the digits side by side, bottoms
// aligned, a tenth of the tallest digit apart, scaled as one (strokes with them) so
// the tallest is as tall as the placeholder's box, and centred on it. A number wider
// than a limit is squeezed horizontally about its centre, its strokes kept as they
// are (Illustrator's resize without changeLineWidths).
'use strict';

const { compose, scaling, about, translation, applyToPoint } = require('../geometry/matrix');
const { transformPath, pathBounds } = require('../geometry/path');
const { width, height, center, expandBounds, boundsOfPoints } = require('../geometry/bounds');
const { makeShape, makeGroup, makePaint } = require('../elements/element');
const { transform } = require('../elements/transform');
const { visibleBounds, lengthScale } = require('../elements/visible_bounds');
const { findElements } = require('../elements/walk');
const { textPath } = require('../text/text_path');
const { advance } = require('./draw_field');

const DIGIT_GAP = 0.1;   // of the tallest digit's height

// The text frame's box in text space (1 em = 1): its advance by the font's ascender
// and descender lines, for a placeholder with no ink.
function frameCorners(font, placeholder) {
    const w = advance(font, placeholder), top = font.ascender / font.unitsPerEm, bottom = font.descender / font.unitsPerEm;
    return [[0, bottom], [w, bottom], [w, top], [0, top]];
}

// The box a placeholder marks out for a number, in the field's coordinates: its glyphs'
// outline grown by half its widest stroke (Illustrator's visibleBounds of the
// outlined frame), or the frame's box when it has no glyphs.
function placeholderBox(field, font) {
    const ink = transformPath(textPath(font, field.placeholder), field.matrix);
    if (!ink.subpaths.length) return boundsOfPoints(frameCorners(font, field.placeholder).map(p => applyToPoint(field.matrix, p)));
    const stroke = Math.max(0, ...field.appearance.filter(p => p.stroke !== null).map(p => p.strokeWidth));
    return expandBounds(pathBounds(ink), stroke / 2);
}

// The value's digits side by side, bottoms aligned, DIGIT_GAP apart, unscaled.
// digits: Map '0'-'9' -> element.
function layDigits(value, digits) {
    const chosen = [...String(value)].map(ch => {
        const el = digits.get(ch);
        if (!el) throw new Error(`Bộ số vector không có số "${ch}".`);
        return { el, box: visibleBounds(el) };
    });
    const gap = DIGIT_GAP * Math.max(...chosen.map(d => height(d.box)));
    let x = 0;
    const placed = chosen.map(({ el, box }) => {
        const moved = transform(el, translation(x - box.left, -box.bottom));
        x += width(box) + gap;
        return moved;
    });
    return makeGroup(placed, 'SO');
}

// The element's shapes with `squeeze` applied to their points, strokes as drawn before
// it (Illustrator keeps line widths when told not to scale them).
function squeezedShapes(el, squeeze) {
    return findElements(el, e => e.kind === 'shape').map(({ element: s, outer }) => {
        const drawn = compose(outer, s.matrix);
        const paint = makePaint({ ...s.paint, strokeWidth: s.paint.strokeWidth * lengthScale(drawn) });
        return makeShape(transformPath(s.path, compose(squeeze, drawn)), paint, s.name);
    });
}

// The number for value in box, at most maxWidth wide (0: no limit). Returns
// { element, squeezed }.
function vectorNumber(value, digits, box, maxWidth = 0) {
    const laid = layDigits(value, digits);
    const s = height(box) / height(visibleBounds(laid));
    const scaled = transform(laid, scaling(s, s));
    const vb = visibleBounds(scaled), [cx, cy] = center(box), [vx, vy] = center(vb);
    const placed = transform(scaled, translation(cx - vx, cy - vy));
    if (!(maxWidth > 0) || width(vb) <= maxWidth) return { element: placed, squeezed: false };
    const squeeze = about(scaling(maxWidth / width(vb), 1), [cx, cy]);
    return { element: makeGroup(squeezedShapes(placed, squeeze), 'SO'), squeezed: true };
}

module.exports = { DIGIT_GAP, frameCorners, placeholderBox, layDigits, squeezedShapes, vectorNumber };
