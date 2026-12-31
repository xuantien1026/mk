'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { nearestPaletteColors, squaredInkDistance, nearestChartCode } = require('../../src/chart/nearest');
const { V35 } = require('../helpers/v35');

test('nearestPaletteColors matches 3.5, in order', () => {
    V35.colors.forEach((c, i) => assert.deepEqual(nearestPaletteColors(c, 16).map(o => o.id), V35.nearest[i], String(c)));
});

test('squaredInkDistance', () => {
    assert.equal(squaredInkDistance([0, 0, 3, 0], [4, 0, 0, 0]), 25);
});

test('nearestChartCode matches 3.5', () => {
    const recorded = ([code, distance]) => ({ code, exact: distance === 0 });
    V35.targets.forEach((t, i) => {
        const cmyk = t.slice(0, 4), [small, large] = V35.nearestCode[i];
        assert.deepEqual(nearestChartCode(cmyk, 'ABC'), recorded(small));
        assert.deepEqual(nearestChartCode(cmyk, 'DEF'), recorded(large));
    });
});
