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
// One job at a time; one agent per PC. Logs to agent/agent.log.
//
// Its status page (agent/status_server.js, agent/status.html) is served on
// http://127.0.0.1:STATUS_PORT — the port also keeps a second agent from starting.
// agent_status.vbs opens it; it also takes the config from printop, so staff never
// edit agent/config.json by hand.

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');
const { createStatusServer } = require('./status_server');

const VERSION = '1.0.0';
const ROOT = path.join(__dirname, '..'); // the MK folder: lib/, remote/, nester/
const STATUS_PORT = 47613;
const LOG_LIMIT = 1024 * 1024; // agent.log is started afresh past this size
const LOG_LINES = 100;         // last lines of the log on the status page
const RECENT_JOBS = 10;        // finished jobs on the status page
const CONFIG_FILE = path.join(__dirname, 'config.json');
const DEFAULT_OUTPUT_DIR = path.join(os.homedir(), 'Documents', 'MK');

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

// The config pasted on the status page — what printop's Tài khoản page shows, a JSON
// object with url and token. Returns { config } or { error } (a message for staff).
function parseConfig(text) {
    let config;
    try { config = JSON.parse(String(text || '').trim().replace(/^\uFEFF/, '')); } catch (e) { config = null; }
    if (!config || typeof config !== 'object' || Array.isArray(config)) {
        return { error: 'Nội dung không đúng: hãy dán nguyên khung printop hiện ra, gồm cả dấu { }.' };
    }
    if (typeof config.url !== 'string' || !/^https?:\/\/\S+$/.test(config.url.trim())) {
        return { error: 'Thiếu địa chỉ printop ("url").' };
    }
    if (typeof config.token !== 'string' || !config.token.trim()) return { error: 'Thiếu mã của máy ("token").' };
    const result = { url: config.url.trim(), token: config.token.trim() };
    if (typeof config.outputDir === 'string' && config.outputDir.trim()) result.outputDir = config.outputDir.trim();
    return { config: result };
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
        outputDir: DEFAULT_OUTPUT_DIR, log: () => {},
        heartbeatMs: 15000, pollMs: 3000, progressMs: 2000, now: () => new Date()
    }, Object.fromEntries(Object.entries(options).filter(([, v]) => v !== undefined))); // unset keeps the default
    const base = String(o.url).replace(/\/+$/, '');
    let illustratorVersion = null;
    let stopped = false;
    // For the status page: whether printop answered the last call (null before the
    // first), when it last did, why not, the job running and the last ones finished.
    const state = { connected: null, lastContactAt: null, problem: null, current: null, recent: [] };

    async function api(method, route, body) {
        let res;
        try {
            res = await o.fetch(base + route, {
                method: method,
                headers: { Authorization: 'Bearer ' + o.token, 'Content-Type': 'application/json',
                           Accept: 'application/json' },
                body: body === undefined ? undefined : JSON.stringify(body)
            });
        } catch (e) {
            state.connected = false;
            state.problem = 'Không kết nối được printop: ' + ((e.cause && e.cause.code) || e.message);
            throw e;
        }
        if (res.status === 401) {
            state.connected = false;
            state.problem = 'printop từ chối mã của máy (401) — hãy tạo mã mới trong Tài khoản.';
            throw new Error(state.problem);
        }
        state.connected = true;
        state.lastContactAt = o.now().toISOString();
        state.problem = null;
        const text = await res.text();
        return { status: res.status, json: text ? JSON.parse(text) : null };
    }

    function status() {
        return Object.assign({ url: base, outputDir: o.outputDir, illustratorVersion: illustratorVersion },
                             JSON.parse(JSON.stringify(state)));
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
            if (progress && state.current) state.current.progress = progress;
            if (progress) api('PATCH', '/agent/jobs/' + job.id, { progress: progress }).catch((e) => o.log('progress: ' + e.message));
        }, o.progressMs);
        return () => clearInterval(timer);
    }

    // Run job (a claimed job's payload) and report how it ended.
    async function runJob(job) {
        const dir = fs.mkdtempSync(path.join(o.tmpDir, 'mk_job_' + job.id + '_'));
        state.current = { id: job.id, orderCode: job.orderCode || null, kind: job.kind,
                          startedAt: o.now().toISOString(), progress: null };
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
        const result = report.result || {};
        state.recent.unshift({ id: job.id, orderCode: state.current.orderCode, kind: job.kind,
                               finishedAt: o.now().toISOString(), ok: !!result.ok,
                               error: result.ok ? null : (result.error || report.error || null),
                               sheets: result.ok ? result.sheets : null, outputPath: result.ok ? result.outputPath : null });
        state.recent.length = Math.min(state.recent.length, RECENT_JOBS);
        state.current = null;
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

    // Heartbeat and run jobs until stop(). While printop doesn't answer, logs why once,
    // not on every try, and when it answers again.
    async function start() {
        let logged = null;
        const failed = () => {
            if (state.problem && state.problem !== logged) o.log(state.problem);
            logged = state.problem;
        };
        const answered = () => {
            if (logged) o.log('printop answers again');
            logged = null;
        };
        const beat = () => heartbeat().then(answered, failed);
        beat();
        const timer = setInterval(beat, o.heartbeatMs);
        try {
            while (!stopped) {
                let ran = false;
                try { ran = await pollOnce(); answered(); } catch (e) {
                    if (state.problem) failed(); else o.log('poll: ' + e.message); // e.g. a bad reply
                }
                if (!ran) await sleep(o.pollMs);
            }
        } finally {
            clearInterval(timer);
        }
    }

    return { heartbeat, pollOnce, runJob, start, status, stop: () => { stopped = true; } };
}

