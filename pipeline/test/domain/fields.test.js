'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mm } = require('../../src/domain/units');
const { TEN_MAX_WIDTH, SO_SHIRT_MARGIN, FEMALE_LABEL_SUFFIX, sizeLabelText, hasNonDigit } = require('../../src/domain/fields');

test('TEN_MAX_WIDTH: 28 cm at XS, 1.5 cm more per size, to 41.5 cm at 6XL', () => {
    assert.ok(Object.isFrozen(TEN_MAX_WIDTH));
    assert.deepEqual(Object.keys(TEN_MAX_WIDTH), ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL', '6XL']);
    Object.values(TEN_MAX_WIDTH).forEach((w, i) => assert.ok(Math.abs(w - mm(280 + 15 * i)) < 1e-9));
});

test('sizeLabelText adds " NU" for a female-form order', () => {
    assert.equal(FEMALE_LABEL_SUFFIX, ' NU');
    assert.equal(sizeLabelText('M', true), 'M NU');
    assert.equal(sizeLabelText('M', false), 'M');
    assert.equal(sizeLabelText('M'), 'M');
});

test('sizeLabelText puts the order code after the size, before " NU"', () => {
    assert.equal(sizeLabelText('S', false, 'MK2611-1'), 'S - MK2611-1');
    assert.equal(sizeLabelText('S', true, 'MK2611-1'), 'S - MK2611-1 NU');
    assert.equal(sizeLabelText('S', true, ''), 'S NU');
});

test('a shirt number may come no closer than 20 cm to the shirt\'s width', () => {
    assert.equal(SO_SHIRT_MARGIN, mm(200));
});

test('hasNonDigit: anything but 0-9; blank is fine', () => {
    for (const n of ['8X', '3 ', '1.5', 'A']) assert.equal(hasNonDigit(n), true, n);
    for (const n of ['', '0', '33333']) assert.equal(hasNonDigit(n), false, n);
});
