'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { LEAST_PAIRS, canCompensateAll, curveColor, matchedColor, compensate, replacementsFor } = require('../../src/compensation/compensate');
const { fitCompensation } = require('../../src/compensation/fit');
const { V35 } = require('../helpers/v35');

const RED = [0, 100, 100, 0], DARK_RED = [5, 100, 90, 10];

test('canCompensateAll needs 12 pairs', () => {
    assert.equal(LEAST_PAIRS, 12);
    assert.deepEqual([11, 12].map(n => canCompensateAll(V35.fits[1].pairs.slice(0, n))), [false, true]);
});

test('matchedColor accepts a colour within 1% on every ink', () => {
    assert.deepEqual(matchedColor([[RED, DARK_RED]], [1, 99, 100, 0]), DARK_RED);
    assert.equal(matchedColor([[RED, DARK_RED]], [2, 100, 100, 0]), null);
});

const isBlank = c => c.every(v => v === 0);

for (const { pairs, applied, appliedWithPairs } of V35.fits) {
    const curve = fitCompensation(pairs);
    test(`curveColor and compensate match 3.5 for ${pairs.length} pairs`, () => {
        V35.colors.forEach((c, i) => {
            if (!isBlank(c)) assert.deepEqual(curveColor(curve, c), applied[i], String(c));   // 3.5 never put blank through the curve
            assert.deepEqual(compensate(c, pairs, curve), appliedWithPairs[i], String(c));
        });
    });
}

test('replacementsFor gives whole percents and leaves out what stays the same', () => {
    assert.deepEqual(replacementsFor([[0, 0, 0, 0], RED, [50, 0, 0, 0]], [[RED, DARK_RED]]), [{ from: RED, to: DARK_RED }]);
    const [{ to }] = replacementsFor([[33, 44, 55, 6]], V35.fits[2].pairs);
    assert.ok(to.every(Number.isInteger));
});
