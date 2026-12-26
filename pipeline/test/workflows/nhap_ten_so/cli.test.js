'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { summary, main } = require('../../../src/workflows/nhap_ten_so/cli');

test('summary: parts, garments per size, sheets and the file; the skipped sizes when any', () => {
    const r = { out: 'o.pdf', counts: new Map([['S', 1], ['M', 2]]), parts: 18, sheets: 2, skipped: [] };
    assert.equal(summary(r), 'Hoàn thành! Đã xếp 18 chi tiết của 3 bộ (S×1, M×2) vào 2 tấm in (159cm × 500cm): o.pdf');
    assert.match(summary({ ...r, skipped: ['5 KID'] }), /o\.pdf\nBỏ qua size chưa nhảy size ở bước 1: 5 KID$/);
});

test('main runs with the parsed options, prints progress and the summary, and exits 0', async () => {
    const printed = [];
    const runner = async options => {
        options.onProgress({ generation: 0, evaluations: 1, best: { sheets: 1, fitness: 1 }, elapsedMs: 0 });
        assert.deepEqual([options.manifest, options.orders, options.layout], ['m.json', 'l.csv', 'toi-uu']);
        return { out: 'o.pdf', counts: new Map([['S', 1]]), parts: 6, sheets: 1, skipped: [], warnings: [] };
    };
    assert.equal(await main(['m.json', 'l.csv'], { print: l => printed.push(l), runner }), 0);
    assert.match(printed[0], /^Đang tìm cách xếp tốt nhất/);
    assert.match(printed[1], /^Hoàn thành!/);
    assert.equal(printed.length, 2);
});

test('main prints the run\'s warnings after the summary, and still exits 0', async () => {
    const printed = [];
    const runner = async () => ({ out: 'o.pdf', counts: new Map([['S', 1]]), parts: 6, sheets: 1, skipped: [], warnings: ['W1', 'W2'] });
    assert.equal(await main(['m.json', 'l.csv', '--layout', 'thu-tu'], { print: l => printed.push(l), runner }), 0);
    assert.deepEqual(printed.slice(1), ['W1', 'W2']);
});

test('main prints an error and exits 1', async () => {
    const errors = [];
    assert.equal(await main([], { printError: l => errors.push(l), runner: () => assert.fail() }), 1);
    assert.match(errors[0], /^Lỗi: Usage: nhap_ten_so/);
});

test('main prints a line per TIFF sheet, and the TIFFs in the summary', async () => {
    const printed = [];
    const runner = async options => {
        options.onTiff(1, 1);
        return { out: 'o.pdf', counts: new Map([['S', 1]]), parts: 6, sheets: 1, skipped: [], warnings: [], tiffs: ['o 01.tif'] };
    };
    assert.equal(await main(['m.json', 'l.csv', '--tiff'], { print: l => printed.push(l), runner }), 0);
    assert.equal(printed[0], 'Đang xuất TIFF tấm 1/1...');
    assert.match(printed[1], /\nĐã xuất 1 file TIFF \(CMYK, LZW\):\n- o 01\.tif$/);
});
