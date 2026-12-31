// Comparing values made inside a host environment, whose arrays and objects are of
// another realm.
'use strict';

const assert = require('node:assert/strict');

const plain = value => JSON.parse(JSON.stringify(value));

function assertSame(actual, expected, message) {
    assert.deepEqual(plain(actual), plain(expected), message);
}

module.exports = { assertSame };
