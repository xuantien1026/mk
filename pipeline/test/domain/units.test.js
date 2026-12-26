'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { PT_PER_MM, mm, toMm } = require('../../src/domain/units');

test('millimetres and points, as lib/config.jsx', () => {
    assert.equal(PT_PER_MM, 2.83465);
    assert.equal(mm(10), 28.3465);
    assert.equal(toMm(28.3465), 10);
});
