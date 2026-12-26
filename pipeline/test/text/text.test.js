'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { assertClose } = require('../helpers/approx');
const { blockFont } = require('../helpers/fonts');
const { makePath, makeSubpath, lineTo, curveTo, pathBounds } = require('../../src/geometry/path');
const { parseFont, loadFont } = require('../../src/text/font');
const { quadToCubic, commandsToPath } = require('../../src/text/glyph_path');
const { textPath } = require('../../src/text/text_path');

test('parseFont reads font bytes, also from a slice of a larger buffer', () => {
    const { bytes } = blockFont();
    const padded = Buffer.concat([Buffer.alloc(7), bytes]).subarray(7);
    assert.equal(parseFont(padded).unitsPerEm, 1000);
});

test('loadFont reads a font file', () => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'font-')), 'test.otf');
    fs.writeFileSync(file, blockFont().bytes);
    assert.equal(loadFont(file).names.fontFamily.en, 'Test');
});

test('commandsToPath flips y and keeps lines, curves and closing', () => {
    const p = commandsToPath([
        { type: 'M', x: 0, y: 0 }, { type: 'L', x: 1, y: -2 },
        { type: 'C', x1: 1, y1: -3, x2: 2, y2: -3, x: 2, y: -2 }, { type: 'Z' },
        { type: 'M', x: 5, y: 5 }, { type: 'L', x: 6, y: 5 }
    ]);
    assert.deepEqual(p, makePath([
        makeSubpath([0, -0], [lineTo([1, 2]), curveTo([1, 3], [2, 3], [2, 2])], true),
        makeSubpath([5, -5], [lineTo([6, -5])], false)
    ]));
});

test('commandsToPath turns quadratic curves into the equivalent cubic', () => {
    const p = commandsToPath([{ type: 'M', x: 0, y: 0 }, { type: 'Q', x1: 3, y1: -3, x: 6, y: 0 }]);
    assertClose(p.subpaths[0].segments[0], curveTo([2, 2], [4, 2], [6, -0]));
});

test('quadToCubic keeps the curve: same peak as the quadratic', () => {
    const c = quadToCubic([0, 0], [3, 6], [6, 0]);
    assertClose(pathBounds(makePath([makeSubpath([0, 0], [c], false)])).top, 3);
});

test('textPath sets text at 1 pt per em, on the baseline, y up', () => {
    const { font } = blockFont();
    const p = textPath(font, 'SL');
    assert.equal(p.subpaths.length, 2);
    assertClose(pathBounds(p), { left: 0.05, bottom: 0, right: 0.6 + 0.45, top: 0.7 });
});

test('textPath of text without ink is empty', () => {
    assert.deepEqual(textPath(blockFont().font, ' '), makePath([]));
});
