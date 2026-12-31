'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { printableInk, limitInk, printableColor } = require('../../src/compensation/ink_limit');

test('printableInk stays within 0-100 and drops traces', () => {
    assert.deepEqual([-5, 0.99, 1, 50, 120].map(printableInk), [0, 0, 1, 50, 100]);
});

test('limitInk lowers C, M and Y together to 300% in total, and keeps black', () => {
    assert.deepEqual(limitInk([100, 100, 100, 0]), [100, 100, 100, 0]);
    assert.deepEqual(limitInk([100, 100, 50, 100]), [80, 80, 40, 100]);
});

test('printableColor rounds to a tenth', () => {
    assert.deepEqual(printableColor([0.5, 12.34, 101, 0]), [0, 12.3, 100, 0]);
});
