'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { foldAscii } = require('../../src/orders/fold');

test('trims, lowers and strips Vietnamese diacritics', () => {
    assert.equal(foldAscii('  Tên Trên Số '), 'ten tren so');
    assert.equal(foldAscii('SỐ LƯỢNG'), 'so luong');
    assert.equal(foldAscii('Mẫu'), 'mau');
    assert.equal(foldAscii('NỮ'), 'nu');
});

test('đ and Đ become d', () => {
    assert.equal(foldAscii('Đỗ Đình'), 'do dinh');
});

test('every Vietnamese vowel folds to its base letter', () => {
    assert.equal(foldAscii('àáạảãâầấậẩẫăằắặẳẵ èéẹẻẽêềếệểễ ìíịỉĩ òóọỏõôồốộổỗơờớợởỡ ùúụủũưừứựửữ ỳýỵỷỹ'),
        'aaaaaaaaaaaaaaaaa eeeeeeeeeee iiiii ooooooooooooooooo uuuuuuuuuuu yyyyy');
});
