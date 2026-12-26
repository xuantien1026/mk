// The parts a named order prints: one garment per print-command row, each of its
// parts rebuilt from the design and rập files (decision 1) with the row's name (TEN)
// and number (SO) drawn in (a shirt's number squeezed to the shirt's width less
// SO_SHIRT_MARGIN), and " NU" on the SIZE label of a NỮ row. Each part notes what
// staff must check: its number squeezed, or not all digits. They come as
// products (one garment's shirt parts, or its pant parts) in nhap_ten_so.jsx's print
// order: size by size, and within a size every row's shirt, then every row's pants.
'use strict';

const { PART, FIELD } = require('../../domain/names');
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
// character other than 0-9) }.
function partNotes(partFields, values, fontOf, limits) {
    return {
        squeezed: numberSqueezed(partFields, values, fontOf, limits),
        nonDigit: Object.hasOwn(partFields, FIELD.SO) && hasNonDigit(values[FIELD.SO])
    };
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
        const part = buildPart({
            design, shape, size, font: context.font, name: `${size}_${spec.label}`,
            overlay: fieldOverlay(fields, values, context.fontOf, limits),
            label: sizeLabelText(size, isFemaleForm(order), context.orderCode)
        });
        return { ...part, notes: partNotes(fields, values, context.fontOf, limits) };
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

module.exports = { orderValues, shirtNumberLimit, numberLimit, partNotes, orderPartBuilder, orderParts, frontNumbered, namedProducts };
