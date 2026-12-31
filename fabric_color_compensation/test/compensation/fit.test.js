'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { inkDistance, shiftOf, coefficients, fitCompensation } = require('../../src/compensation/fit');
const { V35, assertClose } = require('../helpers/v35');

test('inkDistance and shiftOf', () => {
    assert.equal(inkDistance([0, 3, 0, 0], [4, 0, 0, 0]), 5);
    assert.deepEqual(shiftOf([[10, 0, 5, 0], [15, 0, 0, 1]]), [5, 0, -5, 1]);
});

test('coefficients: smoothing on the diagonal, and the weights adding up to 0', () => {
    assert.deepEqual(coefficients([[0, 0, 0, 0], [5, 0, 0, 0]]), [[1, -5, 1], [-5, 1, 1], [1, 1, 0]]);
});

for (const { pairs, table } of V35.fits) {
    test(`fitCompensation matches 3.5 for ${pairs.length} pairs`, () => {
        const { centers, weights, offset } = fitCompensation(pairs);
        assert.deepEqual(centers, table.c);
        weights.forEach((w, i) => assertClose(w, table.w[i]));
        assertClose(offset, table.b);
    });
}
