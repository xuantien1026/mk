'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { CHART_CODES, range, withInks, grid, ramp, totalInk, chartCode, parseChartCode } = require('../../src/chart/chart_codes');
const { V35, checksum } = require('../helpers/v35');

test('range includes both ends', () => {
    assert.deepEqual(range(5, 20, 5), [5, 10, 15, 20]);
});

test('withInks sets the named inks', () => {
    assert.deepEqual(withInks([1, 2, 3, 4], 'CY', 50), [50, 2, 50, 4]);
});

test('grid changes the last ink of the order fastest', () => {
    assert.deepEqual(grid('MC', { C: [0, 50], M: [0, 10] }), [[0, 0, 0, 0], [50, 0, 0, 0], [0, 10, 0, 0], [50, 10, 0, 0]]);
});

test('ramp and totalInk', () => {
    assert.deepEqual(ramp('MY', [5, 10]), [[0, 5, 5, 0], [0, 10, 10, 0]]);
    assert.equal(totalInk([100, 50, 20, 5]), 175);
});

test('every chart is that of 3.5', () => {
    for (const [letter, expected] of Object.entries(V35.chartCodeChecksums)) assert.equal(checksum(CHART_CODES[letter]), expected, letter);
});

test('chartCode pads to the width printed on the chart', () => {
    assert.deepEqual([chartCode('A', 5), chartCode('D', 10)], ['A006', 'D0011']);
});

test('parseChartCode reads codes, and gives null for anything else', () => {
    assert.deepEqual(parseChartCode(' d 0056 '), [0, 50, 0, 0]);
    for (const text of ['F104', 'A0', 'G1', '']) assert.equal(parseChartCode(text), null, text);
});
