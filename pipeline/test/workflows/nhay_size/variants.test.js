'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chooseStyle, chooseVariants, variantsOf } = require('../../../src/workflows/nhay_size/variants');

test('chooseStyle defaults to the first style, or null when there is none', () => {
    assert.equal(chooseStyle('TAY', ['BO', 'DAIBO'], undefined), 'BO');
    assert.equal(chooseStyle('SAU', [], undefined), null);
});

test('chooseStyle takes a requested style that exists', () => {
    assert.equal(chooseStyle('TAY', ['BO', 'DAIBO'], 'DAIBO'), 'DAIBO');
});

test('chooseStyle refuses a style the rập file does not have, in Vietnamese', () => {
    assert.throws(() => chooseStyle('TAY', ['BO'], 'X'), /Kiểu TAY=X không có trong file rập \(có: BO\)/);
    assert.throws(() => chooseStyle('SAU', [], 'X'), /\(có: không có\)/);
});

test('chooseVariants chooses per position', () => {
    assert.deepEqual(chooseVariants({ SAU: [], TAY: ['BO', 'DAIBO'] }, { TAY: 'DAIBO' }), { SAU: null, TAY: 'DAIBO' });
});

test('chooseVariants refuses an unknown position', () => {
    assert.throws(() => chooseVariants({ SAU: [] }, { CO: 'TRON' }), /Không có vị trí "CO" \(có: SAU\)/);
    assert.throws(() => chooseVariants({ SAU: [] }, { toString: 'x' }), /Không có vị trí "toString"/);
});

test('variantsOf defaults to the topmost style: the last one in the file', () => {
    const v = variantsOf(['S_TAY_BO', 'S_TAY_DAIBO', 'S_SAU'].values());
    assert.equal(v.TAY, 'DAIBO');
    assert.equal(v.SAU, null);
});

test('variantsOf passes the requested styles on', () => {
    assert.equal(variantsOf(['S_TAY_BO', 'S_TAY_DAIBO'], { TAY: 'BO' }).TAY, 'BO');
});
