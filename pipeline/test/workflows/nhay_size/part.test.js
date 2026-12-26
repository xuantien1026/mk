'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { rectPath } = require('../../../src/geometry/path');
const { makePlaced } = require('../../../src/elements/element');
const { elementBounds } = require('../../../src/elements/bounds');
const { makePaint, makeShape, makeGroup } = require('../../../src/elements/element');
const { translate } = require('../../../src/elements/transform');
const { CUT_LINE, outlineOrCutLine, fitBox, designFit, buildPart } = require('../../../src/workflows/nhay_size/part');
const { blockFont } = require('../../helpers/fonts');
const { rapShape, band } = require('../../helpers/garment');

const { font } = blockFont();
const design = makePlaced({ doc: null, pageIndex: 0 }, 100, 150, 'THAN_SAU');

test('a shape with an outline keeps it', () => {
    const outline = [band(10, 10)];
    assert.equal(outlineOrCutLine(rapShape('S_SAU', 10, 10, outline)), outline);
});

test('a shape without an outline gets a 1 pt black cut line', () => {
    const shape = rapShape('S_SAU', 10, 10);
    const [line] = outlineOrCutLine(shape);
    assert.equal(line.path, shape.path);
    assert.equal(line.paint, CUT_LINE);
    assert.deepEqual(CUT_LINE, { fill: null, stroke: [0, 0, 0, 1], strokeWidth: 1, evenOdd: false });
});

test('fitBox is the shape\'s bounds', () => {
    assert.deepEqual(fitBox('THAN_SAU', rapShape('S_SAU', 20, 30), 'S'), { left: 0, bottom: 0, right: 20, top: 30 });
});

test('fitBox refuses a flat shape, in Vietnamese', () => {
    const flat = { name: 'S_SAU', path: rectPath({ left: 0, bottom: 0, right: 20, top: 0 }), outline: [] };
    assert.throws(() => fitBox('THAN_SAU', flat, 'S'),
        /Không thể nhảy size cho THAN_SAU, size S: hình khuôn "S_SAU" trong file rập bị lỗi \(rộng=20, cao=0\)/);
});

test('buildPart: design fitted and clipped to the shape, label inside, outline on top', () => {
    const outline = [band(200, 300)];
    const part = buildPart({ design, shape: rapShape('M_SAU', 200, 300, outline), size: 'M', font, name: 'M_BACK' });
    assert.equal(part.name, 'M_BACK');
    assert.deepEqual(part.info, { size: 'M', part: 'THAN_SAU', shape: 'M_SAU' });
    const [clip, top] = part.children;
    assert.equal(clip.kind, 'clip');
    assert.equal(top, outline[0]);
    const [art, label] = clip.children;
    assert.deepEqual(elementBounds(art), { left: 0, bottom: 0, right: 200, top: 300 });
    assert.equal(label.kind, 'shape');
    assert.ok(elementBounds(label).bottom > 0 && elementBounds(label).top < 300);
    assert.deepEqual(elementBounds(part), { left: -2, bottom: -2, right: 202, top: 302 });
});


test('designFit: the matrix stretching the design onto the shape', () => {
    assert.deepEqual(designFit(design, rapShape('M_SAU', 200, 300), 'M'), [2, 0, 0, 2, 0, 0]);
});

test('buildPart draws the overlay over the design, stretched and moved with it, and the label it is given', () => {
    const moved = translate(design, 10, 0);
    const mark = makeShape(rectPath({ left: 0, bottom: 0, right: 10, top: 10 }), makePaint({ fill: [0, 0, 0, 1] }), 'SO');
    const plain = buildPart({ design: moved, shape: rapShape('M_SAU', 200, 300), size: 'M', font, name: 'M_BACK' });
    const part = buildPart({ design: moved, shape: rapShape('M_SAU', 200, 300), size: 'M', font, name: 'M_BACK', overlay: [mark], label: 'M-M' });
    const [art, over, label] = part.children[0].children;
    assert.equal(art.kind, 'placed');
    assert.deepEqual(elementBounds(over), { left: 0, bottom: 0, right: 20, top: 20 }, 'at the design\'s corner, 2x');
    assert.ok(elementBounds(label).right - elementBounds(label).left > elementBounds(plain.children[0].children[1]).right - elementBounds(plain.children[0].children[1]).left);
});

test('buildPart bends a warped overlay after stretching it with the design', () => {
    const mark = makeShape(rectPath({ left: 0, bottom: 0, right: 10, top: 10 }), makePaint({ fill: [0, 0, 0, 1] }), 'TEN');
    const warped = { ...makeGroup([mark], 'TEN'), warp: { style: 'arc', bend: 0.5 } };
    const part = buildPart({ design, shape: rapShape('M_SAU', 200, 300), size: 'M', font, name: 'M_BACK', overlay: [warped] });
    const over = part.children[0].children[1];
    assert.equal(over.warp, undefined);
    const b = elementBounds(over);
    assert.ok(Math.abs(b.bottom) < 1e-9 && b.top > 20 && b.left < 0 && b.right > 20, 'bent over its 20 x 20 stretched box');
});
