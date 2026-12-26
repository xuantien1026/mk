// The parts a named order prints: one garment per print-command row, each of its
// parts rebuilt from the design and rập files (decision 1) with the row's name (TEN)
// and number (SO) drawn in (from the design's digit set when it has one for the
// garment: SO_AO for shirts, SO_QUAN for pants; a shirt's number squeezed to the
// shirt's width less SO_SHIRT_MARGIN), and " NU" on the SIZE label of a NỮ row. Each part notes what
// staff must check: its number squeezed, or not all digits. They come as
// products (one garment's shirt parts, or its pant parts) in nhap_ten_so.jsx's print
// order: size by size, and within a size every row's shirt, then every row's pants.
'use strict';

const { PART, FIELD } = require('../../domain/names');
const { compose, invert, applyToPoint } = require('../../geometry/matrix');
const { boundsOfPoints } = require('../../geometry/bounds');
const { transform } = require('../../elements/transform');
const { placeholderBox, vectorNumber } = require('../../fields/vector_number');
const { SO_SHIRT_MARGIN, sizeLabelText, hasNonDigit } = require('../../domain/fields');
const { toMm } = require('../../domain/units');
const { width } = require('../../geometry/bounds');
const { makeGroup } = require('../../elements/element');
const { visibleBounds } = require('../../elements/visible_bounds');
const { isFemaleForm } = require('../../orders/filters');
const { fieldOverlay, numberSqueezed } = require('../../fields/overlay');
const { isPantSide } = require('../../sheets/print_order');
const { SHIRT, sizeRows } = require('../nhay_size/rows');
const { specShape } = require('../nhay_size/nhay_size');
const { buildPart, designFit, outlineOrCutLine } = require('../nhay_size/part');
const { rowParts } = require('../xep_don_so_luong/pieces');

// What a row puts in each field.
function orderValues(order) {
    return { [FIELD.TEN]: order.nameAbove, [FIELD.SO]: order.number };
}

// The widest a shirt's number of `size` may print: the width of the front's cut
// outline, less SO_SHIRT_MARGIN. A shirt too narrow to leave any width is an error.
function shirtNumberLimit(context, size) {
    const front = specShape(context, size, SHIRT[0]);
    const limit = width(visibleBounds(makeGroup(outlineOrCutLine(front)))) - SO_SHIRT_MARGIN;
    if (!(limit > 0)) {
        throw new Error(`Áo size ${size} rộng chưa tới ${Math.round(toMm(SO_SHIRT_MARGIN) / 10)}cm (${front.name}): không có chỗ cho số áo.`);
    }
    return limit;
}

// A part's number limit: the shirt's for a shirt part with a number, none otherwise.
function numberLimit(context, size, spec, partFields) {
    return isPantSide(spec.label) || !Object.hasOwn(partFields, FIELD.SO) ? 0 : shirtNumberLimit(context, size);
}

// What staff must check on a part: { squeezed (its number), nonDigit (its number has a
// character other than 0-9) }. vector: the number built from a digit set, if it was.
function partNotes(partFields, values, fontOf, limits, vector = null) {
    return {
        squeezed: vector ? vector.squeezed : numberSqueezed(partFields, values, fontOf, limits),
        nonDigit: Object.hasOwn(partFields, FIELD.SO) && hasNonDigit(values[FIELD.SO])
    };
}

// The digit set a part's number is built from: SO_QUAN for a pant part, SO_AO for a
// shirt part; none when the design has no such set, or the number is blank or not
// all digits (it is typed then, for staff to check).
function digitSetFor(digitSets, side, number) {
    if (!number || hasNonDigit(number)) return null;
    return digitSets.get(isPantSide(side) ? 'SO_QUAN' : 'SO_AO') ?? null;
}

// The part's number built from `digits`, as an overlay element in the design page's
// coordinates: made where it prints (toPrint: the page -> print matrix), as tall as
// the placeholder's box there, so the part's stretch does not distort it.
// Returns { element, squeezed }.
function vectorField(field, number, digits, font, toPrint, maxWidth) {
    const b = placeholderBox(field, font);
    const corners = [[b.left, b.bottom], [b.right, b.bottom], [b.right, b.top], [b.left, b.top]];
    const built = vectorNumber(number, digits, boundsOfPoints(corners.map(p => applyToPoint(toPrint, p))), maxWidth);
    return { element: transform(built.element, invert(toPrint)), squeezed: built.squeezed };
}

// The function rows.js calls to make a part of the row's garment, carrying its notes.
// context: nhay_size's partBuilder context plus fields (part name -> { TEN, SO }) and
// fontOf.
function orderPartBuilder(context, order) {
    const { size } = order, values = orderValues(order);
    return spec => {
        const design = context.design.get(spec.part), fields = context.fields.get(spec.part);
        const shape = specShape(context, size, spec);
        const limits = { size, fit: designFit(design, shape, size), soLimit: numberLimit(context, size, spec, fields) };
        const digits = Object.hasOwn(fields, FIELD.SO) ? digitSetFor(context.digitSets, spec.label, order.number) : null;
        const so = fields[FIELD.SO];
        const vector = digits && vectorField(so, order.number, digits, context.fontOf(so.font), compose(limits.fit, design.matrix), limits.soLimit);
        const part = buildPart({
            design, shape, size, font: context.font, name: `${size}_${spec.label}`,
            overlay: fieldOverlay(fields, values, context.fontOf, limits, vector ? { [FIELD.SO]: [vector.element] } : {}),
            label: sizeLabelText(size, isFemaleForm(order), context.orderCode)
        });
        return { ...part, notes: partNotes(fields, values, context.fontOf, limits, vector) };
    };
}

// A row's parts: [{ side, element }] in print order.
function orderParts(context, garment, order) {
    return rowParts(sizeRows(garment, orderPartBuilder(context, order)), order.size);
}

// Whether the shirt's front carries the number, which keeps each garment's front and
// back together when nesting (nest_job's soPairs).
function frontNumbered(fields) {
    return Object.hasOwn(fields.get(PART.THAN_TRUOC) ?? {}, FIELD.SO);
}

// groups: size -> rows (groupBySize). partsOf(row) -> orderParts. Returns the
// products [{ parts: [{ key, element, label, item: { size, n, side, element, order,
// numbered } }] }], n counting each size's rows from 1. A garment without pants (or
// without a shirt) has no product for them.
function namedProducts(groups, partsOf, numbered) {
    const products = [];
    for (const [size, rows] of groups) {
        const built = rows.map(partsOf);
        for (const pant of [false, true]) {
            built.forEach((parts, i) => {
                const n = i + 1, order = rows[i];
                const mine = parts.filter(p => isPantSide(p.side) === pant).map(({ side, element }) => ({
                    key: `${size}_${side}`, element, label: `${size}_${n}_${side}`,
                    item: { size, n, side, element, order, numbered }
                }));
                if (mine.length) products.push({ parts: mine });
            });
        }
    }
    return products;
}

module.exports = { orderValues, shirtNumberLimit, numberLimit, partNotes, digitSetFor, vectorField, orderPartBuilder, orderParts, frontNumbered, namedProducts };