// Log to file (started afresh past LOG_LIMIT), keeping its last LOG_LINES lines for
// the status page in log.lines().
function createLog(file) {
    const lines = [];
    const log = (message) => {
        const line = new Date().toISOString() + ' ' + message;
        lines.push(line);
        if (lines.length > LOG_LINES) lines.shift();
        try {
            if (fs.existsSync(file) && fs.statSync(file).size > LOG_LIMIT) fs.writeFileSync(file, '');
            fs.appendFileSync(file, line + '\n');
        } catch (e) { /* nowhere left to report it */ }
    };
    log.lines = () => lines.slice();
    return log;
}

function openInWindows(target) {
    execFile('explorer.exe', [target], { windowsHide: true }, () => {}); // explorer exits 1 even when it worked
}

// Start the status page and, once config.json is there, the agent. With --open
// (agent_status.vbs), open the page in the browser; a second agent on this PC only
// does that, then exits.
async function main() {
    const open = process.argv.includes('--open');
    const pageUrl = 'http://127.0.0.1:' + STATUS_PORT + '/';
    const log = createLog(path.join(__dirname, 'agent.log'));
    let agent = null;
    let running = Promise.resolve();
    let restart = Promise.resolve();

    function startAgent(config) {
        restart = restart.then(async () => {
            if (agent) { agent.stop(); await running; }
            agent = createAgent({ url: config.url, token: config.token, outputDir: config.outputDir, log: log });
            log('agent ' + VERSION + ' started for ' + config.url);
            running = agent.start();
        });
        return restart;
    }

    const server = createStatusServer({
        port: STATUS_PORT,
        status: () => Object.assign({ version: VERSION, configured: !!agent, outputDir: DEFAULT_OUTPUT_DIR,
                                      log: log.lines() }, agent ? agent.status() : {}),
        saveConfig: (text) => {
            const parsed = parseConfig(text);
            if (parsed.error) return parsed.error;
            const old = readJson(CONFIG_FILE) || {};
            const config = Object.assign(old.outputDir ? { outputDir: old.outputDir } : {}, parsed.config);
            fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), 'utf8');
            log('config saved from the status page');
            startAgent(config); // waits for a running job to finish first
            return null;
        },
        openFolder: () => {
            const dir = agent ? agent.status().outputDir : DEFAULT_OUTPUT_DIR;
            fs.mkdirSync(dir, { recursive: true });
            openInWindows(dir);
        }
    });

    try {
        await server.listen();
    } catch (e) {
        if (e.code !== 'EADDRINUSE') { log('status page: ' + e.message); process.exit(1); }
        if (open) openInWindows(pageUrl); // the agent already running here serves it
        process.exit(0);
    }

    const parsed = parseConfig(fs.existsSync(CONFIG_FILE) ? fs.readFileSync(CONFIG_FILE, 'utf8') : '');
    if (parsed.config) {
        startAgent(parsed.config);
        if (open) openInWindows(pageUrl);
    } else {
        log('agent/config.json is missing or incomplete — paste printop\'s config on the status page, ' + pageUrl);
        openInWindows(pageUrl);
    }
}

if (require.main === module) main();

module.exports = { createAgent, bridgeError, jobFile, outputPathFor, parseConfig, VERSION };
