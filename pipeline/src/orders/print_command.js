// The print command (lệnh in, a CSV exported from the order sheet) -> orders. The
// order table is the first row holding both a SIZE and a SỐ header; anything above it
// (customer, summary table) is skipped, and so is any row with no size.
'use strict';

const { parseCsv } = require('./csv');
const { foldAscii } = require('./fold');

// Folded header -> order field. SIZE and SỐ are required.
const HEADERS = Object.freeze({
    'size': 'size', 'so': 'number', 'ten tren so': 'nameAbove', 'mau': 'variant', 'so luong': 'quantity', 'form': 'form'
});

// Field -> column index for one row's cells (-1 when absent).
function headerColumns(cells) {
    const columns = Object.fromEntries(Object.values(HEADERS).map(f => [f, -1]));
    cells.forEach((cell, i) => {
        const key = foldAscii(cell);
        if (Object.hasOwn(HEADERS, key)) columns[HEADERS[key]] = i;
    });
    return columns;
}

// { row, columns } of the order table's header row.
function findHeader(rows) {
    for (let row = 0; row < rows.length; row++) {
        const columns = headerColumns(rows[row]);
        if (columns.size !== -1 && columns.number !== -1) return { row, columns };
    }
    throw new Error('Không tìm thấy bảng dữ liệu (thiếu cột SIZE / SỐ) trong file CSV.');
}

function cell(cells, i) {
    return i >= 0 && i < cells.length ? cells[i].trim() : '';
}

// { size (upper case), number, nameAbove, variant, quantity, form }, all strings.
function orderFromRow(cells, columns) {
    const order = Object.fromEntries(Object.entries(columns).map(([field, i]) => [field, cell(cells, i)]));
    return { ...order, size: order.size.toUpperCase() };
}

function parseOrders(text) {
    const rows = parseCsv(text);
    const { row, columns } = findHeader(rows);
    return rows.slice(row + 1).map(cells => orderFromRow(cells, columns)).filter(o => o.size !== '');
}

module.exports = { HEADERS, headerColumns, findHeader, orderFromRow, parseOrders };
