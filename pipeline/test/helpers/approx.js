'use strict';
const assert = require('node:assert/strict');

// Deep equality with numbers compared to within `eps`.
function assertClose(actual, expected, eps = 1e-9, where = 'value') {
    if (typeof expected === 'number') {
        assert.ok(Math.abs(actual - expected) <= eps, `${where}: ${actual} is not within ${eps} of ${expected}`);
        return;
    }
    if (expected === null || typeof expected !== 'object') {
        assert.equal(actual, expected, where);
        return;
    }
    assert.equal(typeof actual, 'object', `${where}: expected an object`);
    assert.deepEqual(Object.keys(actual).sort(), Object.keys(expected).sort(), `${where}: keys differ`);
    for (const k of Object.keys(expected)) assertClose(actual[k], expected[k], eps, `${where}.${k}`);
}

module.exports = { assertClose };
