'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { PRINT_SIDES, SLEEVE_SIDES, isPantSide, isSleeveSide, sortPrintOrder } = require('../../src/sheets/print_order');

test('the sides in print order, shirt then pant', () => {
    assert.ok(Object.isFrozen(PRINT_SIDES) && Object.isFrozen(SLEEVE_SIDES));
    assert.equal(PRINT_SIDES.indexOf('LEFT_PANT'), 4);
    assert.deepEqual(SLEEVE_SIDES, ['LEFT_SLEEVE', 'RIGHT_SLEEVE']);
});

test('isPantSide and isSleeveSide', () => {
    assert.equal(isPantSide('RIGHT_PANT_2'), true);
    assert.equal(isPantSide('FRONT'), false);
    assert.equal(isSleeveSide('LEFT_SLEEVE'), true);
    assert.equal(isSleeveSide('BACK'), false);
});

test('sortPrintOrder: per size, every order\'s shirt parts, then every order\'s pant parts', () => {
    const items = [
        { size: 'L', n: 1, side: 'FRONT' }, { size: 'M', n: 2, side: 'LEFT_PANT' }, { size: 'M', n: 1, side: 'BACK' },
        { size: 'M', n: 2, side: 'FRONT' }, { size: 'M', n: 1, side: 'LEFT_PANT' }, { size: 'M', n: 1, side: 'FRONT' },
        { size: '1 KID', n: 1, side: 'FRONT' }
    ];
    const sorted = sortPrintOrder(items);
    assert.deepEqual(sorted.map(i => `${i.size}_${i.n}_${i.side}`), [
        '1 KID_1_FRONT', 'M_1_FRONT', 'M_1_BACK', 'M_2_FRONT', 'M_1_LEFT_PANT', 'M_2_LEFT_PANT', 'L_1_FRONT'
    ]);
    assert.equal(items[0].size, 'L', 'the input is not reordered');
    assert.deepEqual(sortPrintOrder([items[0], { ...items[0] }]).length, 2);
});
