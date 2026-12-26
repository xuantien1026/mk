'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { assertClose } = require('../helpers/approx');
const { blockFont } = require('../helpers/fonts');
const { rectPath } = require('../../src/geometry/path');
const { width, height } = require('../../src/geometry/bounds');
const { makeShape, makePaint } = require('../../src/elements/element');
const { elementBounds } = require('../../src/elements/bounds');
const { loadFont } = require('../../src/text/font');
const { LABEL_PAINT, placeInk, inkLabel, sizeLabel } = require('../../src/label/size_label');

const { font } = blockFont();

test('the label is white with a 0.2 mm black outline', () => {
    assert.deepEqual(LABEL_PAINT.fill, [0, 0, 0, 0]);
    assert.deepEqual(LABEL_PAINT.stroke, [0, 0, 0, 1]);
    assertClose(LABEL_PAINT.strokeWidth, 0.2 * 2.83465);
    assert.ok(Object.isFrozen(LABEL_PAINT));
});

test('placeInk moves the bottom-left corner of the ink', () => {
    const s = makeShape(rectPath({ left: 3, bottom: 4, right: 5, top: 9 }), makePaint());
    assertClose(elementBounds(placeInk(s, 10, 20)), { left: 10, bottom: 20, right: 12, top: 25 });
});

test('inkLabel scales the ink to the glyph height and puts it at the origin', () => {
    const label = inkLabel(font, 'SM', 14);
    // ink: S at 0.05..0.55 em, M at 0.65..1.35 em, 0.7 em tall -> scale 20, 1.3 em wide
    assertClose(elementBounds(label), { left: 0, bottom: 0, right: 1.3 * 20, top: 14 });
    assert.equal(label.name, 'SM');
    assert.equal(label.paint, LABEL_PAINT);
});

test('inkLabel measures the ink, descenders included', () => {
    // X reaches below the baseline: the whole ink, not the cap height, is 14 tall
    assertClose(height(elementBounds(inkLabel(font, 'XS', 14))), 14);
});

test('inkLabel refuses text with no ink, or flat ink', () => {
    assert.throws(() => inkLabel(font, ' ', 14), /Không vẽ được nhãn size " "/);
    assert.throws(() => inkLabel(font, '-', 14), /Không vẽ được nhãn size "-"/);
});

test('sizeLabel puts the label inside the part, centred on its bottom', () => {
    const part = rectPath({ left: 0, bottom: 0, right: 1000, top: 1500 });
    const label = sizeLabel(font, 'M', part);
    const b = elementBounds(label);
    assertClose(height(b), 5 * 2.83465, 1e-6);
    assertClose(b.bottom, 2.83465, 1e-6);
    assertClose((b.left + b.right) / 2, 500, 1e-6);
});

test('sizeLabel accepts its own settings', () => {
    const o = { glyphHeight: 10, gap: 1, step: 1, bottomTolerance: 1, scanlines: 4, curveSteps: 1 };
    const b = elementBounds(sizeLabel(font, 'L', rectPath({ left: 0, bottom: 0, right: 100, top: 100 }), o));
    assertClose([height(b), b.bottom, width(b)], [10, 1, 0.4 / 0.7 * 10]);
});

// The font nhay_size.jsx's labels get by default, when Illustrator is installed here.
const MYRIAD = 'C:/Program Files/AI/Adobe Illustrator 2023/Support Files/Required/Fonts/MyriadPro-Regular.otf';

test('with Myriad Pro, size labels are exactly 5 mm tall on their ink', { skip: !fs.existsSync(MYRIAD) && 'Myriad Pro not present' }, () => {
    const myriad = loadFont(MYRIAD);
    for (const size of ['S', '3XL', '11 KID']) {
        assertClose(height(elementBounds(inkLabel(myriad, size, 5 * 2.83465))), 5 * 2.83465, 1e-6);
    }
});

test('labels are baked, so the 0.2 mm outline is not scaled up with the glyphs', () => {
    const part = rectPath({ left: 0, bottom: 0, right: 1000, top: 1500 });
    for (const label of [inkLabel(font, 'S', 14), sizeLabel(font, 'S', part)]) {
        assert.deepEqual(label.matrix, [1, 0, 0, 1, 0, 0]);
    }
});
