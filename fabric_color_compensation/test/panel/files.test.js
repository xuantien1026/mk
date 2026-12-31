'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathFromUrl, openFiles } = require('../../src/panel/files');

// Adobe's file functions, over real files.
function cepFs(broken = {}) {
    const attempt = action => { try { return { err: 0, data: action() }; } catch { return { err: 1 }; } };
    return {
        makedir: p => attempt(() => fs.mkdirSync(p)), readdir: p => attempt(() => fs.readdirSync(p)),
        readFile: p => attempt(() => fs.readFileSync(p, 'utf8')), writeFile: (p, text) => attempt(() => fs.writeFileSync(p, text)), ...broken
    };
}

function tempDir(t) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bumau-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    return dir;
}

test('pathFromUrl', () => {
    assert.deepEqual(['file:///C:/Users/B%C3%B9%20m', 'C:/Users/A'].map(pathFromUrl), ['C:/Users/Bù m', 'C:/Users/A']);
});

test('files are kept in a folder of their own', t => {
    const dir = tempDir(t), files = openFiles(cepFs(), dir);
    assert.equal(files.getItem('a'), null);
    files.setItem('a', 'Đỏ');
    assert.equal(openFiles(cepFs(), dir).getItem('a'), 'Đỏ');
    assert.deepEqual(fs.readdirSync(path.join(dir, 'Bu mau vai')), ['a.json']);
});

test('line ends and a byte order mark added by Windows make no difference', t => {
    const windows = (p, text) => { fs.writeFileSync(p, `\uFEFF${text.replace(/\n/g, '\r\n')}`); return { err: 0 }; };
    const files = openFiles(cepFs({ writeFile: windows }), tempDir(t));
    files.setItem('a', '{\n}');
    assert.equal(files.getItem('a'), '{\n}');
});

test('a file that cannot be read is an error, not a missing file', t => {
    const dir = tempDir(t);
    openFiles(cepFs(), dir).setItem('a', '1');
    assert.throws(() => openFiles(cepFs({ readFile: () => ({ err: 4 }) }), dir).getItem('a'), /Không đọc được file .*a\.json \(lỗi 4\)/);
    assert.throws(() => openFiles(cepFs(), path.join(dir, 'none')).getItem('a'), /Không mở được thư mục/);
});

test('a write that fails, or is not complete, is an error', t => {
    const dir = tempDir(t);
    for (const writeFile of [() => ({ err: 7 }), () => ({ err: 0 })]) {
        assert.throws(() => openFiles(cepFs({ writeFile }), dir).setItem('a', '1'), /Không lưu được file/);
    }
});
