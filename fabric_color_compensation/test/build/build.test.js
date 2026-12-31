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

test('copyInstaller: Windows line ends, and the guide keeps its byte order mark', t => {
    const out = tempDir(t);
    copyInstaller(ROOT, out);
    assert.deepEqual(fs.readdirSync(out).sort(), ['CAI DAT.bat', 'GO CAI DAT.bat', 'HUONG DAN.txt']);
    for (const name of fs.readdirSync(out)) assert.doesNotMatch(fs.readFileSync(path.join(out, name), 'utf8'), /[^\r]\n/, name);
    assert.ok(fs.readFileSync(path.join(out, 'HUONG DAN.txt'), 'utf8').startsWith('\uFEFFBÙ MÀU VẢI'));
});

test('the installer, the manifest, the panel and the guide are of one version', () => {
    const read = (...names) => fs.readFileSync(path.join(ROOT, ...names), 'utf8');
    const manifest = read('assets', 'manifest.xml'), [, version] = manifest.match(/ExtensionBundleVersion="(\d+\.\d+)\.\d+"/);
    const [, id] = manifest.match(/<Extension Id="([\w.]+)"/);
    assert.ok(read('installer', 'CAI DAT.bat').includes(`ban ${version}.`));
    assert.ok(read('installer', 'HUONG DAN.txt').includes(`BẢN ${version}`));
    assert.ok(read('assets', 'index.html').includes(`Bản ${version}.`));
    assert.ok(read('package.json').includes(`Bu mau vai ${version}.zip`));
    for (const name of ['CAI DAT.bat', 'GO CAI DAT.bat']) assert.ok(read('installer', name).includes(`extensions\\${id}"`));
});
