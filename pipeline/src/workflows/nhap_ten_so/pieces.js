// The parts a named order prints: one garment per print-command row, each of its
// parts rebuilt from the design and rập files (decision 1) with the row's name (TEN)
// and number (SO) drawn in, and " NU" on the SIZE label of a NỮ row. They come as
// products (one garment's shirt parts, or its pant parts) in nhap_ten_so.jsx's print
// order: size by size, and within a size every row's shirt, then every row's pants.
'use strict';

const { PART, FIELD } = require('../../domain/names');
const { sizeLabelText } = require('../../domain/fields');
const { isFemaleForm } = require('../../orders/filters');
const { fieldOverlay } = require('../../fields/overlay');
const { isPantSide } = require('../../sheets/print_order');
const { sizeRows } = require('../nhay_size/rows');
const { specShape } = require('../nhay_size/nhay_size');
const { buildPart, designFit } = require('../nhay_size/part');
const { rowParts } = require('../xep_don_so_luong/pieces');

// What a row puts in each field.
function orderValues(order) {
    return { [FIELD.TEN]: order.nameAbove, [FIELD.SO]: order.number };
}

// The function rows.js calls to make a part of the row's garment. context: nhay_size's
// partBuilder context plus fields (part name -> { TEN, SO }) and fontOf.
function orderPartBuilder(context, order) {
    const { size } = order;
    return spec => {
        const design = context.design.get(spec.part);
        const shape = specShape(context, size, spec);
        const overlay = fieldOverlay(context.fields.get(spec.part), orderValues(order), context.fontOf,
            { size, fit: designFit(design, shape, size) });
        return buildPart({
            design, shape, size, font: context.font, name: `${size}_${spec.label}`,
            overlay, label: sizeLabelText(size, isFemaleForm(order))
        });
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

module.exports = { orderValues, orderPartBuilder, orderParts, frontNumbered, namedProducts };
