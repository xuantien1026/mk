// The mk agent: runs printop's Illustrator jobs on this PC. Started hidden at Windows
// sign-in by start_agent.vbs (MK folder). It only ever calls printop — printop never
// calls it — with this PC's token (agent/config.json, from printop's Tài khoản page):
//
//   every 15s   POST /agent/heartbeat              keeps the PC shown as connected
//   when idle   POST /agent/jobs/claim (every 3s)  204, or the next job for this PC
//   per job     PATCH /agent/jobs/:id              { progress } while it runs, then
//                                                  { result } or { error }
//
// A job is run by remote/run_job.jsx in this PC's Illustrator, through
// agent/run_jsx.ps1 (COM): its folder holds job.json and print_command.csv, and
// run_job.jsx writes progress.json while it runs and result.json at the end. The print
// page is saved to outputDir (Documents\MK by default) and left open in Illustrator.
// One job at a time; one agent per PC (it holds LOCK_PORT on localhost). Logs to
// agent/agent.log.

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const { execFile } = require('child_process');

const VERSION = '1.0.0';
const ROOT = path.join(__dirname, '..'); // the MK folder: lib/, remote/, nester/
const LOCK_PORT = 47613;
const LOG_LIMIT = 1024 * 1024; // agent.log is started afresh past this size

// run_jsx.ps1's exit codes, for what went wrong before run_job.jsx could say.
const BRIDGE_ERRORS = {
    3: 'Illustrator chưa mở trên máy — hãy mở Illustrator và file Step 1 rồi chạy lại.',
    4: 'Illustrator đang bận (có hộp thoại đang mở?) — hãy đóng hộp thoại rồi chạy lại.'
};

// The message to report for a run that left no result.json: run_jsx.ps1's exit code
// and stderr.
function bridgeError(code, stderr) {
    if (BRIDGE_ERRORS[code]) return BRIDGE_ERRORS[code];
    const detail = String(stderr || '').trim().split(/\r?\n/)[0];
    return 'Không chạy được Illustrator' + (detail ? ': ' + detail : ' (mã ' + code + ')') + '.';
}

// run_job.jsx's job.json for job (printop's payload), saving the page to outputPath.
function jobFile(job, outputPath) {
    return {
        kind: job.kind, form: job.form, variant: job.variant, layout: job.layout,
        timeLimit: job.timeLimit, shirtsFirst: job.shirtsFirst, bySize: job.bySize,
        ignoreMissingSo: job.ignoreMissingSo, outputPath: outputPath
    };
}

// Where to save job's print page: outputDir\<order code>_<yyyymmdd-hhmmss>.ai.
function outputPathFor(job, outputDir, date) {
    const pad = (n) => String(n).padStart(2, '0');
    const stamp = date.getFullYear() + pad(date.getMonth() + 1) + pad(date.getDate()) + '-'
        + pad(date.getHours()) + pad(date.getMinutes()) + pad(date.getSeconds());
    const code = String(job.orderCode || 'job' + job.id).replace(/[^\w.-]+/g, '_');
    return path.join(outputDir, code + '_' + stamp + '.ai');
}

function readJson(file) {
    try { return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, '')); } catch (e) { return null; }
}

// Run run_job.jsx on the job folder dir through run_jsx.ps1. Resolves with
// { code, stdout, stderr } however it ends.
function runBridge(dir) {
    return new Promise((resolve) => {
        execFile('powershell.exe',
            ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File',
             path.join(__dirname, 'run_jsx.ps1'), dir, ROOT],
            { windowsHide: true, maxBuffer: 10 * 1024 * 1024 },
            (err, stdout, stderr) => resolve({ code: err ? (typeof err.code === 'number' ? err.code : 1) : 0,
                                               stdout: String(stdout), stderr: String(stderr) }));
    });
}

