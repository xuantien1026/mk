'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { variantLabel, selectForm, selectVariant, selectOrders } = require('../../src/orders/select');

const order = (number, form = '', variant = '') => ({ size: 'M', number, nameAbove: '', variant, quantity: '', form });
const numbers = list => list.map(o => o.number);

test('variantLabel shows a blank Mẫu as Trống', () => {
    assert.equal(variantLabel(''), 'Trống');
    assert.equal(variantLabel('A'), 'A');
});

test('selectForm needs no choice when there is no NỮ row', () => {
    const orders = [order('1'), order('2')];
    assert.equal(selectForm(orders, undefined), orders);
    assert.deepEqual(numbers(selectForm(orders, 'NAM')), ['1', '2']);
});

test('selectForm asks for --form when there are NỮ rows', () => {
    assert.throws(() => selectForm([order('1', 'NỮ')], undefined), /Lệnh in có form NỮ: hãy chọn --form NAM hoặc --form NU/);
});

test('selectForm keeps the chosen form, NU written any way', () => {
    const orders = [order('1', 'NỮ'), order('2')];
    assert.deepEqual(numbers(selectForm(orders, 'nữ')), ['1']);
    assert.deepEqual(numbers(selectForm(orders, 'NU')), ['1']);
    assert.deepEqual(numbers(selectForm(orders, 'nam')), ['2']);
});

test('selectForm refuses other values, object keys included', () => {
    assert.throws(() => selectForm([order('1')], 'KID'), /Form "KID" không hợp lệ \(chọn NAM hoặc NU\)/);
    assert.throws(() => selectForm([order('1')], 'constructor'), /không hợp lệ/);
});

test('selectVariant needs no choice with a single Mẫu', () => {
    const orders = [order('1', '', 'A'), order('2', '', 'A')];
    assert.equal(selectVariant(orders, undefined), orders);
});

test('selectVariant asks for --mau when the orders mix several, listing them', () => {
    assert.throws(() => selectVariant([order('1', '', 'A'), order('2')], undefined),
        /Lệnh in có nhiều mẫu: hãy chọn --mau \(có: A, Trống\)/);
});

test('selectVariant keeps the chosen Mẫu; a blank one by "" or Trống', () => {
    const orders = [order('1', '', 'A'), order('2'), order('3', '', 'A')];
    assert.deepEqual(numbers(selectVariant(orders, 'A')), ['1', '3']);
    assert.deepEqual(numbers(selectVariant(orders, 'Trống')), ['2']);
    assert.deepEqual(numbers(selectVariant(orders, '')), ['2']);
});

test('selectVariant refuses a Mẫu the orders do not have', () => {
    assert.throws(() => selectVariant([order('1', '', 'A')], 'B'), /Không có mẫu "B" trong lệnh in \(có: A\)/);
});

test('selectOrders picks the form, then the Mẫu among that form\'s rows', () => {
    const orders = [order('1', 'NỮ', 'A'), order('2', '', 'B'), order('3', 'NỮ', 'A')];
    assert.deepEqual(numbers(selectOrders(orders, { form: 'NU' })), ['1', '3']);   // only A among NỮ rows
    assert.deepEqual(numbers(selectOrders([order('4')])), ['4']);
});

test('selectOrders stops when there is nothing to print', () => {
    assert.throws(() => selectOrders([]), /Không tìm thấy dòng dữ liệu nào trong lệnh in/);
    assert.throws(() => selectOrders([order('1')], { form: 'NU' }), /Không có dòng dữ liệu nào cho form đã chọn/);
});
