'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { NO_TOKEN, UNAUTHORIZED, FAILED, BASE_URL, syncSet } = require('../../src/panel/net');
const { fakeFetch } = require('../helpers/fake_net');

test('syncSet needs a token before it ever calls fetch', async () => {
    const { fetchFn, calls } = fakeFetch();
    await assert.rejects(syncSet(fetchFn, null, 'Thun lạnh', []), { message: NO_TOKEN });
    assert.deepEqual(calls, []);
});

test('syncSet posts the entries and returns the parsed reply', async () => {
    const entries = [{ design_key: '0-100-100-0', fabric_key: '0-90-90-10', locked: false }];
    const { fetchFn, calls } = fakeFetch({
        'POST /api/shared_color_sets/Thun%20l%E1%BA%A1nh/sync': { status: 200, body: { entries } }
    });

    const result = await syncSet(fetchFn, 'pat_abc', 'Thun lạnh', entries);

    assert.deepEqual(result, { entries });
    assert.equal(calls[0].url, `${BASE_URL}/shared_color_sets/Thun%20l%E1%BA%A1nh/sync`);
    assert.deepEqual(JSON.parse(calls[0].options.body), { entries });
    assert.equal(calls[0].options.headers.Authorization, 'Bearer pat_abc');
});

test('a revoked/wrong token is its own message, not the generic failure', async () => {
    const { fetchFn } = fakeFetch({ 'POST /api/shared_color_sets/Thun/sync': { status: 401 } });
    await assert.rejects(syncSet(fetchFn, 'pat_bad', 'Thun', []), { message: UNAUTHORIZED });
});

test('any other failed response, or no network at all, gives the same message', async () => {
    const { fetchFn } = fakeFetch({ 'POST /api/shared_color_sets/Thun/sync': { status: 500 } });
    await assert.rejects(syncSet(fetchFn, 'pat_ok', 'Thun', []), { message: FAILED });

    const broken = fakeFetch({}, { broken: true });
    await assert.rejects(syncSet(broken.fetchFn, 'pat_ok', 'Thun', []), { message: FAILED });
});

// API_BASE_URL (see README.md) points a build at staging/local instead of production — read
// through process.env so a plain `npm test` run still sees it, and substituted away by
// esbuild's `define` at build time (src/build/build.js), not left as a runtime read.
test('BASE_URL follows API_BASE_URL when it is set', () => {
    const modulePath = require.resolve('../../src/panel/net');
    const original = process.env.API_BASE_URL;
    try {
        process.env.API_BASE_URL = 'http://localhost:3000/api';
        delete require.cache[modulePath];
        assert.equal(require('../../src/panel/net').BASE_URL, 'http://localhost:3000/api');
    } finally {
        if (original === undefined) delete process.env.API_BASE_URL; else process.env.API_BASE_URL = original;
        delete require.cache[modulePath];
    }
});
