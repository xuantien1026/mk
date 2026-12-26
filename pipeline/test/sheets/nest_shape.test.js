'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mm } = require('../../src/domain/units');
const { makePath, makeSubpath, curveTo, rectPath } = require('../../src/geometry/path');
const { makePaint, makeShape, makeGroup, makeClip } = require('../../src/elements/element');
const { translate, scale } = require('../../src/elements/transform');
const { TRACE_STEP, round3, outlineOf, toFrame, shapeRings, nestShape } = require('../../src/sheets/nest_shape');

const BLACK = [0, 0, 0, 1];
const rect = (l, b, r, t) => rectPath({ left: l, bottom: b, right: r, top: t });
// A part as nhay_size builds it: clipped art, then the outline on top.
const part = (...outline) => makeGroup([makeClip(rect(0, 0, 10, 20), [makeShape(rect(-5, -5, 50, 50), makePaint({ fill: BLACK }))]), ...outline], 'M_FRONT');
// A rập outline: a filled ring 2 pt outside a 10 × 20 cut path.
const ring = () => makeShape(makePath([...rect(-2, -2, 12, 22).subpaths, ...rect(0, 0, 10, 20).subpaths]), makePaint({ fill: BLACK, evenOdd: true }));
const cutLine = () => makeShape(rect(0, 0, 10, 20), makePaint({ stroke: BLACK, strokeWidth: 1 }));

test('TRACE_STEP is 2 mm; round3 keeps three decimals', () => {
    assert.equal(TRACE_STEP, mm(2));
    assert.equal(round3(1.23456), 1.235);
});

test('outlineOf takes the part\'s own shapes, not the clipped art', () => {
    const p = part(cutLine());
    assert.deepEqual(outlineOf(p), [p.children[1]]);
    assert.throws(() => outlineOf(part()), /^Error: M_FRONT: không có đường viền để xếp tối ưu\.$/);
});

test('toFrame measures from the box\'s top-left, y down', () => {
    assert.deepEqual(toFrame([3, 4], { left: 1, top: 10 }), [2, 6]);
});

test('shapeRings traces each subpath after the matrices, in the frame', () => {
    const s = translate(cutLine(), 5, 0);
    assert.deepEqual(shapeRings(s, [2, 0, 0, 2, 0, 0], { left: 0, top: 40 }), [[10, 40, 30, 40, 30, 0, 10, 0]]);
    const curved = makeShape(makePath([makeSubpath([0, 0], [curveTo([0, 100], [100, 100], [100, 0])], true)]), makePaint({ fill: BLACK }));
    assert.ok(shapeRings(curved, [1, 0, 0, 1, 0, 0], { left: 0, top: 0 })[0].length > 2 * 2);
});

test('a filled-ring outline: rings for both edges, no pad, the visible box is the outer edge', () => {
    assert.deepEqual(nestShape(part(ring())), {
        w: 14, h: 24, pad: 0,
        rings: [[0, 24, 14, 24, 14, 0, 0, 0], [2, 22, 12, 22, 12, 2, 2, 2]]
    });
});

test('a stroked cut line: pad is half the stroke as drawn, and the frame includes it', () => {
    const s = nestShape(translate(part(cutLine()), 100, 100));
    assert.deepEqual(s, { w: 11, h: 21, pad: 0.5, rings: [[0.5, 20.5, 10.5, 20.5, 10.5, 0.5, 0.5, 0.5]] });
    assert.equal(nestShape(scale(part(cutLine()), 2, 2)).pad, 1);
});
