'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { garmentOf, requireGarment } = require('../../src/domain/garment');

test('shirt body without sleeves', () => {
    assert.deepEqual(garmentOf(['THAN_TRUOC', 'THAN_SAU', 'TAY_TRAI']),
        { hasShirt: true, hasSleeves: false, has2Pant: false, has4Pant: false });
});

test('shirt with sleeves and two-piece pants', () => {
    assert.deepEqual(garmentOf(['THAN_TRUOC', 'THAN_SAU', 'TAY_TRAI', 'TAY_PHAI', 'QUAN_TRAI', 'QUAN_PHAI']),
        { hasShirt: true, hasSleeves: true, has2Pant: true, has4Pant: false });
});

test('sleeves without a body do not count', () => {
    assert.equal(garmentOf(['TAY_TRAI', 'TAY_PHAI']).hasSleeves, false);
});

test('four-piece pants win over two-piece pants', () => {
    const g = garmentOf(['QUAN_TRAI', 'QUAN_PHAI', 'QUAN_TRAI1', 'QUAN_TRAI2', 'QUAN_PHAI1', 'QUAN_PHAI2']);
    assert.deepEqual([g.has2Pant, g.has4Pant], [false, true]);
});

test('requireGarment returns the garment when there is one', () => {
    assert.equal(requireGarment(['QUAN_TRAI', 'QUAN_PHAI']).has2Pant, true);
});

test('requireGarment explains what is missing', () => {
    assert.throws(() => requireGarment(['THAN_TRUOC', 'QUAN_TRAI']), /không có nhóm thân áo/);
});
