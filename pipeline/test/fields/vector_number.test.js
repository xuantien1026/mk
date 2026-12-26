'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makeFont } = require('../helpers/fonts');
const { rectPath } = require('../../src/geometry/path');
const { width, height, center } = require('../../src/geometry/bounds');
const { makePaint, makeShape, makeGroup } = require('../../src/elements/element');
const { transform } = require('../../src/elements/transform');
const { visibleBounds } = require('../../src/elements/visible_bounds');
const { DIGIT_GAP, frameCorners, placeholderBox, layDigits, squeezedShapes, vectorNumber } = require('../../src/fields/vector_number');

const close = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
const FILL = makePaint({ fill: [0, 0, 0, 1] });
const STROKE = makePaint({ stroke: [1, 0, 0, 0], strokeWidth: 2 });
// A digit drawn as a w x h box at (x, y), filled; "1" also stroked.
const box = (x, y, w, h, paint = FILL) => makeShape(rectPath({ left: x, bottom: y, right: x + w, top: y + h }), paint);
const DIGITS = new Map([
    ['1', makeGroup([box(100, 50, 10, 40), box(100, 50, 10, 40, STROKE)])],   // visible 12 x 42
    ['2', makeGroup([box(300, 20, 20, 30)])],                                   // 20 x 30
    ['3', transform(makeGroup([box(0, 0, 10, 20)]), [2, 0, 0, 2, 7, 7])]        // 20 x 40, through a matrix
]);

// "3" with ink 100..400 x 0..700; frame 500 wide, ascender 800, descender -200.
const { font } = makeFont({ 3: { advance: 500, box: [100, 0, 400, 700] }, ' ': { advance: 500, box: null } });
const field = (placeholder, appearance = [FILL]) => ({ placeholder, matrix: [100, 0, 0, 100, 1000, 2000], appearance });

test('frameCorners: the frame box in text space, from the font\'s lines', () => {
    assert.deepEqual(frameCorners(font, '3'), [[0, -0.2], [0.5, -0.2], [0.5, 0.8], [0, 0.8]]);
});

test('placeholderBox: the glyphs\' box grown by half the widest stroke; the frame\'s for no glyph', () => {
    assert.deepEqual(placeholderBox(field('3'), font), { left: 1010, bottom: 2000, right: 1040, top: 2070 });
    const stroked = field('3', [FILL, makePaint({ stroke: [0, 0, 0, 1], strokeWidth: 6 }), makePaint({ stroke: [0, 0, 0, 1], strokeWidth: 2 })]);
    assert.deepEqual(placeholderBox(stroked, font), { left: 1007, bottom: 1997, right: 1043, top: 2073 });
    const blank = placeholderBox(field(' '), font);
    [blank.left, blank.bottom, blank.right, blank.top].forEach((v, i) => close(v, [1000, 1980, 1050, 2080][i]));
});

test('layDigits: side by side from 0, bottoms on 0, a tenth of the tallest apart', () => {
    const laid = layDigits('123', DIGITS);
    assert.equal(laid.name, 'SO');
    const boxes = laid.children.map(c => visibleBounds(c));
    const gap = DIGIT_GAP * 42;
    boxes.forEach(b => close(b.bottom, 0));
    close(boxes[0].left, 0);
    close(boxes[1].left, 12 + gap);
    close(boxes[2].left, 12 + gap + 20 + gap);
    assert.throws(() => layDigits('19', DIGITS), /^Error: Bộ số vector không có số "9"\.$/);
});

test('vectorNumber: as tall as the box, centred on it, strokes scaled with it', () => {
    const target = { left: 0, bottom: 0, right: 100, top: 84 };   // twice the tallest digit
    const { element, squeezed } = vectorNumber('12', DIGITS, target);
    assert.equal(squeezed, false);
    const vb = visibleBounds(element);
    close(height(vb), 84);
    close(width(vb), 2 * (12 + DIGIT_GAP * 42 + 20));
    center(vb).forEach((v, i) => close(v, center(target)[i]));
});

test('vectorNumber squeezes a number wider than the limit about the box\'s centre, strokes kept', () => {
    const target = { left: 0, bottom: 0, right: 100, top: 84 };
    const free = visibleBounds(vectorNumber('12', DIGITS, target).element);
    const { element, squeezed } = vectorNumber('12', DIGITS, target, 40);
    assert.equal(squeezed, true);
    const vb = visibleBounds(element);
    close(height(vb), 84, 1e-6);
    assert.ok(width(vb) < width(free) && width(vb) >= 40);
    close(center(vb)[0], 50, 1);   // shapes squeezed about the centre; the unscaled stroke shifts it a little
    const stroked = element.children.find(s => s.paint.stroke);
    close(stroked.paint.strokeWidth, 4, 1e-9);   // 2 pt doubled by the uniform scale, not narrowed
    assert.equal(vectorNumber('12', DIGITS, target, 1000).squeezed, false);
});

test('squeezedShapes: every shape with the squeeze baked in, its stroke as drawn before', () => {
    const g = transform(makeGroup([box(0, 0, 10, 10, STROKE)]), [3, 0, 0, 3, 0, 0]);
    const [s] = squeezedShapes(g, [0.5, 0, 0, 1, 0, 0]);
    assert.deepEqual(visibleBounds(s), { left: -3, bottom: -3, right: 18, top: 33 });
});
