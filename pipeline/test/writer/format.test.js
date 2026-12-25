'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { num, op } = require('../../src/writer/format');

test('num writes integers and decimals compactly', () => {
    assert.deepEqual([0, 10, 100, 1234.5, -2.25, 0.1].map(num), ['0', '10', '100', '1234.5', '-2.25', '0.1']);
});

test('num rounds to 6 decimals and never writes -0 or an exponent', () => {
    assert.equal(num(1 / 3), '0.333333');
    assert.equal(num(-0.0000001), '0');
    assert.equal(num(-0), '0');
    assert.equal(num(1e-7), '0');
    assert.equal(num(123456789.123), '123456789.123');
});

test('num refuses values a PDF cannot hold', () => {
    assert.throws(() => num(NaN), /Cannot write NaN/);
    assert.throws(() => num(Infinity), /Cannot write Infinity/);
});

test('op writes numbers then the operator', () => {
    assert.equal(op([1, 2.5], 'm'), '1 2.5 m');
    assert.equal(op([], 'h'), 'h');
});
