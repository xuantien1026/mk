'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { progressLine, tiffLine, tiffSummary, summaryTail, summary, main } = require('../../../src/workflows/xep_don_so_luong/cli');

test('progressLine: time, generation, best sheets and how many layouts were tried', () => {
    assert.equal(progressLine({ generation: 3, evaluations: 40, best: { sheets: 2, fitness: 1.234 }, elapsedMs: 12400 }),
        'Đang tìm cách xếp tốt nhất... 12s, thế hệ 3: 2 tấm (1.23), đã thử 40 cách');
});

test('summary: parts, pieces per size, sheets and the file; the skipped sizes when any', () => {
    const r = { out: 'o.pdf', counts: new Map([['S', 1], ['M', 2]]), parts: 12, sheets: 2, skipped: [] };
    assert.equal(summary(r), 'Hoàn thành! Đã xếp 12 chi tiết (S×1, M×2) vào 2 tấm in (159cm × 500cm): o.pdf');
    assert.match(summary({ ...r, skipped: ['XL', '5 KID'] }), /o\.pdf\nBỏ qua size chưa nhảy size ở bước 1: XL, 5 KID$/);
});

test('main runs with the parsed options, prints progress and the summary, and exits 0', async () => {
    const printed = [];
    const runner = async options => {
        options.onProgress({ generation: 0, evaluations: 1, best: { sheets: 1, fitness: 1 }, elapsedMs: 0 });
        assert.deepEqual([options.manifest, options.orders, options.timeLimit], ['m.json', 'l.csv', 5]);
        return { out: 'o.pdf', counts: new Map([['S', 1]]), parts: 2, sheets: 1, skipped: [] };
    };
    assert.equal(await main(['m.json', 'l.csv', '--time', '5'], { print: l => printed.push(l), runner }), 0);
    assert.equal(printed.length, 2);
    assert.match(printed[1], /^Hoàn thành!/);
});

test('main prints an error and exits 1', async () => {
    const errors = [];
    assert.equal(await main([], { printError: l => errors.push(l), runner: () => assert.fail() }), 1);
    assert.match(errors[0], /^Lỗi: Usage: xep_don_so_luong/);
});

test('tiffLine, tiffSummary and summaryTail: the TIFF progress and files, after the skipped sizes', () => {
    assert.equal(tiffLine(2, 7), 'Đang xuất TIFF tấm 2/7...');
    assert.deepEqual(tiffSummary([]), []);
    assert.deepEqual(tiffSummary(['a 01.tif', 'a 02.tif']), ['Đã xuất 2 file TIFF (CMYK, LZW):', '- a 01.tif', '- a 02.tif']);
    assert.deepEqual(summaryTail(['XL'], ['a 01.tif']), ['Bỏ qua size chưa nhảy size ở bước 1: XL', 'Đã xuất 1 file TIFF (CMYK, LZW):', '- a 01.tif']);
    const r = { out: 'o.pdf', counts: new Map([['S', 1]]), parts: 2, sheets: 1, skipped: [], tiffs: ['o 01.tif'] };
    assert.match(summary(r), /o\.pdf\nĐã xuất 1 file TIFF \(CMYK, LZW\):\n- o 01\.tif$/);
});

test('main prints a line per TIFF sheet as it is written', async () => {
    const printed = [];
    const runner = async options => {
        assert.equal(options.tiff, true);
        options.onTiff(1, 1);
        return { out: 'o.pdf', counts: new Map([['S', 1]]), parts: 2, sheets: 1, skipped: [], tiffs: ['o 01.tif'] };
    };
    assert.equal(await main(['m.json', 'l.csv', '--tiff'], { print: l => printed.push(l), runner }), 0);
    assert.equal(printed[0], 'Đang xuất TIFF tấm 1/1...');
    assert.match(printed[1], /- o 01\.tif$/);
});
