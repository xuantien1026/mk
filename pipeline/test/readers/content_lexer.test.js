'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { isRegular, readRegular, readLiteral, readHex, skipInlineImage, tokenize } = require('../../src/readers/content_lexer');

test('isRegular and readRegular: a run up to whitespace or a delimiter', () => {
    assert.equal(isRegular('a'), true);
    assert.equal(isRegular('/'), false);
    assert.equal(isRegular(' '), false);
    assert.equal(isRegular(undefined), false);
    assert.deepEqual(readRegular('Tj(x)', 0), ['Tj', 2]);
});

test('readLiteral: nested parentheses, escapes, octal codes and line continuations', () => {
    assert.deepEqual(readLiteral('(a(b)c) x', 0), ['a(b)c', 7]);
    assert.deepEqual(readLiteral(String.raw`(\(\)\\\n\t\r\b\f\q)`, 0)[0], '()\\\n\t\r\b\fq');
    assert.deepEqual(readLiteral(String.raw`(\101\7)`, 0)[0], 'A\u0007');
    assert.equal(readLiteral('(a\\\nb\\\r\nc\\\rd)', 0)[0], 'abcd');
    assert.throws(() => readLiteral('(abc', 0), /Unterminated string/);
});

test('readHex: bytes from hex digits, spaces ignored, an odd digit padded', () => {
    assert.deepEqual(readHex('<41 42>x', 0), ['AB', 7]);
    assert.equal(readHex('<414>', 0)[0], 'A@');
    assert.throws(() => readHex('<41', 0), /Unterminated hex string/);
});

test('skipInlineImage: past the EI that ends the data, or to the end', () => {
    const s = 'ID \x00EIx\x01 EI Q';
    assert.equal(s.slice(skipInlineImage(s, 2)), ' Q');
    assert.equal(skipInlineImage('ID abc', 2), 6);
});

test('tokenize: numbers, names, strings, brackets, operators; comments and inline images skipped', () => {
    const t = tokenize('% note\n/F1 12 Tf [(a) -5 <42>] TJ << /MCID 0 >> BDC -.5 +3. BI /W 1 ID xx EI } Q');
    assert.deepEqual(t.map(x => x.type === 'op' ? x.value : x.type === 'number' || x.type === 'name' || x.type === 'string' ? x.value : x.type), [
        '/F1', 12, 'Tf', '[', 'a', -5, 'B', ']', 'TJ', '<<', '/MCID', 0, '>>', 'BDC', -0.5, 3, 'BI', '/W', 1, 'ID', 'Q'
    ]);
});
