'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { hostSource, hostCode, copyInstaller, build } = require('../../src/build/build');
const { HOST_FILES } = require('../../src/host/files');
const { ROOT } = require('../helpers/host_env');

function tempDir(t) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bumau-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    return dir;
}

test('hostSource takes shared files from lib/ and the rest from src/host/', () => {
    assert.equal(hostSource('/mk/fcc', 'json.jsx'), path.join('/mk/lib/json.jsx'));
    assert.equal(hostSource('/mk/fcc', 'reply.jsx'), path.join('/mk/fcc/src/host/reply.jsx'));
});

test('hostCode starts with exactly one byte order mark', t => {
    const file = path.join(tempDir(t), 'a.jsx');
    for (const start of ['', '\uFEFF']) {
        fs.writeFileSync(file, start + 'var a = "Đỏ";');
        assert.equal(hostCode(file), '\uFEFFvar a = "Đỏ";');
    }
});

test('build replaces the folder with the assets, the host files and the panel script', t => {
    const out = path.join(tempDir(t), 'panel');
    fs.mkdirSync(out);
    fs.writeFileSync(path.join(out, 'old.js'), '');
    assert.equal(build(ROOT, out), out);
    const files = fs.readdirSync(out, { recursive: true, withFileTypes: true }).filter(e => e.isFile())
        .map(e => path.relative(out, path.join(e.parentPath, e.name)).replaceAll('\\', '/'));
    assert.deepEqual(files.sort(), ['CSXS/manifest.xml', 'charts/Mau chuan 48 mau.pdf', 'charts/PANTONE 14 TRANG.pdf', 'index.html', 'panel.css', 'panel.js', ...HOST_FILES.map(f => 'host/' + f)].sort());
});

test('the panel script defines Panel.start', t => {
    const out = build(ROOT, path.join(tempDir(t), 'panel'));
    const context = vm.createContext({});
    vm.runInContext(fs.readFileSync(path.join(out, 'panel.js'), 'utf8'), context);
    assert.equal(vm.runInContext('typeof Panel.start', context), 'function');
});

// API_BASE_URL lets a build point at staging/local instead of production (see README.md).
// Substituted in at build time, not read at run time: Illustrator's CEP webview has no
// `process`, so a built panel.js must never reference it, overridden or not.
test('API_BASE_URL is baked into the panel script, and process.env never is', t => {
    const out = path.join(tempDir(t), 'panel'), original = process.env.API_BASE_URL;
    try {
        process.env.API_BASE_URL = 'http://localhost:3000/api';
        build(ROOT, out);
    } finally {
        if (original === undefined) delete process.env.API_BASE_URL; else process.env.API_BASE_URL = original;
    }
    const code = fs.readFileSync(path.join(out, 'panel.js'), 'utf8');
    assert.ok(code.includes('http://localhost:3000/api'));
    assert.doesNotMatch(code, /process\.env/);
});

test('copyInstaller: the version, Windows line ends, and the guide keeps its byte order mark', t => {
    const out = tempDir(t), read = name => fs.readFileSync(path.join(out, name), 'utf8');
    copyInstaller(ROOT, out, '9.8.7-beta.1');
    assert.deepEqual(fs.readdirSync(out).sort(), ['CAI DAT.bat', 'GO CAI DAT.bat', 'HUONG DAN.txt']);
    for (const name of fs.readdirSync(out)) assert.doesNotMatch(read(name), /[^\r]\n|\{\{/, name);
    assert.ok(read('CAI DAT.bat').includes('ban 9.8.7-beta.1.'));
    assert.match(read('HUONG DAN.txt'), /^\uFEFFBÙ MÀU VẢI.* BẢN 9\.8\.7-beta\.1\r\n/);
});

test('the panel says its version', t => {
    const out = path.join(tempDir(t), 'panel');
    build(ROOT, out, '9.8.7-beta.1');
    assert.ok(fs.readFileSync(path.join(out, 'index.html'), 'utf8').includes('Bản 9.8.7-beta.1.'));
});

test('the installer and the manifest agree on the panel’s id, and the manifest has the package’s version', () => {
    const read = (...names) => fs.readFileSync(path.join(ROOT, ...names), 'utf8'), manifest = read('assets', 'manifest.xml');
    assert.ok(manifest.includes(`ExtensionBundleVersion="${JSON.parse(read('package.json')).version}"`));
    const [, id] = manifest.match(/<Extension Id="([\w.]+)"/);
    for (const name of ['CAI DAT.bat', 'GO CAI DAT.bat']) assert.ok(read('installer', name).includes(`extensions\\${id}"`));
});
