'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { assertClose } = require('../../helpers/approx');
const { rectPath } = require('../../../src/geometry/path');
const { makePaint, makeShape } = require('../../../src/elements/element');
const { elementBounds } = require('../../../src/elements/bounds');
const { findElements } = require('../../../src/elements/walk');
const { SHEET } = require('../../../src/layout/sheet');
const { SHIRT, SLEEVES, PANTS_2, PANTS_4, pantSpecs, shirtRow, sizeRows, soRows } = require('../../../src/workflows/nhay_size/rows');
const { designParts } = require('../../helpers/garment');

// Stand-in parts: a box named after the spec, its size picked per label.
const DIMS = { FRONT: [50, 70], BACK: [52, 72], LEFT_SLEEVE: [30, 20], RIGHT_SLEEVE: [28, 22] };
const build = spec => {
    const [w, h] = DIMS[spec.label] ?? [40, 60 + spec.label.length];
    return makeShape(rectPath({ left: 0, bottom: 0, right: w, top: h }), makePaint(), spec.label);
};
const placedBoxes = el => Object.fromEntries(findElements(el, e => e.kind === 'shape')
    .map(({ element, outer }) => [element.name, elementBounds(element, outer)]));

test('the part specs follow nhay_size.jsx, right-hand parts on mirrored shapes', () => {
    const show = specs => specs.map(s => `${s.part}:${s.position}:${s.label}${s.mirror ? ':mirror' : ''}`);
    assert.deepEqual(show(SHIRT), ['THAN_TRUOC:TRUOC:FRONT', 'THAN_SAU:SAU:BACK']);
    assert.deepEqual(show(SLEEVES), ['TAY_TRAI:TAY:LEFT_SLEEVE', 'TAY_PHAI:TAY:RIGHT_SLEEVE:mirror']);
    assert.deepEqual(show(PANTS_2), ['QUAN_TRAI:QUAN:LEFT_PANT', 'QUAN_PHAI:QUAN:RIGHT_PANT:mirror']);
    assert.deepEqual(show(PANTS_4), ['QUAN_TRAI1:QUAN1:LEFT_PANT_1', 'QUAN_TRAI2:QUAN2:LEFT_PANT_2',
        'QUAN_PHAI1:QUAN2:RIGHT_PANT_1:mirror', 'QUAN_PHAI2:QUAN1:RIGHT_PANT_2:mirror']);
    assert.ok(Object.isFrozen(SHIRT) && Object.isFrozen(SHIRT[0]));
});

test('pantSpecs picks the 4-piece, 2-piece or no pants', () => {
    assert.equal(pantSpecs({ has4Pant: true, has2Pant: false }), PANTS_4);
    assert.equal(pantSpecs({ has4Pant: false, has2Pant: true }), PANTS_2);
    assert.deepEqual(pantSpecs({ has4Pant: false, has2Pant: false }), []);
});

test('shirtRow: front, back, then the sleeves stacked, all centred (jsx arithmetic)', () => {
    const b = placedBoxes(shirtRow({ hasSleeves: true }, build));
    const sp = SHEET.spacing, rowH = Math.max(70, 72, 20 + sp + 22);
    const sleeveX = 50 + sp + 52 + sp, sleeveTop = -(rowH - (20 + sp + 22)) / 2;
    assertClose([b.FRONT.left, b.FRONT.top], [0, -(rowH - 70) / 2]);
    assertClose([b.BACK.left, b.BACK.top], [50 + sp, -(rowH - 72) / 2]);
    assertClose([b.LEFT_SLEEVE.left, b.LEFT_SLEEVE.top], [sleeveX, sleeveTop]);
    assertClose([b.RIGHT_SLEEVE.left, b.RIGHT_SLEEVE.top], [sleeveX + 1, sleeveTop - 20 - sp]);
});

test('shirtRow without sleeves has only the body', () => {
    assert.deepEqual(Object.keys(placedBoxes(shirtRow({ hasSleeves: false }, build))), ['FRONT', 'BACK']);
});

test('sizeRows: a shirt row, then a pants row aligned on the bottom', () => {
    const rows = sizeRows({ hasShirt: true, hasSleeves: false, has2Pant: true, has4Pant: false }, build);
    assert.deepEqual(rows.map(r => r.align), ['center', 'center']);
    const pants = placedBoxes(rows[1].element);
    assert.equal(pants.LEFT_PANT.bottom, pants.RIGHT_PANT.bottom);
    assert.notEqual(pants.LEFT_PANT.top, pants.RIGHT_PANT.top);
    assertClose(pants.RIGHT_PANT.left, 40 + SHEET.spacing);
});

test('sizeRows: pants only, or a shirt only', () => {
    assert.equal(sizeRows({ hasShirt: false, has2Pant: false, has4Pant: true }, build).length, 1);
    assert.equal(sizeRows({ hasShirt: true, hasSleeves: true, has2Pant: false, has4Pant: false }, build).length, 1);
});

test('soRows: the number sets the design has, left-aligned, in SO_AO, SO_QUAN order', () => {
    const rows = soRows(designParts(['SO_QUAN', 'THAN_SAU', 'SO_AO']));
    assert.deepEqual(rows.map(r => [r.element.name, r.align]), [['SO_AO', 'left'], ['SO_QUAN', 'left']]);
    assert.deepEqual(soRows(designParts(['THAN_SAU'])), []);
});
