'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { measured, cie94Squared, inkDifference, lookDistance } = require('../../src/color/distance');
const { assertClose } = require('../helpers/v35');

test('cie94Squared: greys differ by lightness, and strong colours count less', () => {
    assert.equal(cie94Squared([50, 0, 0], [53, 0, 0]), 9);
    assertClose([cie94Squared([50, 0, 0], [50, 10, 0])], [100]);
    assertClose([cie94Squared([50, 100, 0], [50, 110, 0])], [(10 / 5.5) ** 2]);
});

test('inkDifference adds up the inks', () => {
    assert.equal(inkDifference([0, 10, 20, 30], [5, 0, 20, 31]), 16);
});

test('lookDistance: 0 for the same colour, and inks separate colours that look the same', () => {
    const red = measured([0, 100, 100, 0]);
    assert.equal(lookDistance(red, red), 0);
    assert.equal(lookDistance({ cmyk: [0, 0, 0, 10], lab: [90, 0, 0] }, { cmyk: [5, 5, 5, 0], lab: [90, 0, 0] }), 0.5);
});