// The agent for printop at url, signing in with token. Everything it touches outside
// is injectable for tests: fetch, runBridge(dir), tmpDir (job folders), outputDir,
// log(message), and the intervals.
function createAgent(options) {
    const o = Object.assign({
        fetch: globalThis.fetch, runBridge: runBridge, tmpDir: os.tmpdir(),
        outputDir: path.join(os.homedir(), 'Documents', 'MK'), log: () => {},
        heartbeatMs: 15000, pollMs: 3000, progressMs: 2000, now: () => new Date()
    }, Object.fromEntries(Object.entries(options).filter(([, v]) => v !== undefined))); // unset keeps the default
    const base = String(o.url).replace(/\/+$/, '');
    let illustratorVersion = null;
    let stopped = false;

    async function api(method, route, body) {
        const res = await o.fetch(base + route, {
            method: method,
            headers: { Authorization: 'Bearer ' + o.token, 'Content-Type': 'application/json',
                       Accept: 'application/json' },
            body: body === undefined ? undefined : JSON.stringify(body)
        });
        if (res.status === 401) throw new Error('printop từ chối mã của máy (401) — hãy tạo mã mới trong Tài khoản.');
        const text = await res.text();
        return { status: res.status, json: text ? JSON.parse(text) : null };
    }

    function heartbeat() {
        return api('POST', '/agent/heartbeat', { agentVersion: VERSION, illustratorVersion: illustratorVersion });
    }

    // Relay progress.json in dir to printop whenever it changes, until stopped.
    function relayProgress(job, dir) {
        let last = null;
        const timer = setInterval(() => {
            const text = (() => { try { return fs.readFileSync(path.join(dir, 'progress.json'), 'utf8'); } catch (e) { return null; } })();
            if (!text || text === last) return;
            last = text;
            const progress = readJson(path.join(dir, 'progress.json'));
            if (progress) api('PATCH', '/agent/jobs/' + job.id, { progress: progress }).catch((e) => o.log('progress: ' + e.message));
        }, o.progressMs);
        return () => clearInterval(timer);
    }

    // Run job (a claimed job's payload) and report how it ended.
    async function runJob(job) {
        const dir = fs.mkdtempSync(path.join(o.tmpDir, 'mk_job_' + job.id + '_'));
        let report;
        try {
            fs.mkdirSync(o.outputDir, { recursive: true });
            fs.writeFileSync(path.join(dir, 'print_command.csv'), job.csv || '', 'utf8');
            const outputPath = outputPathFor(job, o.outputDir, o.now());
            fs.writeFileSync(path.join(dir, 'job.json'), JSON.stringify(jobFile(job, outputPath)), 'utf8');
            o.log('job ' + job.id + ': running (' + job.kind + ', ' + (job.orderCode || '') + ')');

            const stopRelay = relayProgress(job, dir);
            let run;
            try { run = await o.runBridge(dir); } finally { stopRelay(); }
            const version = /version=(\S+)/.exec(run.stdout || '');
            if (version) illustratorVersion = version[1];

            const result = readJson(path.join(dir, 'result.json'));
            report = result ? { result: result } : { error: bridgeError(run.code, run.stderr) };
        } catch (e) {
            report = { error: 'Lỗi trên máy: ' + e.message };
        } finally {
            fs.rmSync(dir, { recursive: true, force: true });
        }
        o.log('job ' + job.id + ': ' + (report.result ? (report.result.ok ? 'ok' : 'failed: ' + report.result.error)
                                                       : 'failed: ' + report.error));
        await api('PATCH', '/agent/jobs/' + job.id, report);
    }

    // Claim and run the next job, if any. Returns whether there was one.
    async function pollOnce() {
        const claim = await api('POST', '/agent/jobs/claim');
        if (claim.status !== 200 || !claim.json) return false;
        await runJob(claim.json);
        return true;
    }

    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

    // Heartbeat and run jobs until stop().
    async function start() {
        const beat = () => heartbeat().catch((e) => o.log('heartbeat: ' + e.message));
        beat();
        const timer = setInterval(beat, o.heartbeatMs);
        try {
            while (!stopped) {
                let ran = false;
                try { ran = await pollOnce(); } catch (e) { o.log('poll: ' + e.message); }
                if (!ran) await sleep(o.pollMs);
            }
        } finally {
            clearInterval(timer);
        }
    }

    return { heartbeat, pollOnce, runJob, start, stop: () => { stopped = true; } };
}

function fileLogger(file) {
    return (message) => {
        try {
            if (fs.existsSync(file) && fs.statSync(file).size > LOG_LIMIT) fs.writeFileSync(file, '');
            fs.appendFileSync(file, new Date().toISOString() + ' ' + message + '\n');
        } catch (e) { /* nowhere left to report it */ }
    };
}

// Hold LOCK_PORT so a second agent started on this PC exits at once. Resolves with
// whether this one got it.
function holdLock() {
    return new Promise((resolve) => {
        const server = net.createServer();
        server.once('error', () => resolve(false));
        server.listen(LOCK_PORT, '127.0.0.1', () => resolve(true));
    });
}

async function main() {
    const log = fileLogger(path.join(__dirname, 'agent.log'));
    const config = readJson(path.join(__dirname, 'config.json'));
    if (!config || !config.url || !config.token) {
        log('agent/config.json is missing or has no url / token — see printop, Tài khoản › Máy chạy Illustrator.');
        process.exit(1);
    }
    if (!(await holdLock())) { log('another agent is already running on this PC'); process.exit(0); }
    log('agent ' + VERSION + ' started for ' + config.url);
    await createAgent({ url: config.url, token: config.token, outputDir: config.outputDir, log: log }).start();
}

if (require.main === module) main();

module.exports = { createAgent, bridgeError, jobFile, outputPathFor, VERSION };
