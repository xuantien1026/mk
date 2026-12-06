const { test } = require('node:test');
const assert   = require('node:assert/strict');
const fs       = require('fs');
const os       = require('os');
const path     = require('path');
const http     = require('http');
const { createAgent, bridgeError, outputPathFor, parseConfig } = require('../agent/agent');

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

test("status() follows printop's answers and the jobs run, for the status page", async () => {
    const printop = await fakePrintop([JOB, Object.assign({}, JOB, { id: 8 })]);
    let during;
    let runs = 0;
    const outputDir = tmp();
    try {
        const agent = createAgent({
            url: printop.url, token: 'secret', tmpDir: tmp(), outputDir, progressMs: 5,
            runBridge: async (dir) => {
                runs += 1;
                if (runs === 2) return { code: 3, stdout: '', stderr: '' }; // the second job: Illustrator closed
                fs.writeFileSync(path.join(dir, 'progress.json'), '{"stage":"building"}');
                await new Promise((r) => setTimeout(r, 40));
                during = agent.status().current;
                fs.writeFileSync(path.join(dir, 'result.json'), '{"ok":true,"sheets":5,"outputPath":"D:/MK/a.ai"}');
                return { code: 0, stdout: '', stderr: '' };
            }
        });
        assert.equal(agent.status().connected, null);
        assert.deepEqual(agent.status().recent, []);

        await agent.pollOnce();
        assert.equal(during.id, 7);
        assert.equal(during.orderCode, 'MK1026000');
        assert.deepEqual(during.progress, { stage: 'building' });
        await agent.pollOnce();

        const s = agent.status();
        assert.equal(s.connected, true);
        assert.equal(s.problem, null);
        assert.equal(s.current, null);
        assert.equal(s.outputDir, outputDir);
        assert.deepEqual(s.recent.map((j) => [j.id, j.ok, j.sheets, j.outputPath, j.error]), [
            [8, false, null, null, bridgeError(3)],
            [7, true, 5, 'D:/MK/a.ai', null]
        ]);
    } finally { printop.close(); }
});

test("status() says why printop isn't answering, never the token", async () => {
    const printop = await fakePrintop([]);
    const agent = createAgent({ url: printop.url, token: 'old' });
    try {
        await assert.rejects(agent.heartbeat());
        assert.equal(agent.status().connected, false);
        assert.match(agent.status().problem, /tạo mã mới/);
        assert.doesNotMatch(JSON.stringify(agent.status()), /old/);
    } finally { printop.close(); }

    await assert.rejects(agent.heartbeat()); // printop gone
    assert.equal(agent.status().connected, false);
    assert.match(agent.status().problem, /^Không kết nối được printop: /);
});

test('while printop is unreachable, start logs why once, then when it answers again', async () => {
    const printop = await fakePrintop([]);
    const url = printop.url;
    printop.close();
    const lines = [];
    const agent = createAgent({ url, token: 'secret', pollMs: 5, heartbeatMs: 1000, log: (m) => lines.push(m) });
    const running = agent.start();
    await new Promise((r) => setTimeout(r, 60));
    agent.stop();
    await running;
    assert.equal(lines.length, 1, lines.join(' | '));
    assert.match(lines[0], /^Không kết nối được printop: ECONNREFUSED/);
});

test("parseConfig takes printop's pasted config, and says what is wrong with anything else", () => {
    assert.deepEqual(parseConfig('\uFEFF {\n "url": " https://printop.example ",\n "token": "abc"\n}\n'),
                     { config: { url: 'https://printop.example', token: 'abc' } });
    assert.equal(parseConfig('{"url":"http://x","token":"t","outputDir":"D:/MK"}').config.outputDir, 'D:/MK');
    assert.match(parseConfig('"url": "http://x"').error, /dấu \{ \}/);
    assert.match(parseConfig('[]').error, /dấu \{ \}/);
    assert.match(parseConfig('{"url":"printop","token":"t"}').error, /"url"/);
    assert.match(parseConfig('{"url":"http://x","token":" "}').error, /"token"/);
});

test('outputPathFor names the page after the order, or the job without one', () => {
    const d = new Date(2026, 0, 2, 3, 4, 5);
    assert.equal(outputPathFor({ id: 3, orderCode: 'MK 1/2' }, 'C:\\MK', d), path.join('C:\\MK', 'MK_1_2_20260102-030405.ai'));
    assert.equal(outputPathFor({ id: 3 }, 'C:\\MK', d), path.join('C:\\MK', 'job3_20260102-030405.ai'));
});
