'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { utf16, readEscape, readString, readValue, parseTextDocument } = require('../../src/readers/text_document');

test('parseTextDocument: top-level pairs of dictionaries, arrays, numbers, names, booleans and strings', () => {
    const tree = parseTextDocument(Buffer.from(' /98 << /0 9 >> /0 << /1 [ 1 2.5 -3 ] /2 (abc) /3 /Name /4 true /5 false /6 [ ] /7 << >> >>', 'latin1'));
    assert.deepEqual(tree, { 98: { 0: 9 }, 0: { 1: [1, 2.5, -3], 2: 'abc', 3: '/Name', 4: true, 5: false, 6: [], 7: {} } });
});

test('strings marked FE FF are UTF-16', () => {
    assert.equal(utf16('\xfe\xff\x01\x10\x1e\xa0'), 'ĐẠ');
    assert.deepEqual(parseTextDocument(Buffer.from('/0 (\xfe\xff\x00A\x01\x10)', 'latin1')), { 0: 'AĐ' });
});

test('readString: nested parentheses, escapes, octal and line continuations', () => {
    assert.deepEqual(readString('(a(b)c) rest', 0), ['a(b)c', 7]);
    assert.equal(readString('(\\(x\\)\\\\)', 0)[0], '(x)\\');
    assert.equal(readString('(\\n\\r\\t\\b\\f\\q)', 0)[0], '\n\r\t\b\fq');
    assert.equal(readString('(\\101\\7)', 0)[0], 'A\x07');
    assert.equal(readString('(ab\\\r\ncd\\\ne\\\rf)', 0)[0], 'abcdef');
});

test('readEscape: what the escape stands for and how many characters it used', () => {
    assert.deepEqual(readEscape('x\n', 1), ['', 1]);
    assert.deepEqual(readEscape('x\r\n', 1), ['', 2]);
    assert.deepEqual(readEscape('x012', 1), ['\n', 3]);
    assert.deepEqual(readEscape('xn', 1), ['\n', 1]);
});

test('malformed documents are errors that say where', () => {
    assert.throws(() => readString('(open', 0), /chuỗi không có dấu đóng/);
    assert.throws(() => parseTextDocument(Buffer.from('/0 << /1 2', 'latin1')), /hết dữ liệu giữa chừng/);
    assert.throws(() => parseTextDocument(Buffer.from('5 6', 'latin1')), /khoá không hợp lệ tại 0/);
    assert.throws(() => readValue('<x', 0), /không hiểu "<x" tại 0/);
    assert.throws(() => readValue('abc', 0), /không hiểu "abc"/);
});
