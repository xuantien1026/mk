'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { pivotRow, swapRows, eliminate, solveLinear } = require('../../src/compensation/linear_solve');
const { assertClose } = require('../helpers/v35');

test('pivotRow: the largest coefficient at or below the step, whatever its sign', () => {
    const rows = [[9, 9], [1, 2], [1, -5], [1, 3]];
    assert.equal(pivotRow(rows, 1), 2);
    assert.equal(pivotRow([[3], [3]], 0), 0);
});

test('swapRows and eliminate', () => {
    assert.deepEqual(swapRows([[1], [2], [3]], 0, 2), [[3], [2], [1]]);
    assert.deepEqual(eliminate([4, 5, 6], [2, 1, 1], 0), [0, 3, 4]);
});

test('solveLinear solves for several right sides at once, needing a swap', () => {
    // y = 2 and x + y = 5; y = 1 and x + y = 1.
    const solution = solveLinear([[0, 1], [1, 1]], [[2, 1], [5, 1]]);
    assertClose(solution[0], [3, 0]);
    assertClose(solution[1], [2, 1]);
});
