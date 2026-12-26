'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mm } = require('../../src/domain/units');
const { TEN_MAX_WIDTH, FEMALE_LABEL_SUFFIX, sizeLabelText } = require('../../src/domain/fields');

test('TEN_MAX_WIDTH: 28 cm at XS, 1.5 cm more per size, to 41.5 cm at 6XL', () => {
    assert.ok(Object.isFrozen(TEN_MAX_WIDTH));
    assert.deepEqual(Object.keys(TEN_MAX_WIDTH), ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL', '6XL']);
    Object.values(TEN_MAX_WIDTH).forEach((w, i) => assert.ok(Math.abs(w - mm(280 + 15 * i)) < 1e-9));
});

test('sizeLabelText adds " NU" for a female-form order', () => {
    assert.equal(FEMALE_LABEL_SUFFIX, ' NU');
    assert.equal(sizeLabelText('M', true), 'M NU');
    assert.equal(sizeLabelText('M', false), 'M');
});
