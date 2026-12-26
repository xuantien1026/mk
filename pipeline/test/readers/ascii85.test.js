'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { ascii85Decode } = require('../../src/readers/ascii85');
const { ascii85Encode } = require('../helpers/native_doc');

test('ascii85Decode: the classic "Man " group, whitespace ignored, "~>" ends it', () => {
    assert.equal(ascii85Decode('9jq\r\no^~>ignored').toString('latin1'), 'Man ');
});

test('ascii85Decode: "z" is four zero bytes; a short last group gives fewer bytes', () => {
    assert.deepEqual([...ascii85Decode('z')], [0, 0, 0, 0]);
    assert.equal(ascii85Decode('9jqo').toString('latin1'), 'Man');
});

test('ascii85Decode reverses the test encoder for every tail length, without "~>" too', () => {
    for (const text of ['', 'a', 'ab', 'abc', 'abcd', 'abcde', '\0\0\0\0x', 'Đ ~ ÿ']) {
        const bytes = Buffer.from(text, 'latin1');
        assert.deepEqual(ascii85Decode(ascii85Encode(bytes) + '~>'), bytes);
        assert.deepEqual(ascii85Decode(ascii85Encode(bytes)), bytes);
    }
});

test('ascii85Decode refuses characters outside the alphabet and a one-character tail', () => {
    assert.throws(() => ascii85Decode('9jqo{'), /ASCII85: ký tự không hợp lệ "\{"/);
    assert.throws(() => ascii85Decode('9jqo^9'), /ASCII85: dữ liệu bị cắt cụt/);
});
