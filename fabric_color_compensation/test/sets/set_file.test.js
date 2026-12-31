'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { setFileName, writeSetFile, parseLine, readSetFile } = require('../../src/sets/set_file');
const { V35 } = require('../helpers/v35');

const { text, parsed, refused } = V35.backup;

test('setFileName', () => {
    assert.equal(setFileName('Thun lạnh'), 'Bu mau Thun lạnh.txt');
});

test('writeSetFile writes the file 3.5 writes', () => {
    assert.equal(writeSetFile(parsed.name, parsed.pairs), text);
});

test('readSetFile reads a file from 3.5, with or without a byte order mark', () => {
    for (const start of ['', '\uFEFF']) assert.deepEqual(readSetFile(start + text), { name: parsed.name, pairs: parsed.pairs });
});

test('readSetFile accepts a file without a name', () => {
    assert.equal(readSetFile(text.replace(/T .*\r\n/, '')).name, '');
});

test('parseLine skips lines that are not values', () => {
    assert.deepEqual(parseLine('B 1 2.5 3 4'), { kind: 'B', values: [1, 2.5, 3, 4] });
    for (const line of ['', 'T a b', 'constructor 1']) assert.equal(parseLine(line), null, line);
});

test('readSetFile refuses what 3.5 refuses, and a file without pairs', () => {
    for (const [content, expected] of refused) assert.equal(readSetFile(content), expected);
    assert.equal(readSetFile(text.replace(/^P .*\r\n/gm, '')), null);
    assert.equal(readSetFile(text.replace('BUMAU1', 'BUMAU9')), null);
    assert.equal(readSetFile(text.replace(/^P .*/m, 'P 1 2 3')), null);
});
