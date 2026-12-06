const { test } = require('node:test');
const assert   = require('node:assert/strict');
const http     = require('http');
const { createStatusServer } = require('../agent/status_server');

// Start a status server on a free port with recording fakes; request(...) talks to it
// with any headers, Host included.
async function statusServer(saveConfig) {
    const calls = { saved: [], opened: 0 };
    const server = createStatusServer({
        port: 0,
        status: () => ({ version: '1.0.0', configured: true, connected: true }),
        saveConfig: (text) => { calls.saved.push(text); return saveConfig ? saveConfig(text) : null; },
        openFolder: () => { calls.opened += 1; }
    });
    const port = await server.listen();
    const request = (method, route, { headers = {}, body } = {}) => new Promise((resolve, reject) => {
        const req = http.request({ host: '127.0.0.1', port, method, path: route,
                                   headers: Object.assign({ Host: '127.0.0.1:' + port }, headers) }, (res) => {
            let text = '';
            res.setEncoding('utf8');
            res.on('data', (c) => { text += c; });
            res.on('end', () => resolve({ status: res.statusCode, type: res.headers['content-type'], text }));
        });
        req.on('error', reject);
        req.end(body);
    });
    const json = { 'Content-Type': 'application/json' };
    return { port, calls, request, json, close: server.close };
}

test('serves the page and the status as JSON', async () => {
    const s = await statusServer();
    try {
        const page = await s.request('GET', '/');
        assert.equal(page.status, 200);
        assert.match(page.type, /text\/html/);
        assert.match(page.text, /MK Agent/);

        const status = await s.request('GET', '/status');
        assert.deepEqual(JSON.parse(status.text), { version: '1.0.0', configured: true, connected: true });
        assert.equal((await s.request('GET', '/nope')).status, 404);
    } finally { await s.close(); }
});

test('saves the pasted config, or answers why not', async () => {
    const s = await statusServer((text) => (text === 'bad' ? 'Thiếu mã của máy ("token").' : null));
    try {
        const ok = await s.request('POST', '/config', { headers: s.json, body: JSON.stringify({ text: '{"url":"x"}' }) });
        assert.equal(ok.status, 200);
        assert.deepEqual(s.calls.saved, ['{"url":"x"}']);

        const bad = await s.request('POST', '/config', { headers: s.json, body: JSON.stringify({ text: 'bad' }) });
        assert.equal(bad.status, 400);
        assert.deepEqual(JSON.parse(bad.text), { error: 'Thiếu mã của máy ("token").' });
    } finally { await s.close(); }
});

test('opens the output folder', async () => {
    const s = await statusServer();
    try {
        const res = await s.request('POST', '/open-folder', { headers: Object.assign({ Origin: 'http://localhost:' + s.port }, s.json),
                                                             body: '{}' });
        assert.equal(res.status, 204);
        assert.equal(s.calls.opened, 1);
    } finally { await s.close(); }
});

test('only this PC\'s own page may use it', async () => {
    const s = await statusServer();
    try {
        const body = JSON.stringify({ text: '{}' });
        // A site that rebinds its name to 127.0.0.1 still sends its own Host.
        assert.equal((await s.request('GET', '/status', { headers: { Host: 'evil.example:' + s.port } })).status, 403);
        // Another page's POST: its Origin, or a non-JSON form post (no CORS preflight).
        assert.equal((await s.request('POST', '/config', { headers: Object.assign({ Origin: 'https://evil.example' }, s.json), body })).status, 403);
        assert.equal((await s.request('POST', '/config', { headers: { 'Content-Type': 'text/plain' }, body })).status, 415);
        assert.equal((await s.request('POST', '/config', { headers: s.json, body: '{oops' })).status, 400);
        assert.deepEqual(s.calls.saved, []);
    } finally { await s.close(); }
});

test('a second server on the same port fails with EADDRINUSE', async () => {
    const s = await statusServer();
    try {
        const second = createStatusServer({ port: s.port, status: () => ({}), saveConfig: () => null, openFolder: () => {} });
        await assert.rejects(second.listen(), { code: 'EADDRINUSE' });
    } finally { await s.close(); }
});
