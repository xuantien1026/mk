'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { assertClose } = require('../helpers/approx');
const { rectPath, pathBounds } = require('../../src/geometry/path');
const { makePaint, makeShape } = require('../../src/elements/element');
const { WARP_STEP, warpedGroup, bakedShapes, bendGroup, placeOverlay } = require('../../src/fields/warp_field');

const box = rectPath({ left: 0, bottom: 0, right: 100, top: 20 });
const fill = makePaint({ fill: [0, 0, 0, 0] });
const stroke = makePaint({ stroke: [1, 0, 0, 0], strokeWidth: 2 });
const ARC = { style: 'arc', bend: 0.5 };

test('warpedGroup: the shapes as one named group carrying the warp', () => {
    const g = warpedGroup([makeShape(box, fill)], 'TEN', ARC);
    assert.deepEqual([g.kind, g.name, g.children.length, g.warp], ['group', 'TEN', 1, ARC]);
});

test('bakedShapes: the group\'s and shape\'s matrices go into the points; strokes scale with them', () => {
    const g = { ...warpedGroup([{ ...makeShape(box, stroke, 'TEN'), matrix: [2, 0, 0, 2, 0, 0] }], 'TEN', ARC), matrix: [1, 0, 0, 1, 10, 0] };
    const [s] = bakedShapes(g);
    assert.deepEqual(s.matrix, [1, 0, 0, 1, 0, 0]);
    assert.deepEqual(pathBounds(s.path), { left: 10, bottom: 0, right: 210, top: 40 });
    assert.equal(s.paint.strokeWidth, 4);
    assert.equal(s.name, 'TEN');
});

test('bendGroup: every shape bent over their joint bounds; the bottom corners stay', () => {
    const bent = bendGroup(warpedGroup([makeShape(box, fill), makeShape(box, stroke)], 'TEN', ARC));
    assert.equal(bent.warp, undefined);
    assert.equal(bent.children.length, 2);
    for (const s of bent.children) {
        assertClose(s.path.subpaths[0].start, [0, 0], 1e-9);
        const b = pathBounds(s.path);
        assert.ok(b.top > 20, 'the middle rises');
        assert.ok(b.left < 0 && b.right > 100, 'the top corners lean out');
    }
    assert.ok(bent.children[0].path.subpaths[0].segments.length >= Math.ceil(100 / WARP_STEP));
});

test('bendGroup refuses a warp style it does not know', () => {
    assert.throws(() => bendGroup(warpedGroup([makeShape(box, fill)], 'TEN', { style: 'flag', bend: 0.3 })), /Hiệu ứng Warp "flag" chưa được hỗ trợ\./);
});

test('placeOverlay: a plain element is only transformed; a warped group is bent where it lands', () => {
    const plain = placeOverlay(makeShape(box, fill), [2, 0, 0, 1, 0, 0]);
    assert.deepEqual(plain.matrix, [2, 0, 0, 1, 0, 0]);
    const bent = placeOverlay(warpedGroup([makeShape(box, fill)], 'TEN', ARC), [2, 0, 0, 1, 0, 0]);
    assert.deepEqual(bent.matrix, [1, 0, 0, 1, 0, 0]);
    assertClose(bent.children[0].path.subpaths[0].start, [0, 0], 1e-9);
    const b = pathBounds(bent.children[0].path);
    assert.ok(b.right > 200, 'bent after stretching to 200 wide');
});
