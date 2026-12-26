'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { assertClose } = require('../helpers/approx');
const { rectPath } = require('../../src/geometry/path');
const { makePaint, makeShape, makeGroup } = require('../../src/elements/element');
const { elementBounds } = require('../../src/elements/bounds');
const { layoutBounds, row, column } = require('../../src/layout/stack');

// A w x h box sitting somewhere arbitrary, so layout has to move it.
const box = (w, h, name) => makeShape(rectPath({ left: 100, bottom: 50, right: 100 + w, top: 50 + h }), makePaint(), name);
const childBounds = g => g.children.map(c => elementBounds(c, g.matrix));

test('layoutBounds gives an element\'s bounds', () => {
    assert.deepEqual(layoutBounds(box(2, 3)), { left: 100, bottom: 50, right: 102, top: 53 });
});

test('layoutBounds refuses an empty element, naming it', () => {
    assert.throws(() => layoutBounds(makeGroup([], 'M_BACK')), /empty element "M_BACK"/);
    assert.throws(() => layoutBounds(makeGroup([])), /^Error: Cannot lay out an empty element$/);
});

test('row places elements left to right, spacing apart, top-left at the origin', () => {
    const r = row([box(2, 3), box(4, 1)], { spacing: 1 });
    assert.deepEqual(childBounds(r), [
        { left: 0, bottom: -3, right: 2, top: 0 },
        { left: 3, bottom: -1, right: 7, top: 0 }
    ]);
    assert.deepEqual(elementBounds(r), { left: 0, bottom: -3, right: 7, top: 0 });
});

test('row can centre or bottom-align against the tallest', () => {
    const centred = row([box(2, 4), box(2, 2)], { align: 'center' });
    assert.deepEqual(childBounds(centred)[1], { left: 2, bottom: -3, right: 4, top: -1 });
    const bottom = row([box(2, 4), box(2, 2)], { align: 'bottom' });
    assert.deepEqual(childBounds(bottom)[1], { left: 2, bottom: -4, right: 4, top: -2 });
});

test('row and column keep the elements and take a name', () => {
    const a = box(1, 1, 'a');
    const r = row([a], { name: 'r' });
    assert.equal(r.name, 'r');
    assert.equal(r.children[0].name, 'a');
    assert.equal(r.children[0].path, a.path);
    assert.equal(column([a], { name: 'c' }).name, 'c');
});

test('column stacks top to bottom, spacing apart', () => {
    const c = column([box(2, 3), box(4, 1)], { spacing: 1 });
    assert.deepEqual(childBounds(c), [
        { left: 0, bottom: -3, right: 2, top: 0 },
        { left: 0, bottom: -5, right: 4, top: -4 }
    ]);
});

test('column can centre or right-align against the widest', () => {
    assert.deepEqual(childBounds(column([box(4, 1), box(2, 1)], { align: 'center' }))[1],
        { left: 1, bottom: -2, right: 3, top: -1 });
    assert.deepEqual(childBounds(column([box(4, 1), box(2, 1)], { align: 'right' }))[1],
        { left: 2, bottom: -2, right: 4, top: -1 });
});

test('row and column need at least one element', () => {
    assert.throws(() => row([]), /A row needs at least one element/);
    assert.throws(() => column([]), /A column needs at least one element/);
});

test('rows and columns nest: the nhay_size shirt row matches the jsx arithmetic', () => {
    const spacing = 3;
    const [front, back, lSlv, rSlv] = [box(50, 70), box(52, 72), box(30, 20), box(28, 22)];
    const sleeves = column([lSlv, rSlv], { spacing, align: 'center' });
    const r = row([front, back, sleeves], { spacing, align: 'center' });
    // nhay_size.jsx, with currentTop = 0, padding = 0 and the row starting at x = 0.
    const rowH = Math.max(70, 72, 20 + spacing + 22);
    const sleeveColW = Math.max(30, 28), sleeveColX = 50 + spacing + 52 + spacing;
    const sleeveColTop = -(rowH - (20 + spacing + 22)) / 2;
    const tops = [-(rowH - 70) / 2, -(rowH - 72) / 2, sleeveColTop, sleeveColTop - 20 - spacing];
    const lefts = [0, 50 + spacing, sleeveColX + (sleeveColW - 30) / 2, sleeveColX + (sleeveColW - 28) / 2];
    // the sleeves sit inside the column group, which the row moved
    const placed = [...childBounds(r).slice(0, 2), ...childBounds(r.children[2])];
    placed.forEach((b, i) => {
        assertClose(b.left, lefts[i], 1e-9, `part ${i} left`);
        assertClose(b.top, tops[i], 1e-9, `part ${i} top`);
    });
});
