'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makeHostEnv } = require('../../helpers/host_env');

test('hostInfo names the Illustrator version', () => {
    const { version, message } = makeHostEnv({ app: { version: '27.0' } }).hostInfo();
    assert.deepEqual([version, message], ['27.0', 'Đã kết nối Illustrator 27.0']);
});
