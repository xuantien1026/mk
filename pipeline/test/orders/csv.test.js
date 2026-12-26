'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parseCsv } = require('../../src/orders/csv');

test('rows and cells, \\n or \\r\\n line ends', () => {
    assert.deepEqual(parseCsv('a,b\r\nc,d\n'), [['a', 'b'], ['c', 'd'], ['']]);
});

test('quoted fields keep commas, line breaks and doubled quotes', () => {
    assert.deepEqual(parseCsv('"Doe, John","a\nb","say ""hi"""'), [['Doe, John', 'a\nb', 'say "hi"']]);
});

test('a leading BOM is dropped', () => {
    assert.deepEqual(parseCsv('﻿SIZE,SO'), [['SIZE', 'SO']]);
});

test('empty text is one empty cell', () => {
    assert.deepEqual(parseCsv(''), [['']]);
});
