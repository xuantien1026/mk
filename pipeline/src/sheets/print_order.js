// Print order (lib/output_parts.jsx): size by size, smallest first; within a size every
// order's shirt parts, then every order's pant parts; within an order, by side.
'use strict';

const { SIZES } = require('../domain/names');

// Every side Step 1 makes, in print order: a shirt's, then a pant's.
const PRINT_SIDES = Object.freeze(['FRONT', 'BACK', 'LEFT_SLEEVE', 'RIGHT_SLEEVE',
    'LEFT_PANT', 'RIGHT_PANT', 'LEFT_PANT_1', 'LEFT_PANT_2', 'RIGHT_PANT_1', 'RIGHT_PANT_2']);
const SLEEVE_SIDES = Object.freeze(['LEFT_SLEEVE', 'RIGHT_SLEEVE']);

function isPantSide(side) {
    return side.includes('PANT');
}

function isSleeveSide(side) {
    return SLEEVE_SIDES.includes(side);
}

// items: [{ size, n (the order's number within its size), side, ... }]; a new array.
function sortPrintOrder(items) {
    const rank = it => [SIZES.indexOf(it.size), isPantSide(it.side) ? 1 : 0, it.n, PRINT_SIDES.indexOf(it.side)];
    return [...items].sort((a, b) => {
        const ra = rank(a), rb = rank(b);
        const i = ra.findIndex((v, k) => v !== rb[k]);
        return i < 0 ? 0 : ra[i] - rb[i];
    });
}

module.exports = { PRINT_SIDES, SLEEVE_SIDES, isPantSide, isSleeveSide, sortPrintOrder };
