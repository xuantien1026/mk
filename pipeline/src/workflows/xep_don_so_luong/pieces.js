// The parts a quantity order prints. Each size's Step-1 parts are rebuilt from the
// design and rập files (decision 1: nothing is read back from nhay_size's PDF), then
// repeated once per piece, in xep_don_so_luong.jsx's print order: size by size, and
// within a size every piece's shirt parts, then every piece's pant parts.
'use strict';

const { findElements } = require('../../elements/walk');
const { transform } = require('../../elements/transform');
const { PRINT_SIDES, isPantSide } = require('../../sheets/print_order');
const { sizeRows } = require('../nhay_size/rows');
const { partBuilder } = require('../nhay_size/nhay_size');

function sideOf(part, size) {
    return part.name.slice(size.length + 1);
}

// The parts in a size's rows (sizeRows'), each moved to where the rows put it:
// [{ side, element }] in print order.
function rowParts(rows, size) {
    return rows
        .flatMap(r => findElements(r.element, el => el.info !== undefined))
        .map(({ element, outer }) => ({ side: sideOf(element, size), element: transform(element, outer) }))
        .sort((a, b) => PRINT_SIDES.indexOf(a.side) - PRINT_SIDES.indexOf(b.side));
}

// One size's parts, as nhay_size builds them.
function sizeParts(context, garment, size) {
    return rowParts(sizeRows(garment, partBuilder(context, size)), size);
}

// partsBySize: size -> sizeParts; counts: size -> pieces. The nester's parts:
// [{ key, element, label, item: { size, n, side, element } }].
function quantityParts(partsBySize, counts) {
    const out = [];
    for (const [size, count] of counts) {
        for (const pant of [false, true]) {
            const sides = partsBySize.get(size).filter(p => isPantSide(p.side) === pant);
            for (let n = 1; n <= count; n++) {
                for (const { side, element } of sides) {
                    out.push({ key: `${size}_${side}`, element, label: `${size}_${n}_${side}`, item: { size, n, side, element } });
                }
            }
        }
    }
    return out;
}

module.exports = { sideOf, rowParts, sizeParts, quantityParts };
