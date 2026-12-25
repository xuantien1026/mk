'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { assertClose } = require('../helpers/approx');
const { shapeWithAppearance, realSquare } = require('../helpers/native_text');
const { pathBounds } = require('../../src/geometry/path');
const { elementBounds } = require('../../src/elements/bounds');
const { unionBounds } = require('../../src/geometry/bounds');
const { outlineOf, shapeAt, readRapShapes } = require('../../src/readers/rap');

const FIXTURES = path.join(__dirname, '..', 'fixtures');

test('readRapShapes reads a shape and its outline under the decoded name', () => {
    const shapes = readRapShapes(shapeWithAppearance('S_x5F_SAU').join('\r\n'));
    assert.deepEqual([...shapes.keys()], ['S_SAU']);
    const s = shapes.get('S_SAU');
    assert.deepEqual(pathBounds(s.path), { left: 0, bottom: 0, right: 10, top: 10 });
    assert.equal(s.outline.length, 2);
});

test('a renamed shape keeps its outline though the copy has the old id', () => {
    const lines = shapeWithAppearance('A').map(l => l.replace('(A_000', '(OLD_000'));
    assert.equal(readRapShapes(lines.join('\n')).get('A').outline.length, 2);
});

test('an outline that does not enclose the shape is not its outline', () => {
    // the same layout, but the real path is far away from the copy's bands
    const lines = shapeWithAppearance('A').map(l => l.replace(/^%_(\d+) (\d+) ([mL])$/, (_, x, y, op) => `%_${+x + 500} ${y} ${op}`));
    const shape = readRapShapes(lines.join('\n')).get('A');
    assert.deepEqual(shape.outline, []);
    assert.deepEqual(outlineOf(lines, lines.indexOf('%_500 0 m'), shape.path), []);
});

test('a shape without an appearance has an empty outline', () => {
    const shapes = readRapShapes(['x', 'y', ...realSquare('A')].join('\n'));
    assert.deepEqual(shapes.get('A').outline, []);
});

test('with duplicate names the last (topmost) shape wins', () => {
    const second = realSquare('A').map(l => l.replace('%_10 10 L', '%_20 20 L'));
    const shapes = readRapShapes(['x', 'y', ...realSquare('A'), ...second].join('\n'));
    assert.equal(pathBounds(shapes.get('A').path).right, 20);
});

test('an id line that does not follow an ArtDictionary is not a shape', () => {
    assert.equal(shapeAt(['%_0 0 m', '%_f', '%_/XMLUID : (A) ; (AI10_ArtUID) ,'], 2), null);
});

test('a dictionary without a real path (a group, a layer) is not a shape', () => {
    assert.equal(shapeAt(['U', '%_/ArtDictionary :', '%_/XMLUID : (A) ; (AI10_ArtUID) ,'], 2), null);
});

test('a line that is not an id is not a shape', () => {
    assert.equal(shapeAt(['a', 'b', 'c'], 2), null);
});

// A real shape block cut from "BÓNG ĐÁ - NAM - TAY THƯỜNG - FULLSIZE.ai".
test('a real rập shape (S_SAU) reads as Illustrator shows it', () => {
    const expected = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'rap-bong-da-nam.expected.json'), 'utf8')).shapes.S_SAU;
    const text = fs.readFileSync(path.join(FIXTURES, 'rap-S_SAU.native.txt'), 'latin1');
    const s = readRapShapes(text).get('S_SAU');
    assertClose(pathBounds(s.path), expected.bounds, 0.01);
    assert.equal(s.outline.length, expected.outline.length);
    expected.outline.forEach((o, i) => {
        assert.deepEqual(s.outline[i].paint.fill, o.fill);
        assert.equal(s.outline[i].paint.evenOdd, o.evenOdd);
        assert.equal(s.outline[i].path.subpaths.length, o.subpaths);
    });
    assertClose(unionBounds(s.outline.map(o => elementBounds(o))), expected.outlineBounds, 0.01);
});
