const { test } = require('node:test');
const assert   = require('node:assert/strict');
const fs       = require('fs');
const os       = require('os');
const path     = require('path');
const http     = require('http');
const { createAgent, bridgeError, outputPathFor } = require('../agent/agent');

// A fake printop: answers the agent API from queue (claims, in order: a job or null
// for 204) and records every request it gets.
async function fakePrintop(queue) {
    const requests = [];
    const server = http.createServer((req, res) => {
        let body = '';
        req.on('data', (c) => { body += c; });
        req.on('end', () => {
            requests.push({ method: req.method, url: req.url, auth: req.headers.authorization,
                            body: body ? JSON.parse(body) : null });
            if (req.url === '/agent/jobs/claim') {
                const job = queue.shift();
                if (!job) { res.writeHead(204); return res.end(); }
                res.writeHead(200, { 'Content-Type': 'application/json' });
                return res.end(JSON.stringify(job));
            }
            if (req.headers.authorization !== 'Bearer secret') { res.writeHead(401); return res.end(); }
            res.writeHead(req.method === 'PATCH' ? 200 : 204, { 'Content-Type': 'application/json' });
            res.end(req.method === 'PATCH' ? '{"status":"ok"}' : '');
        });
    });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    return { url: 'http://127.0.0.1:' + server.address().port, requests, close: () => server.close() };
}

function tmp() {
    return fs.mkdtempSync(path.join(os.tmpdir(), 'mk_agent_test_'));
}

const JOB = { id: 7, kind: 'named', form: 'NỮ', variant: '1', layout: 'optimized', timeLimit: 30,
              shirtsFirst: true, bySize: false, ignoreMissingSo: null, orderCode: 'MK1026000',
              csv: 'STT,Tên trên số,Số\n1,A,1\n' };

test('pollOnce is idle when printop has no job for this PC', async () => {
    const printop = await fakePrintop([]);
    try {
        const agent = createAgent({ url: printop.url + '/', token: 'secret', runBridge: () => assert.fail('ran') });
        assert.equal(await agent.pollOnce(), false);
        assert.deepEqual(printop.requests.map((r) => r.method + ' ' + r.url), ['POST /agent/jobs/claim']);
        assert.equal(printop.requests[0].auth, 'Bearer secret');
    } finally { printop.close(); }
});

test('runs a claimed job through the bridge and reports run_job.jsx\'s result', async () => {
    const printop = await fakePrintop([JOB]);
    const tmpDir = tmp(), outputDir = path.join(tmp(), 'MK');
    let seen;
    try {
        const agent = createAgent({
            url: printop.url, token: 'secret', tmpDir, outputDir, now: () => new Date(2026, 11, 5, 9, 3, 7),
            runBridge: async (dir) => {
                seen = { job: JSON.parse(fs.readFileSync(path.join(dir, 'job.json'), 'utf8')),
                         csv: fs.readFileSync(path.join(dir, 'print_command.csv'), 'utf8') };
                fs.writeFileSync(path.join(dir, 'result.json'), JSON.stringify({ ok: true, sheets: 2 }));
                return { code: 0, stdout: 'version=27.1.1\r\n', stderr: '' };
            }
        });

        assert.equal(await agent.pollOnce(), true);

        assert.deepEqual(seen.job, { kind: 'named', form: 'NỮ', variant: '1', layout: 'optimized', timeLimit: 30,
            shirtsFirst: true, bySize: false, ignoreMissingSo: null,
            outputPath: path.join(outputDir, 'MK1026000_20261205-090307.ai') });
        assert.equal(seen.csv, JOB.csv);
        assert.ok(fs.existsSync(outputDir));
        const report = printop.requests.at(-1);
        assert.equal(report.method + ' ' + report.url, 'PATCH /agent/jobs/7');
        assert.deepEqual(report.body, { result: { ok: true, sheets: 2 } });
        assert.deepEqual(fs.readdirSync(tmpDir), [], 'the job folder is removed');

        await agent.heartbeat();
        assert.deepEqual(printop.requests.at(-1).body, { agentVersion: '1.0.0', illustratorVersion: '27.1.1' });
    } finally { printop.close(); }
});

