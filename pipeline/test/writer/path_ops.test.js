'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makePath, makeSubpath, lineTo, curveTo } = require('../../src/geometry/path');
const { segmentOp, subpathOps, pathOps } = require('../../src/writer/path_ops');

test('segmentOp writes lines and curves', () => {
    assert.equal(segmentOp(lineTo([3, 4])), '3 4 l');
    assert.equal(segmentOp(curveTo([1, 2], [3, 4], [5, 6])), '1 2 3 4 5 6 c');
});

test('subpathOps closes closed subpaths only', () => {
    assert.deepEqual(subpathOps(makeSubpath([0, 0], [lineTo([1, 0])], true)), ['0 0 m', '1 0 l', 'h']);
    assert.deepEqual(subpathOps(makeSubpath([0, 0], [lineTo([1, 0])], false)), ['0 0 m', '1 0 l']);
});

test('pathOps writes every subpath in order', () => {
    const p = makePath([makeSubpath([0, 0], [], false), makeSubpath([5, 5], [lineTo([6, 6])], true)]);
    assert.deepEqual(pathOps(p), ['0 0 m', '5 5 m', '6 6 l', 'h']);
});
