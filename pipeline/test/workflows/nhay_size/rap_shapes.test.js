'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { IDENTITY } = require('../../../src/geometry/matrix');
const { makePath, makeSubpath, lineTo, pathBounds } = require('../../../src/geometry/path');
const { elementBounds } = require('../../../src/elements/bounds');
const { requireShape, mirrorRapShape } = require('../../../src/workflows/nhay_size/rap_shapes');
const { rapShape, band } = require('../../helpers/garment');

test('requireShape finds the size\'s shape by its full name', () => {
    const s = rapShape('M_TAY_BO');
    assert.equal(requireShape(new Map([['M_TAY_BO', s]]), 'M', 'TAY', 'BO', 'r.ai'), s);
});

test('requireShape names the missing shape and the rập file', () => {
    assert.throws(() => requireShape(new Map(), '1 KID', 'SAU', null, 'r.ai'), /Không tìm thấy "1_KID_SAU" trong file rập r\.ai/);
});

test('mirrorRapShape flips the path and outline about the path\'s centre', () => {
    // a triangle with its right angle at the bottom-left, standing at x = 10..14
    const path = makePath([makeSubpath([10, 0], [lineTo([14, 0]), lineTo([10, 2])], true)]);
    const shape = { name: 'S_TAY', path, outline: [band(4, 2)] };
    const m = mirrorRapShape(shape);
    assert.equal(m.name, 'S_TAY');
    assert.deepEqual(pathBounds(m.path), { left: 10, bottom: 0, right: 14, top: 2 });
    assert.deepEqual(m.path.subpaths[0].start, [14, 0]);      // the corner is now bottom-right
    // the band (around 0..4) is mirrored about x = 12 too, and baked
    assert.deepEqual(elementBounds(m.outline[0]), { left: 18, bottom: -2, right: 26, top: 4 });
    assert.deepEqual(m.outline[0].matrix, IDENTITY);
    assert.equal(m.outline[0].paint.strokeWidth, shape.outline[0].paint.strokeWidth);
});
