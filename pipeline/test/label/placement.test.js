'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { assertClose } = require('../helpers/approx');
const { makePath, makeSubpath, lineTo, rectPath, flattenPath, pathBounds } = require('../../src/geometry/path');
const { readRapShapes } = require('../../src/readers/rap');
const { PLACEMENT, EDGE_NUDGE, referenceX, firstFit, labelPosition } = require('../../src/label/placement');

// Simple numbers: 10 tall label, 1 gap, steps of 1, a few scanlines.
const O = { glyphHeight: 10, gap: 1, step: 1, bottomTolerance: 1, scanlines: 4, curveSteps: 1 };
const rect = rectPath({ left: 0, bottom: 0, right: 100, top: 100 });

// A "V"-ish shape: a narrow notch at the bottom, wide above y = 20.
//   bottom edge x 40..60 at y 0, widening to 0..100 at y 20, up to y 100.
const notch = makePath([makeSubpath([40, 0], [
    lineTo([60, 0]), lineTo([100, 20]), lineTo([100, 100]), lineTo([0, 100]), lineTo([0, 20])
], true)]);

test('the defaults are nhay_size.jsx\'s numbers, in points', () => {
    assertClose(PLACEMENT.glyphHeight, 5 * 2.83465);
    assertClose(PLACEMENT.gap, 2.83465);
    assertClose(PLACEMENT.step, 0.5 * 2.83465);
    assert.equal(PLACEMENT.scanlines, 8);
    assert.equal(PLACEMENT.curveSteps, 24);
});

test('referenceX is the middle of the bottom edge', () => {
    const lopsided = makePath([makeSubpath([10, 0], [lineTo([30, 0]), lineTo([100, 50]), lineTo([0, 50])], true)]);
    assert.equal(referenceX(flattenPath(lopsided, 1), pathBounds(lopsided), O), 20);
});

test('referenceX falls back to the box centre when nothing lies on the bottom', () => {
    assert.equal(referenceX([], { left: 0, bottom: 0, right: 40, top: 10 }, O), 20);
});

test('firstFit takes the lowest height with room', () => {
    const fit = firstFit(flattenPath(rect, 1), pathBounds(rect), 50, 30, O);
    assert.deepEqual(fit, { y: 1, room: { left: 0, right: 100 } });
});

test('firstFit climbs out of a narrow bottom', () => {
    const fit = firstFit(flattenPath(notch, 1), pathBounds(notch), 50, 60, O);
    assert.ok(fit.y > 1, 'should not sit in the notch');
    assert.ok(fit.room.right - fit.room.left >= 62);
});

test('firstFit gives up above the middle', () => {
    assert.equal(firstFit(flattenPath(rect, 1), pathBounds(rect), 50, 200, O), null);
});

test('labelPosition centres the label in the room it found', () => {
    assert.deepEqual(labelPosition(rect, 30, O), { left: 35, bottom: 1 });
});

test('labelPosition falls back to gap above the bottom, on the centre line', () => {
    assert.deepEqual(labelPosition(rect, 200, O), { left: -50, bottom: 1 });
});

// A real back body: exactly on its hem a scanline cuts every vertex and reads 13
// nonsense intervals; just above, one clean span from 189.7 to 1581.5.
test('labelPosition reads the hem just above its bottom line, not on it', () => {
    const fixture = fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'rap-S_SAU.native.txt'), 'latin1');
    const back = readRapShapes(fixture).get('S_SAU').path;
    const box = pathBounds(back);
    const width = 20;
    const pos = labelPosition(back, width);
    assertClose(pos.bottom, box.bottom + PLACEMENT.gap, 1e-9);
    assertClose(pos.left + width / 2, (189.68 + 1581.5) / 2, 0.1);   // centred on the hem
});

test('the bottom scanline is nudged by a millionth of a point', () => {
    assert.equal(EDGE_NUDGE, 1e-6);
});

test('labelPosition uses the default (millimetre) settings when none are given', () => {
    const big = rectPath({ left: 0, bottom: 0, right: 1000, top: 1000 });
    assertClose(labelPosition(big, 100), { left: 450, bottom: 2.83465 });
});
