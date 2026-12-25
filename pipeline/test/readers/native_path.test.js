'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makeSubpath, lineTo, curveTo } = require('../../src/geometry/path');
const { subpathFromLines, subpathStart } = require('../../src/readers/native_path');

test('subpathFromLines builds lines and curves', () => {
    const sp = subpathFromLines(['0 0 m', '10 0 L', '10 5 15 5 15 0 C'], true);
    assert.deepEqual(sp, makeSubpath([0, 0], [lineTo([10, 0]), curveTo([10, 5], [15, 5], [15, 0])], true));
});

test('subpathFromLines accepts prefixed lines', () => {
    assert.deepEqual(subpathFromLines(['%_1 2 m', '%_3 4 l'], false), makeSubpath([1, 2], [lineTo([3, 4])], false));
});

test('v puts the first handle on the start point, y the second on the end', () => {
    const sp = subpathFromLines(['0 0 m', '5 0 L', '6 1 7 0 v', '8 1 9 0 y'], false);
    assert.deepEqual(sp.segments[1], curveTo([5, 0], [6, 1], [7, 0]));
    assert.deepEqual(sp.segments[2], curveTo([8, 1], [9, 0], [9, 0]));
});

test('subpathStart walks back to the m line', () => {
    const lines = ['%_n', '%_0 0 m', '%_1 0 L', '%_1 1 L', '%_f'];
    assert.equal(subpathStart(lines, 3, true), 1);
});

test('subpathStart stops at a line with the other prefixing', () => {
    assert.equal(subpathStart(['0 0 m', '%_1 0 L'], 1, true), -1);
});

test('subpathStart stops at a line that is not a segment', () => {
    assert.equal(subpathStart(['%_0 0 m', '%_X', '%_1 0 L'], 2, true), -1);
});

test('subpathStart gives up at the top of the text', () => {
    assert.equal(subpathStart(['%_1 0 L', '%_2 0 L'], 1, true), -1);
});
