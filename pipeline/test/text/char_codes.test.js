'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { winAnsiChar, utf16, parseToUnicode, codesOf, decodeText } = require('../../src/text/char_codes');

test('winAnsiChar: Latin-1, except the 0x80-0x9F block (undefined codes give nothing)', () => {
    assert.deepEqual([winAnsiChar(0x41), winAnsiChar(0xe0), winAnsiChar(0x80), winAnsiChar(0x93), winAnsiChar(0x81)], ['A', 'à', '€', '“', '']);
});

test('utf16 reads UTF-16BE hex, surrogate pairs included', () => {
    assert.equal(utf16('00411EA0'), 'AẠ');
    assert.equal(utf16('D83DDE00'), '😀');
});

test('parseToUnicode: bfchar entries, and bfrange entries as a run or a list', () => {
    const map = parseToUnicode(`2 beginbfchar <03> <0041> <0004> <00410042> endbfchar
        2 beginbfrange <0010> <0012> <00E0> <0020> <0021> [<0062> <0063>] endbfrange`);
    assert.deepEqual([...map], [[3, 'A'], [4, 'AB'], [16, 'à'], [17, 'á'], [18, 'â'], [32, 'b'], [33, 'c']]);
});

test('codesOf: one byte per code, or two (big-endian); a stray last byte dropped', () => {
    assert.deepEqual(codesOf('AB', false), [65, 66]);
    assert.deepEqual(codesOf('\u0001\u0002\u0003', true), [0x0102]);
});

test('decodeText: through ToUnicode (unknown codes dropped) or WinAnsi', () => {
    assert.equal(decodeText('\u0000\u0003\u0000\u0009', { twoByte: true, toUnicode: new Map([[3, 'Ầ']]) }), 'Ầ');
    assert.equal(decodeText('A\u0093', { twoByte: false, toUnicode: null }), 'A“');
});
