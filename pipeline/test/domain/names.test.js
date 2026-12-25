'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { SIZES, PART, SO_VECTOR, POSITION } = require('../../src/domain/names');

test('the size list matches lib/config.jsx', () => {
    assert.deepEqual(SIZES.slice(0, 2), ['1 KID', '3 KID']);
    assert.equal(SIZES.length, 18);
    assert.equal(SIZES.at(-1), '6XL');
});

test('the name tables cannot be changed by accident', () => {
    for (const t of [SIZES, PART, SO_VECTOR, POSITION]) assert.ok(Object.isFrozen(t));
});
