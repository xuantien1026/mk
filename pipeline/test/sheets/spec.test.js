'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { assertClose } = require('../helpers/approx');
const { mm } = require('../../src/domain/units');
const { SHEET_SPEC, checkFits } = require('../../src/sheets/spec');

const CM = mm(10);

test('SHEET_SPEC: 159 × 500 cm sheets, parts 4 mm apart', () => {
    assert.ok(Object.isFrozen(SHEET_SPEC));
    assertClose(SHEET_SPEC, { width: 159 * CM, height: 500 * CM, gap: mm(4) });
});

test('checkFits accepts a block as big as the sheet', () => {
    checkFits({ w: 159 * CM, h: 500 * CM }, 'ok');
});

test('checkFits refuses a block wider or taller than the sheet, with its label and size', () => {
    assert.throws(() => checkFits({ w: 160 * CM, h: 10 * CM }, 'Áo size M'), /^Error: Áo size M \(160cm × 10cm\) không vừa tấm in 159cm × 500cm\.$/);
    assert.throws(() => checkFits({ w: 10 * CM, h: 501 * CM }, 'x'), /x \(10cm × 501cm\)/);
    assert.throws(() => checkFits({ w: 11, h: 1 }, 'y', { width: 10, height: 10 }), /y/);
});
