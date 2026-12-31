'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makeHostEnv } = require('../helpers/host_env');

const encode = args => encodeURIComponent(JSON.stringify(args));
const decode = raw => JSON.parse(decodeURIComponent(raw));

test('encodeReply is ASCII, whatever the text', () => {
    const raw = makeHostEnv().encodeReply({ ok: true, value: 'Đỏ đô "1"' });
    assert.match(raw, /^[\x20-\x7e]*$/);
    assert.deepEqual(decode(raw), { ok: true, value: 'Đỏ đô "1"' });
});

test('runCommand passes the arguments and returns the value', () => {
    const reply = makeHostEnv().runCommand((name, n) => ({ name, n }), encode(['Xanh lơ', 2]));
    assert.deepEqual(decode(reply), { ok: true, value: { name: 'Xanh lơ', n: 2 } });
});

test('runCommand turns an error into a reply', () => {
    const reply = makeHostEnv().runCommand(() => { throw new Error('Hãy mở file'); }, encode([]));
    assert.deepEqual(decode(reply), { ok: false, error: 'Hãy mở file' });
});
