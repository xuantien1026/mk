'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { cmykKey, describeChange } = require('../../src/color/cmyk');
const { V35 } = require('../helpers/v35');

test('cmykKey joins the four inks', () => {
    assert.equal(cmykKey([0, 86, 56, 0]), '0-86-56-0');
});

test('describeChange lists the inks that change, rounded', () => {
    assert.equal(describeChange([0, 50, 10, 0], [5, 40, 10.4, 0]), 'C +5, M −10');
    assert.equal(describeChange([1, 2, 3, 4], [1, 2, 3, 4]), 'không đổi');
});

test('describeChange matches 3.5', () => {
    V35.differences.forEach((text, i) => assert.equal(describeChange(V35.colors[i], V35.colors[i + 1]), text));
});
