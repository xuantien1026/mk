'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { assertClose } = require('../helpers/approx');
const { mm } = require('../../src/domain/units');
const { SHEET_SPEC } = require('../../src/sheets/spec');
const { productLayout, FIT_SLACK, packBlocks, layoutProducts } = require('../../src/sheets/products');

const CM = mm(10), G = SHEET_SPEC.gap, H = SHEET_SPEC.height;
// A box w × h cm with its top-left at (left, top) cm, y up.
const box = (left, top, w, h) => ({ left: left * CM, bottom: (top - h) * CM, right: (left + w) * CM, top: top * CM });
const roundCm = pos => pos.map(p => [Math.round(p.x / CM), Math.round(p.y / CM)]);

test('productLayout keeps the Step-1 arrangement when it fits the sheet width', () => {
    const l = productLayout([box(10, 100, 60, 80), box(80, 100, 60, 80), box(150, 90, 9, 30)]);
    assert.equal(Math.round(l.width / CM), 149);
    assert.equal(Math.round(l.height / CM), 80);
    assert.deepEqual(roundCm(l.pos), [[0, 0], [70, 0], [140, 10]]);
});

test('productLayout wraps the parts into rows when the arrangement is too wide', () => {
    // front | back | sleeve | sleeve = 70 + 70 + 30 + 30 (+ gaps) > 159 cm
    const l = productLayout([box(0, 0, 70, 90), box(80, 0, 70, 90), box(160, 0, 30, 50), box(200, 0, 30, 50)]);
    assert.ok(l.width <= SHEET_SPEC.width);
    assertClose(l.pos, [{ x: 0, y: 0 }, { x: 70 * CM + G, y: 0 }, { x: 0, y: 90 * CM + G }, { x: 30 * CM + G, y: 90 * CM + G }], 1e-9);
    assertClose(l.width, 70 * CM + G + 70 * CM, 1e-9);
    assertClose(l.height, 90 * CM + G + 50 * CM, 1e-9);
});

test('packBlocks stacks blocks a gap apart in one sheet', () => {
    assert.deepEqual(packBlocks([100 * CM, 100 * CM]), { sheets: 1, slots: [{ sheet: 0, offset: 0 }, { sheet: 0, offset: 100 * CM + G }] });
});

test('packBlocks starts a new sheet, at offset 0, for a block that does not fit', () => {
    assert.deepEqual(packBlocks([300 * CM, 250 * CM]).slots[1], { sheet: 1, offset: 0 });
});

test('packBlocks: a block filling the rest of a sheet exactly still fits', () => {
    assert.equal(packBlocks([200 * CM, H - 200 * CM - G]).sheets, 1);
    assert.equal(packBlocks([200 * CM, H - 200 * CM - G + 2 * FIT_SLACK]).sheets, 2);
    assert.deepEqual(packBlocks([]), { sheets: 0, slots: [] });
});

test('layoutProducts centres each product\'s block across its sheet, in order', () => {
    const shirt = { parts: [{ box: box(0, 100, 60, 80), label: 'F', item: 'F' }, { box: box(70, 100, 60, 90), label: 'B', item: 'B' }] };
    const pant = { parts: [{ box: box(0, 50, 50, 100), label: 'P', item: 'P' }] };
    const { sheets, placements } = layoutProducts([shirt, pant]);
    assert.equal(sheets, 1);
    const blockLeft = (SHEET_SPEC.width - 130 * CM) / 2;
    assert.deepEqual(placements.map(p => [p.item, p.sheet, p.rot]), [['F', 0, 0], ['B', 0, 0], ['P', 0, 0]]);
    assert.ok(Math.abs(placements[0].x - blockLeft) < 1e-9 && placements[0].y === 0);
    assert.ok(Math.abs(placements[1].x - (blockLeft + 70 * CM)) < 1e-9);
    assert.ok(Math.abs(placements[2].x - (SHEET_SPEC.width - 50 * CM) / 2) < 1e-9);
    assert.ok(Math.abs(placements[2].y - (90 * CM + G)) < 1e-9);
});

test('layoutProducts refuses a part that can never fit, by its label', () => {
    assert.throws(() => layoutProducts([{ parts: [{ box: box(0, 0, 160, 10), label: 'Áo size M FRONT', item: 1 }] }]), /Áo size M FRONT \(160cm/);
});
