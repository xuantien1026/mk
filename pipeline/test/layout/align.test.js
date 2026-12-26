'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { alignOffset } = require('../../src/layout/align');

test('start alignments leave no offset', () => {
    assert.equal(alignOffset(2, 10, 'left'), 0);
    assert.equal(alignOffset(2, 10, 'top'), 0);
});

test('center splits the free space', () => {
    assert.equal(alignOffset(2, 10, 'center'), 4);
});

test('end alignments take all the free space', () => {
    assert.equal(alignOffset(2, 10, 'right'), 8);
    assert.equal(alignOffset(2, 10, 'bottom'), 8);
});

test('an unknown alignment is an error', () => {
    assert.throws(() => alignOffset(2, 10, 'middle'), /Unknown alignment "middle"/);
});
