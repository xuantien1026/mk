'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { APPEARANCE, shapeWithAppearance } = require('../helpers/native_text');
const {
    isArtLine, appearanceEnd, matchingOpen, findAppearanceBlock, parseAppearance, appearanceShapes
} = require('../../src/readers/rap_appearance');

const ATTRIBUTES = ['%_', '0 0 Xd', '6 () XW', '%_76 As', '%_0 D'];
const DICT = ['%_/ArtDictionary :', '%_(-1.570796) /String (BBAccumRotation) ,', '%_;'];

test('isArtLine: segments and paint operators, prefixed or not', () => {
    for (const l of ['1 2 m', '%_1 2 L', 'f', '%_n']) assert.equal(isArtLine(l), true, l);
    for (const l of ['U', '%_;', '0 0 Xd', '%_76 As', '%_/ArtDictionary :']) assert.equal(isArtLine(l), false, l);
});

test('appearanceEnd finds the U a few attribute lines up', () => {
    assert.equal(appearanceEnd(['U', ...ATTRIBUTES, 'start'], 6), 0);
});

test('appearanceEnd stops at other art', () => {
    assert.equal(appearanceEnd(['U', '%_0 0 m', '%_f', ...ATTRIBUTES, 'start'], 8), -1);
});

test('appearanceEnd looks at most 16 lines up', () => {
    assert.equal(appearanceEnd(['U', ...Array(16).fill('%_;'), 'start'], 17), -1);
    assert.equal(appearanceEnd(['U', ...Array(15).fill('%_;'), 'start'], 16), 0);
});

test('matchingOpen skips nested groups', () => {
    assert.equal(matchingOpen(['u', '*u', '*U', 'u', 'U', 'U'], 5), 0);
});

test('matchingOpen is -1 when the group is never opened', () => {
    assert.equal(matchingOpen(['x', 'U'], 1), -1);
});

test('findAppearanceBlock: copy with a named dictionary', () => {
    const lines = shapeWithAppearance('A');
    const start = lines.indexOf('%_0 0 m');
    assert.deepEqual(findAppearanceBlock(lines, start), { from: 0, to: APPEARANCE.length - 1 });
});

test('findAppearanceBlock: copy with an unnamed dictionary, or none at all', () => {
    const unnamed = [...APPEARANCE, ...DICT, ...ATTRIBUTES, 'start'];
    const bare = [...APPEARANCE, ...ATTRIBUTES, 'start'];
    assert.deepEqual(findAppearanceBlock(unnamed, unnamed.length - 1), { from: 0, to: APPEARANCE.length - 1 });
    assert.deepEqual(findAppearanceBlock(bare, bare.length - 1), { from: 0, to: APPEARANCE.length - 1 });
});

test('findAppearanceBlock does not take the look of the previous item', () => {
    const lines = [...shapeWithAppearance('A'), '%_0 0 m', '%_1 0 L', '%_f'];
    assert.equal(findAppearanceBlock(lines, lines.length - 3), null);
});

test('findAppearanceBlock needs the group to be opened', () => {
    assert.equal(findAppearanceBlock(['U', ...ATTRIBUTES, 'start'], 6), null);
});

test('findAppearanceBlock: nothing above', () => {
    assert.equal(findAppearanceBlock(['start'], 0), null);
});

test('parseAppearance reads compound fills, strokes and unpainted paths', () => {
    const items = parseAppearance(APPEARANCE, 0, APPEARANCE.length - 1);
    assert.equal(items.length, 3);
    assert.deepEqual(items.map(i => [i.fill, i.stroke, i.width, i.evenOdd, i.subpaths.length]), [
        [[0, 0, 0, 1], null, 1, true, 2],
        [null, [1, 0, 0, 0], 0.5, false, 1],
        [null, null, 0.5, false, 1]
    ]);
});

test('parseAppearance: b fills and strokes', () => {
    const items = parseAppearance(['0 0 0 1 k', '1 0 0 0 K', '0 0 m', '1 0 L', 'b'], 0, 4);
    assert.deepEqual([items[0].fill, items[0].stroke, items[0].subpaths[0].closed], [[0, 0, 0, 1], [1, 0, 0, 0], true]);
});

test('parseAppearance ignores paint operators with no path and stray compound ends', () => {
    assert.deepEqual(parseAppearance(['f', '*U', '*u', '*U', 'XR'], 0, 4), []);
});

test('appearanceShapes keeps visible items as shape elements', () => {
    const shapes = appearanceShapes(parseAppearance(APPEARANCE, 0, APPEARANCE.length - 1));
    assert.equal(shapes.length, 2);
    assert.equal(shapes[0].kind, 'shape');
    assert.deepEqual(shapes[0].paint, { fill: [0, 0, 0, 1], stroke: null, strokeWidth: 0, evenOdd: true });
    assert.deepEqual(shapes[1].paint, { fill: null, stroke: [1, 0, 0, 0], strokeWidth: 0.5, evenOdd: false });
    assert.equal(shapes[0].path.subpaths.length, 2);
});
