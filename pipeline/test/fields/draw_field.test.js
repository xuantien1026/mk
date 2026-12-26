'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { assertClose } = require('../helpers/approx');
const { makeFont } = require('../helpers/fonts');
const { makePaint } = require('../../src/elements/element');
const { pathBounds } = require('../../src/geometry/path');
const { advance, centredRun, fieldWidth, isSqueezed, fittedMatrix, drawField } = require('../../src/fields/draw_field');

// Digits 500 units wide, ink 100..400 x 0..700.
const { font } = makeFont(Object.fromEntries('0123456789'.split('').map(d => [d, { advance: 500, box: [100, 0, 400, 700] }])));
const BLACK = [0, 0, 0, 1];
const field = (matrix = [100, 0, 0, 100, 200, 300]) => ({
    layer: 'SO', font: 'Digits', placeholder: '3', matrix,
    appearance: [makePaint({ fill: BLACK }), makePaint({ stroke: BLACK, strokeWidth: 5 })]
});

test('advance: the text\'s width at 1 em', () => {
    assert.equal(advance(font, '27'), 1);
});

test('fieldWidth: the value\'s width as it prints, unsqueezed', () => {
    assert.equal(fieldWidth(field(), font, '27'), 100);
    assert.equal(fieldWidth(field([0, 50, -50, 0, 0, 0]), font, '27'), 50, 'turned: the length along the baseline');
});

test('isSqueezed: wider than a limit; never without one', () => {
    assert.equal(isSqueezed(field(), font, '27', 99), true);
    assert.equal(isSqueezed(field(), font, '27', 100), false);
    assert.equal(isSqueezed(field(), font, '27', 0), false);
});

test('centredRun centres the value on the placeholder\'s advance, on the baseline', () => {
    assertClose(pathBounds(centredRun(font, '27', '3')), { left: -0.15, bottom: 0, right: 0.65, top: 0.7 });
});

test('drawField: one shape per paint, centred where the placeholder was', () => {
    const shapes = drawField(field(), 27, font);
    assert.deepEqual(shapes.map(s => [s.name, s.paint.fill, s.paint.stroke]), [['SO', BLACK, null], ['SO', null, BLACK]]);
    // the placeholder "3" spans 200..250 (centre 225); "27" is 100 wide around it
    assertClose(pathBounds(shapes[0].path), { left: 185, bottom: 300, right: 265, top: 370 });
    assert.equal(shapes[0].path, shapes[1].path);
});

test('drawField draws nothing for an empty value', () => {
    for (const v of ['', null, undefined]) assert.deepEqual(drawField(field(), v, font), []);
});

test('fittedMatrix squeezes a too-wide value about the placeholder\'s centre, only horizontally', () => {
    const f = field();
    assert.equal(fittedMatrix(f, font, '27', 0), f.matrix);
    assert.equal(fittedMatrix(f, font, '27', 100), f.matrix);
    const shapes = drawField(field(), '2727', font, 100);
    assertClose(pathBounds(shapes[0].path), { left: 180, bottom: 300, right: 270, top: 370 });   // the 200-wide advance halved about 225
});
