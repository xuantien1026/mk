// Matching Vietnamese words loosely: trimmed, lower case, without diacritics
// ("  Tên Trên Số " -> "ten tren so"), as the CSV headers are typed in many ways.
'use strict';

function foldAscii(s) {
    return s.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');
}

module.exports = { foldAscii };
