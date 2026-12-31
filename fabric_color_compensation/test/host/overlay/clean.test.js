'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makeHostEnv } = require('../../helpers/host_env');
const { art } = require('../../helpers/fake_tracing');

const env = makeHostEnv();
const path = area => art('PathItem', { area });
const BOX = [0, 100, 100, 0];   // specks are under 4

test('cleanShape removes specks and pinholes', () => {
    const compound = art('CompoundPathItem', { pathItems: [path(900), path(-3), path(-5)] });
    const shape = art('GroupItem', { pageItems: [path(1), compound, path(50), path(2)] });
    env.cleanShape(shape, BOX);
    assert.deepEqual(shape.pageItems.map(i => i.area || i.pathItems.map(p => p.area)), [[900, -5], 50]);
});

test('cleanShape keeps the last path, and leaves a single path alone', () => {
    const shape = art('GroupItem', { pageItems: [path(1), path(2)] });
    env.cleanShape(shape, BOX);
    assert.equal(shape.pageItems.length, 1);
    env.cleanShape(path(1), BOX);
});