test('reports a run that left no result.json by the bridge\'s exit code', async () => {
    const printop = await fakePrintop([JOB]);
    try {
        const agent = createAgent({ url: printop.url, token: 'secret', tmpDir: tmp(), outputDir: tmp(),
                                    runBridge: async () => ({ code: 4, stdout: '', stderr: '' }) });
        await agent.pollOnce();
        assert.deepEqual(printop.requests.at(-1).body, { error: bridgeError(4) });
        assert.match(bridgeError(4), /đang bận/);
    } finally { printop.close(); }
});

test('reports a failure on the PC itself, such as a bridge that throws', async () => {
    const printop = await fakePrintop([JOB]);
    try {
        const agent = createAgent({ url: printop.url, token: 'secret', tmpDir: tmp(), outputDir: tmp(),
                                    runBridge: async () => { throw new Error('boom'); } });
        await agent.pollOnce();
        assert.deepEqual(printop.requests.at(-1).body, { error: 'Lỗi trên máy: boom' });
    } finally { printop.close(); }
});

test('relays progress.json to printop each time it changes while the job runs', async () => {
    const printop = await fakePrintop([JOB]);
    try {
        const agent = createAgent({
            url: printop.url, token: 'secret', tmpDir: tmp(), outputDir: tmp(), progressMs: 10,
            runBridge: async (dir) => {
                const wait = (ms) => new Promise((r) => setTimeout(r, ms));
                fs.writeFileSync(path.join(dir, 'progress.json'), '{"stage":"building"}');
                await wait(60);
                fs.writeFileSync(path.join(dir, 'progress.json'), '{"stage":"nesting","elapsed":1000}');
                await wait(60);
                fs.writeFileSync(path.join(dir, 'result.json'), '{"ok":true}');
                return { code: 0, stdout: '', stderr: '' };
            }
        });
        await agent.pollOnce();
        const progress = printop.requests.filter((r) => r.body && r.body.progress).map((r) => r.body.progress);
        assert.deepEqual(progress, [{ stage: 'building' }, { stage: 'nesting', elapsed: 1000 }]);
    } finally { printop.close(); }
});

test('a token printop refuses stops with a readable error', async () => {
    const printop = await fakePrintop([]);
    try {
        const agent = createAgent({ url: printop.url, token: 'old' });
        await assert.rejects(agent.heartbeat(), /tạo mã mới/);
    } finally { printop.close(); }
});

test('start heartbeats and polls until stopped', async () => {
    const printop = await fakePrintop([]);
    try {
        const agent = createAgent({ url: printop.url, token: 'secret', pollMs: 5, heartbeatMs: 1000 });
        const running = agent.start();
        await new Promise((r) => setTimeout(r, 40));
        agent.stop();
        await running;
        const urls = printop.requests.map((r) => r.url);
        assert.ok(urls.includes('/agent/heartbeat'));
        assert.ok(urls.filter((u) => u === '/agent/jobs/claim').length >= 2);
    } finally { printop.close(); }
});

test('an option left undefined (e.g. no outputDir in config.json) keeps its default', async () => {
    const printop = await fakePrintop([JOB]);
    let outputPath;
    try {
        const agent = createAgent({ url: printop.url, token: 'secret', tmpDir: tmp(), outputDir: undefined,
            runBridge: async (dir) => {
                outputPath = JSON.parse(fs.readFileSync(path.join(dir, 'job.json'), 'utf8')).outputPath;
                return { code: 0, stdout: '', stderr: '' };
            } });
        await agent.pollOnce();
        assert.equal(path.dirname(outputPath), path.join(os.homedir(), 'Documents', 'MK'));
    } finally { printop.close(); }
});

test('bridgeError explains each exit code, with stderr\'s first line otherwise', () => {
    assert.match(bridgeError(3), /chưa mở/);
    assert.equal(bridgeError(5, 'Class not registered\r\nmore'), 'Không chạy được Illustrator: Class not registered.');
    assert.equal(bridgeError(1, ''), 'Không chạy được Illustrator (mã 1).');
});

test('outputPathFor names the page after the order, or the job without one', () => {
    const d = new Date(2026, 0, 2, 3, 4, 5);
    assert.equal(outputPathFor({ id: 3, orderCode: 'MK 1/2' }, 'C:\\MK', d), path.join('C:\\MK', 'MK_1_2_20260102-030405.ai'));
    assert.equal(outputPathFor({ id: 3 }, 'C:\\MK', d), path.join('C:\\MK', 'job3_20260102-030405.ai'));
});
