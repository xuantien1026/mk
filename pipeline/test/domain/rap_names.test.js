'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { sizePrefix, parseShapeName, discoverVariants, shapeName } = require('../../src/domain/rap_names');

test('sizePrefix writes spaces as underscores', () => {
    assert.equal(sizePrefix('XL'), 'XL');
    assert.equal(sizePrefix('11 KID'), '11_KID');
});

test('parseShapeName splits size, position and style', () => {
    assert.deepEqual(parseShapeName('XL_TAY_BO'), { size: 'XL', position: 'TAY', style: 'BO' });
});

test('parseShapeName: a style may contain underscores', () => {
    assert.deepEqual(parseShapeName('M_QUAN_DAI_ROI'), { size: 'M', position: 'QUAN', style: 'DAI_ROI' });
});

test('parseShapeName: no style', () => {
    assert.deepEqual(parseShapeName('L_SAU'), { size: 'L', position: 'SAU', style: null });
});

test('parseShapeName reads kid sizes written as {n}_KID', () => {
    assert.deepEqual(parseShapeName('1_KID_SAU'), { size: '1 KID', position: 'SAU', style: null });
    assert.deepEqual(parseShapeName('13_KID_QUAN1_THUONG'), { size: '13 KID', position: 'QUAN1', style: 'THUONG' });
});

test('parseShapeName rejects kid sizes without KID', () => {
    assert.equal(parseShapeName('1_SAU'), null);
    assert.equal(parseShapeName('11_QUAN1_THUONG'), null);
});

test('parseShapeName does not confuse sizes that share letters', () => {
    assert.equal(parseShapeName('XS_SAU').size, 'XS');
    assert.equal(parseShapeName('11_KID_SAU').size, '11 KID');
    assert.equal(parseShapeName('2XL_SAU').size, '2XL');
});

test('parseShapeName rejects unknown sizes and positions', () => {
    assert.equal(parseShapeName('7XL_SAU'), null);
    assert.equal(parseShapeName('XL_MU'), null);
    assert.equal(parseShapeName('Layer 1'), null);
});

test('discoverVariants lists each style once per position, in order', () => {
    const v = discoverVariants(['S_TAY_BO', 'M_TAY_BO', 'S_TAY_DAIBO', 'S_TRUOC_TIM', 'S_SAU', 'junk', '1_KID_QUAN1_THUONG']);
    assert.deepEqual(v, { SAU: [], TRUOC: ['TIM'], TAY: ['BO', 'DAIBO'], QUAN: [], QUAN1: ['THUONG'], QUAN2: [] });
});

test('shapeName with and without a style', () => {
    assert.equal(shapeName('S', 'TAY', 'BO'), 'S_TAY_BO');
    assert.equal(shapeName('1 KID', 'SAU', null), '1_KID_SAU');
});
