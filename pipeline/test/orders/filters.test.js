'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
    distinctVariants, filterByVariant, isFemaleForm, hasFemaleForm, filterByForm,
    groupBySize, quantityOf, quantityBySize
} = require('../../src/orders/filters');

const order = (size, number, extra = {}) => ({ size, number, nameAbove: '', variant: '', quantity: '', form: '', ...extra });
const numbers = list => list.map(o => o.number);

test('distinctVariants: first seen first, blank included', () => {
    assert.deepEqual(distinctVariants([order('M', '1', { variant: 'B' }), order('L', '2', { variant: 'A' }),
        order('S', '3', { variant: 'B' }), order('S', '4')]), ['B', 'A', '']);
    assert.deepEqual(distinctVariants([order('M', '1'), order('L', '2')]), ['']);
});

test('filterByVariant keeps exactly the matching rows, blank too', () => {
    const orders = [order('M', '1', { variant: 'A' }), order('L', '2'), order('S', '3', { variant: 'A' })];
    assert.deepEqual(numbers(filterByVariant(orders, 'A')), ['1', '3']);
    assert.deepEqual(numbers(filterByVariant(orders, '')), ['2']);
});

test('isFemaleForm: NỮ in any case or accent; blank or missing is NAM', () => {
    assert.equal(isFemaleForm({ form: 'NỮ' }), true);
    assert.equal(isFemaleForm({ form: ' nu ' }), true);
    assert.equal(isFemaleForm({ form: '' }), false);
    assert.equal(isFemaleForm({}), false);
});

test('hasFemaleForm and filterByForm', () => {
    const orders = [order('M', '1', { form: 'NỮ' }), order('L', '2'), order('S', '3', { form: 'nữ' })];
    assert.equal(hasFemaleForm(orders), true);
    assert.equal(hasFemaleForm([order('M', '1')]), false);
    assert.deepEqual(numbers(filterByForm(orders, true)), ['1', '3']);
    assert.deepEqual(numbers(filterByForm(orders, false)), ['2']);
});

test('groupBySize keeps the size order given and drops sizes not prepared', () => {
    const groups = groupBySize([order('M', '1'), order('L', '2'), order('M', '3'), order('XL', '4')], ['L', 'M']);
    assert.deepEqual([...groups.keys()], ['L', 'M']);
    assert.deepEqual(numbers(groups.get('M')), ['1', '3']);
});

test('quantityOf: a whole number, 1 when blank, an error otherwise', () => {
    assert.equal(quantityOf(order('M', '', { quantity: '3' })), 3);
    assert.equal(quantityOf(order('M', '', { quantity: '0' })), 0);
    assert.equal(quantityOf(order('M', '')), 1);
    for (const bad of ['abc', '2.5', '-1']) {
        assert.throws(() => quantityOf(order('M', '', { quantity: bad })), new RegExp(`Số lượng không hợp lệ: "${bad.replace('.', '\\.')}" \\(size M\\)`));
    }
});

test('quantityBySize sums each size, in the size order given', () => {
    const counts = quantityBySize([
        order('M', '9', { quantity: '3' }), order('L', ''), order('M', '', { quantity: '2' }),
        order('S', '', { quantity: '0' }), order('XL', '', { quantity: '4' })
    ], ['S', 'M', 'L']);
    assert.deepEqual([...counts], [['S', 0], ['M', 5], ['L', 1]]);
});
