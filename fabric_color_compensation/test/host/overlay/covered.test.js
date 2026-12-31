'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makeHostEnv } = require('../../helpers/host_env');
const { item, group } = require('../../helpers/fake_doc');

const env = makeHostEnv();

test('isCovered finds an overlay with the same centre in the same group', () => {
    const covered = item('RasterItem'), other = item('RasterItem', { geometricBounds: [50, 10, 60, 0] });
    group([covered, other, item('GroupItem', { name: env.OVERLAY_NAME, geometricBounds: [0, 11, 10, -1] })]);
    assert.deepEqual([env.isCovered(covered), env.isCovered(other)], [true, false]);
});

test('an item that cannot be measured is not covered', () => {
    assert.equal(env.isCovered(item('PluginItem')), false);
});
