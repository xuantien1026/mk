// What version 3.5 computed (recorded from its source, in the commits of
// pull request 14), which this version must match.
'use strict';

const crypto = require('node:crypto');
const assert = require('node:assert/strict');

const V35 = require('../fixtures/v35.json');

// The checksum the fixture keeps instead of a big table.
function checksum(value) {
    return crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

// Equal but for the last digits, which can differ between versions of Node.
function assertClose(actual, expected, tolerance = 1e-9) {
    assert.equal(actual.length, expected.length);
    expected.forEach((v, i) => assert.ok(Math.abs(actual[i] - v) <= tolerance, `${actual} is not ${expected}`));
}

module.exports = { V35, checksum, assertClose };
