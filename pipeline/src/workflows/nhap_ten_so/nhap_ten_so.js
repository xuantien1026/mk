// nhap_ten_so (named orders: one garment per print-command row, with its name and
// number), composed: rows by size -> each row's parts, rebuilt with its fields ->
// sheets, by the chosen layout -> one page per sheet. No files are read or written
// here (see run.js).
'use strict';

const { requireGarment } = require('../../domain/garment');
const { groupBySize } = require('../../orders/filters');
const { sheetPages } = require('../../sheets/pages');
const { variantsOf } = require('../nhay_size/variants');
const { unpreparedSizes, chosenStyles } = require('../xep_don_so_luong/xep_don_so_luong');
const { orderParts, frontNumbered, namedProducts } = require('./pieces');
const { layoutNamed } = require('./layouts');
const { missingNumbers, checkNumbers, runWarnings } = require('./checks');

// size -> its rows, for the sizes prepared in Step 1.
function rowsOf(orders, sizes) {
    const groups = groupBySize(orders, sizes);
    if (!groups.size) throw new Error(`Không có đơn hàng nào khớp size đã chuẩn bị (${sizes.join(', ')}).`);
    return groups;
}

// inputs: { design, fields (part name -> { TEN, SO }), digitSets (name -> digits;
// optional), fontOf, shapes, font, rapName, manifest (nhay_size's), orders }. options: layoutNamed's, plus allowMissingSo. nest:
// the nester, for tests. Returns { counts (size -> garments), parts, layout, pages,
// skipped, warnings (text) }.
async function nhapTenSo({ design, fields, digitSets = new Map(), fontOf, shapes, font, rapName, manifest, orders }, { allowMissingSo = false, ...options } = {}, nest = undefined) {
    const groups = rowsOf(orders, manifest.sizes);
    const garment = requireGarment([...design.keys()]);
    checkNumbers(missingNumbers(garment, fields, groups), allowMissingSo);
    const variants = variantsOf(shapes.keys(), chosenStyles(manifest.variants));
    const context = { design, fields, digitSets, fontOf, shapes, variants, font, rapName, orderCode: manifest.orderCode ?? '' };
    const products = namedProducts(groups, order => orderParts(context, garment, order), frontNumbered(fields));
    const layout = await layoutNamed(products, options, nest);
    const pages = sheetPages(layout, item => item.element, { trim: true });
    return {
        counts: new Map([...groups].map(([size, rows]) => [size, rows.length])),
        parts: products.flatMap(p => p.parts), layout, pages,
        skipped: unpreparedSizes(orders, manifest.sizes),
        warnings: runWarnings(layout)
    };
}

module.exports = { rowsOf, nhapTenSo };
