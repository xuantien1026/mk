'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { HEADERS, headerColumns, findHeader, orderFromRow, parseOrders } = require('../../src/orders/print_command');

const csv = rows => rows.map(r => r.join(',')).join('\n');
const pick = (o, keys) => Object.fromEntries(keys.map(k => [k, o[k]]));

test('HEADERS maps the folded header names to order fields', () => {
    assert.ok(Object.isFrozen(HEADERS));
    assert.deepEqual(Object.values(HEADERS), ['size', 'number', 'nameAbove', 'variant', 'quantity', 'form']);
});

test('headerColumns finds each known header, any case or accent; -1 when absent', () => {
    assert.deepEqual(headerColumns(['STT', ' size ', 'Số', 'MAU', 'constructor']),
        { size: 1, number: 2, nameAbove: -1, variant: 3, quantity: -1, form: -1 });
});

test('findHeader skips rows until one has both SIZE and SỐ', () => {
    const { row, columns } = findHeader([['Mẫu', 'Size'], ['x'], ['SIZE', 'SỐ']]);
    assert.equal(row, 2);
    assert.equal(columns.number, 1);
});

test('findHeader without an order table is an error in Vietnamese', () => {
    assert.throws(() => findHeader([['TÊN TRÊN SỐ'], ['Alice']]), /Không tìm thấy bảng dữ liệu \(thiếu cột SIZE \/ SỐ\)/);
});

test('orderFromRow trims cells, upper-cases the size, blanks absent columns', () => {
    const columns = { size: 0, number: 1, nameAbove: -1, variant: 5, quantity: -1, form: -1 };
    assert.deepEqual(orderFromRow([' 1 kid ', ' 10 '], columns),
        { size: '1 KID', number: '10', nameAbove: '', variant: '', quantity: '', form: '' });
});

test('parseOrders reads a full header', () => {
    const orders = parseOrders(csv([
        ['SIZE', 'SỐ', 'TÊN TRÊN SỐ', 'MẪU'],
        ['m', '10', 'Alice', 'Design A'],
        ['l', '11', 'Bob', 'Design B']
    ]));
    assert.deepEqual(orders.map(o => pick(o, ['size', 'number', 'nameAbove', 'variant'])), [
        { size: 'M', number: '10', nameAbove: 'Alice', variant: 'Design A' },
        { size: 'L', number: '11', nameAbove: 'Bob', variant: 'Design B' }
    ]);
});

test('parseOrders reads the detail table of a production order, skipping the summary', () => {
    const orders = parseOrders(csv([
        ['MK1026000', '', '', '', '', '', '', ''],
        ['KHÁCH HÀNG:', 'NGUYỄN ANH MAI - HÀ NỘI', '', '', '', 'CHẤT LIỆU', 'KIM CƯƠNG NHẬT BẢN', ''],
        ['BẢNG TỔNG HỢP', '', '', '', '', '', '', ''],
        ['Mẫu', 'Size', 'Form', 'Tổng số lượng', '', '', '', ''],
        ['1', 'M', 'NỮ', '2', '', '', '', ''],
        ['', 'TỔNG SỐ LƯỢNG', '', '2', '', '', '', ''],
        ['DANH SÁCH CHI TIẾT', '', '', '', '', '', '', ''],
        ['STT', 'TÊN TRÊN SỐ', 'SỐ', 'TÊN DƯỚI SỐ', 'SIZE', 'SỐ LƯỢNG', 'FORM', 'MẪU'],
        ['1', 'A', '1', 'X', 'M', '5', 'NỮ', '1'],
        ['2', 'B', '2', '', 'l', '', '', '1']
    ]));
    assert.deepEqual(orders, [
        { size: 'M', number: '1', nameAbove: 'A', variant: '1', quantity: '5', form: 'NỮ' },
        { size: 'L', number: '2', nameAbove: 'B', variant: '1', quantity: '', form: '' }
    ]);
});

test('parseOrders skips rows with no size and keeps quoted names whole', () => {
    const orders = parseOrders('﻿' + csv([
        ['SIZE', 'SỐ', 'TÊN TRÊN SỐ'],
        ['m', '1', '"Doe, John"'],
        ['', '2', 'nobody'],
        ['l', '3', '']
    ]));
    assert.deepEqual(orders.map(o => [o.size, o.nameAbove]), [['M', 'Doe, John'], ['L', '']]);
});

test('parseOrders ignores a Tên dưới số column (no longer printed)', () => {
    const [o] = parseOrders(csv([['size', 'so', 'Tên dưới số'], ['s', '1', 'Below']]));
    assert.equal(o.nameAbove, '');
    assert.equal(o.nameBelow, undefined);
});
