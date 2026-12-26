// The three ways a named order's parts go onto sheets (--layout), which were three
// Illustrator scripts run one after the other on the same page:
//   thu-tu  nhap_ten_so.jsx: whole garments stacked down the sheets in print order;
//   nhanh   xep_nhanh.jsx:   shirts and pants on shelves, sleeves into the gaps;
//   toi-uu  xep_toi_uu.jsx:  nested by their real outlines, some turned 180°.
'use strict';

const { width, height } = require('../../geometry/bounds');
const { visibleBounds } = require('../../elements/visible_bounds');
const { layoutProducts } = require('../../sheets/products');
const { layoutSequential } = require('../../sheets/sequential');
const { isSleeveSide } = require('../../sheets/print_order');
const { layoutNest } = require('../../sheets/nest');
const { checkPartsFit } = require('../xep_don_so_luong/xep_don_so_luong');

const LAYOUT = Object.freeze({ IN_ORDER: 'thu-tu', QUICK: 'nhanh', NESTED: 'toi-uu' });
const DEFAULT_LAYOUT = LAYOUT.NESTED;

// A part as the box layouts take it: its visible box, size and label, and its item.
function boxedPart({ element, label, item }) {
    const box = visibleBounds(element);
    return { box, w: width(box), h: height(box), label, item };
}

function layoutInOrder(products) {
    return layoutProducts(products.map(p => ({ parts: p.parts.map(boxedPart) })));
}

function layoutQuick(products) {
    const parts = products.flatMap(p => p.parts).map(boxedPart);
    return layoutSequential(parts.filter(p => !isSleeveSide(p.item.side)), parts.filter(p => isSleeveSide(p.item.side)));
}

async function layoutNested(products, options, nest) {
    const parts = products.flatMap(p => p.parts);
    checkPartsFit(parts);
    return layoutNest(parts, options, nest);
}

// products: namedProducts'. options: { layout, ...layoutNest's }. nest: the nester, for
// tests. Returns the layout { sheets, placements: [{ sheet, x, y, rot, item }] }.
async function layoutNamed(products, { layout = DEFAULT_LAYOUT, ...options } = {}, nest = undefined) {
    if (layout === LAYOUT.IN_ORDER) return layoutInOrder(products);
    if (layout === LAYOUT.QUICK) return layoutQuick(products);
    if (layout === LAYOUT.NESTED) return layoutNested(products, options, nest);
    throw new Error(`Cách xếp "${layout}" không hợp lệ (chọn ${Object.values(LAYOUT).join(', ')}).`);
}

module.exports = { LAYOUT, DEFAULT_LAYOUT, boxedPart, layoutInOrder, layoutQuick, layoutNested, layoutNamed };
