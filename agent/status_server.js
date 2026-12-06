// The agent's status page, on http://127.0.0.1:<port> only (see agent.js):
//
//   GET  /             status.html, which polls /status
//   GET  /status       status() as JSON — never the token
//   POST /config       { text } pasted from printop's Tài khoản page → saveConfig(text),
//                      which returns null or a message for staff (400)
//   POST /open-folder  openFolder(): the folder pages are saved to, in Explorer
//
// Only this PC's browser may use it: a Host other than 127.0.0.1/localhost:<port> is
// refused (a site rebinding its own name to 127.0.0.1), and so is a POST that isn't
// JSON or comes from another page's Origin — a cross-site JSON POST needs a CORS
// preflight this server never grants.

'use strict';

const fs = require('fs');
const http = require('http');
const path = require('path');

const PAGE = path.join(__dirname, 'status.html');
const MAX_BODY = 64 * 1024;

function createStatusServer({ port, status, saveConfig, openFolder }) {
    let hosts = []; // set once listening (port 0 in tests picks one)

    function send(res, code, body, type) {
        res.writeHead(code, { 'Content-Type': type || 'application/json; charset=utf-8', 'Cache-Control': 'no-store',
                              'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY' });
        res.end(body === undefined ? '' : (typeof body === 'string' ? body : JSON.stringify(body)));
    }

    function readBody(req) {
        return new Promise((resolve, reject) => {
            let body = '';
            req.setEncoding('utf8');
            req.on('data', (chunk) => {
                body += chunk;
                if (body.length > MAX_BODY) { reject(new Error('too large')); req.destroy(); }
            });
            req.on('end', () => resolve(body));
            req.on('error', reject);
        });
    }

    async function handle(req, res) {
        if (!hosts.includes(req.headers.host)) return send(res, 403, { error: 'forbidden' });
        const route = req.url.split('?')[0];

        if (req.method === 'GET' && route === '/') {
            return send(res, 200, fs.readFileSync(PAGE, 'utf8'), 'text/html; charset=utf-8');
        }
        if (req.method === 'GET' && route === '/status') return send(res, 200, status());
        if (req.method !== 'POST' || (route !== '/config' && route !== '/open-folder')) {
            return send(res, 404, { error: 'not found' });
        }

        const origin = req.headers.origin;
        if (origin && !hosts.some((h) => origin === 'http://' + h)) return send(res, 403, { error: 'forbidden' });
        if (!/^application\/json\b/.test(req.headers['content-type'] || '')) return send(res, 415, { error: 'JSON only' });

        let body;
        try { body = JSON.parse((await readBody(req)) || '{}'); } catch (e) { return send(res, 400, { error: 'bad request' }); }

        if (route === '/config') {
            const error = await saveConfig(body && body.text);
            return error ? send(res, 400, { error: error }) : send(res, 200, { ok: true });
        }
        await openFolder();
        return send(res, 204);
    }

    const server = http.createServer((req, res) => {
        handle(req, res).catch((e) => { if (!res.headersSent) send(res, 500, { error: e.message }); });
    });

    return {
        server,
        // Resolves once listening on 127.0.0.1:port; rejects with EADDRINUSE when
        // another agent already is.
        listen: () => new Promise((resolve, reject) => {
            server.once('error', reject);
            server.listen(port, '127.0.0.1', () => {
                server.off('error', reject);
                const actual = server.address().port;
                hosts = ['127.0.0.1:' + actual, 'localhost:' + actual];
                resolve(actual);
            });
        }),
        close: () => new Promise((resolve) => server.close(resolve))
    };
}

module.exports = { createStatusServer };
