'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { isBlank, isCode, readBoxes, writeBoxes, completeBoxes, boxProblem } = require('../../../src/panel/state/boxes');

test('readBoxes: four inks from 0 to 100, rounded, with a comma or a point', () => {
    assert.deepEqual(readBoxes(['0', ' 85,6 ', '56.4', '100']), [0, 86, 56, 100]);
    for (const text of ['', '101', '5,', 'x', '-1']) assert.equal(readBoxes(['0', '0', '0', text]), null, text);
});

test('writeBoxes, isBlank', () => {
    assert.deepEqual([writeBoxes([0, 1, 2, 3]), writeBoxes(null)], [['0', '1', '2', '3'], ['', '', '', '']]);
    assert.deepEqual([isBlank(['', ' ', '', '']), isBlank(['', '0', '', ''])], [true, false]);
});

test('completeBoxes: the empty ones are 0', () => {
    assert.deepEqual(completeBoxes(['', '50', '', '']), [0, 50, 0, 0]);
    assert.equal(completeBoxes(['', '50', 'x', '']), null);
});

test('isCode: starts with a letter', () => {
    assert.deepEqual(['ddtr3', ' Đ1', '5', ''].map(isCode), [true, true, false, false]);
});

test('boxProblem judges a code only once the user has left it', () => {
    const problems = boxes => [boxProblem(boxes, true), boxProblem(boxes, false)];
    assert.deepEqual(problems(['5,', '', '', '']), [null, null]);
    assert.deepEqual(problems(['DD', '', '', '']), [null, 'code']);
    assert.deepEqual(problems(['101', '', '', '']), ['number', 'number']);
});
