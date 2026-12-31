'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makeHostEnv } = require('../helpers/host_env');
const { illustrator, makeDoc, readColor } = require('../helpers/fake_doc');

test('markCompensated adds one white swatch that isCompensated finds', () => {
    const doc = makeDoc([]), env = makeHostEnv(illustrator(doc));
    assert.equal(env.isCompensated(doc), false);
    env.markCompensated(doc);
    env.markCompensated(doc);
    assert.equal(env.isCompensated(doc), true);
    assert.deepEqual(doc.swatches.slice(1).map(s => [s.name, readColor(s.color)]), [['DA BU MAU', [0, 0, 0, 0]]]);
});
