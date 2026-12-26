'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { rectPath } = require('../../../src/geometry/path');
const { makePaint, makeShape, makeGroup } = require('../../../src/elements/element');
const { mm } = require('../../../src/domain/units');
const { LAYOUT, DEFAULT_LAYOUT, boxedPart, layoutInOrder, layoutQuick, layoutNested, layoutNamed } = require('../../../src/workflows/nhap_ten_so/layouts');
const { fakeNest } = require('./fixtures');

const FILL = makePaint({ fill: [0, 0, 0, 1] });
// A part as nhay_size builds one: a group whose own shape is its outline.
const rect = (w, h) => makeGroup([makeShape(rectPath({ left: 0, bottom: 0, right: w, top: h }), FILL)], 'part');
const part = (side, w, h, n = 1) => ({ key: `S_${side}`, element: rect(w, h), label: `S_${n}_${side}`, item: { size: 'S', n, side } });
const A = mm(500), B = mm(1000);   // part sizes

// Two garments: front, back and sleeves; the second also has a pant product.
const products = () => [
    { parts: [part('FRONT', A, B), part('BACK', A, B), part('LEFT_SLEEVE', A, A), part('RIGHT_SLEEVE', A, A)] },
    { parts: [part('FRONT', A, B, 2), part('BACK', A, B, 2), part('LEFT_SLEEVE', A, A, 2), part('RIGHT_SLEEVE', A, A, 2)] },
    { parts: [part('LEFT_PANT', A, A, 2)] }
];

test('the layouts by their flag names; nested by default', () => {
    assert.deepEqual(Object.values(LAYOUT), ['thu-tu', 'nhanh', 'toi-uu']);
    assert.equal(DEFAULT_LAYOUT, 'toi-uu');
});

test('boxedPart: a part\'s visible box and size, its label and item', () => {
    const b = boxedPart(part('FRONT', 10, 20));
    assert.deepEqual([b.box, b.w, b.h, b.label, b.item.side], [{ left: 0, bottom: 0, right: 10, top: 20 }, 10, 20, 'S_1_FRONT', 'FRONT']);
});

test('layoutInOrder stacks whole garments down the sheet, in order', () => {
    const { sheets, placements } = layoutInOrder(products());
    assert.equal(sheets, 1);
    assert.deepEqual(placements.map(p => p.item.n), [1, 1, 1, 1, 2, 2, 2, 2, 2]);
    assert.ok(placements[4].y > placements[0].y, 'the second garment below the first');
});

test('layoutQuick shelves the main parts, then drops the sleeves into the gaps', () => {
    const { placements } = layoutQuick(products());
    assert.deepEqual(placements.map(p => p.item.side), ['FRONT', 'BACK', 'FRONT', 'BACK', 'LEFT_PANT', 'LEFT_SLEEVE', 'RIGHT_SLEEVE', 'LEFT_SLEEVE', 'RIGHT_SLEEVE']);
});

test('layoutNested nests every part, after checking each fits a sheet', async () => {
    const layout = await layoutNested(products(), {}, fakeNest);
    assert.equal(layout.placements.length, 9);
    const huge = [{ parts: [part('FRONT', mm(1700), 10)] }];
    await assert.rejects(layoutNested(huge, {}, fakeNest), /^Error: S_1_FRONT \(170cm/);
});

test('layoutNamed picks the layout; nested when none is given; an unknown one is an error', async () => {
    assert.equal((await layoutNamed(products(), { layout: 'thu-tu' })).sheets, 1);
    assert.equal((await layoutNamed(products(), { layout: 'nhanh' })).sheets, 1);
    assert.equal((await layoutNamed(products(), { timeLimit: 1 }, fakeNest)).sheets, 9);
    assert.equal((await layoutNamed(products(), undefined, fakeNest)).sheets, 9);
    await assert.rejects(layoutNamed(products(), { layout: 'x' }), /^Error: Cách xếp "x" không hợp lệ \(chọn thu-tu, nhanh, toi-uu\)\.$/);
});
