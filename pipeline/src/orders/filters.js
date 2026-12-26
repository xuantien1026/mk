// Picking and grouping orders: by Mẫu (variant), by FORM (NAM / NỮ), by size.
'use strict';

const { foldAscii } = require('./fold');

// The distinct Mẫu values, first seen first ('' for blank).
function distinctVariants(orders) {
    return [...new Set(orders.map(o => o.variant))];
}

function filterByVariant(orders, variant) {
    return orders.filter(o => o.variant === variant);
}

// FORM is blank (NAM) or NỮ, in any case, with or without the accent.
function isFemaleForm(order) {
    return foldAscii(order.form ?? '') === 'nu';
}

function hasFemaleForm(orders) {
    return orders.some(isFemaleForm);
}

// Only the NỮ orders (female true), or only the rest (NAM).
function filterByForm(orders, female) {
    return orders.filter(o => isFemaleForm(o) === female);
}

// Map size -> its orders, in `sizes` order; sizes not in `sizes` are dropped.
function groupBySize(orders, sizes) {
    const groups = new Map();
    for (const size of sizes) {
        const list = orders.filter(o => o.size === size);
        if (list.length) groups.set(size, list);
    }
    return groups;
}

// A row's Số lượng: a whole number, 1 when blank.
function quantityOf(order) {
    if (order.quantity === '') return 1;
    if (!/^\d+$/.test(order.quantity)) {
        throw new Error(`Số lượng không hợp lệ: "${order.quantity}" (size ${order.size}).`);
    }
    return Number(order.quantity);
}

// Map size -> how many pieces (each row counts its Số lượng), in `sizes` order;
// sizes not in `sizes` are dropped.
function quantityBySize(orders, sizes) {
    const counts = new Map();
    for (const [size, list] of groupBySize(orders, sizes)) {
        counts.set(size, list.reduce((sum, o) => sum + quantityOf(o), 0));
    }
    return counts;
}

module.exports = {
    distinctVariants, filterByVariant, isFemaleForm, hasFemaleForm, filterByForm,
    groupBySize, quantityOf, quantityBySize
};
