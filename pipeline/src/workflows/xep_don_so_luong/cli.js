// The xep_don_so_luong command: arguments in, progress and a report or an error out.
'use strict';

const { parseArgs } = require('./options');
const { run } = require('./run');

function progressLine({ generation, evaluations, best, elapsedMs }) {
    return `Đang tìm cách xếp tốt nhất... ${Math.round(elapsedMs / 1000)}s, thế hệ ${generation}: `
        + `${best.sheets} tấm (${best.fitness.toFixed(2)}), đã thử ${evaluations} cách`;
}

function tiffLine(n, count) {
    return `Đang xuất TIFF tấm ${n}/${count}...`;
}

// The TIFF files written, one per line, after a heading; nothing when there are none.
function tiffSummary(tiffs) {
    return tiffs.length ? [`Đã xuất ${tiffs.length} file TIFF (CMYK, LZW):`, ...tiffs.map(f => `- ${f}`)] : [];
}

// The report's lines after the first: skipped sizes, then the TIFFs.
function summaryTail(skipped, tiffs) {
    const lines = skipped.length ? [`Bỏ qua size chưa nhảy size ở bước 1: ${skipped.join(', ')}`] : [];
    return [...lines, ...tiffSummary(tiffs)];
}

function summary({ out, counts, parts, sheets, skipped, tiffs = [] }) {
    const sizes = [...counts].map(([size, n]) => `${size}×${n}`).join(', ');
    const done = `Hoàn thành! Đã xếp ${parts} chi tiết (${sizes}) vào ${sheets} tấm in (159cm × 500cm): ${out}`;
    return [done, ...summaryTail(skipped, tiffs)].join('\n');
}

// Resolves to the exit code: 0 on success, 1 on any error.
async function main(args, { print = console.log, printError = console.error, runner = run } = {}) {
    try {
        print(summary(await runner({ ...parseArgs(args), onProgress: p => print(progressLine(p)), onTiff: (n, c) => print(tiffLine(n, c)) })));
        return 0;
    } catch (e) {
        printError(`Lỗi: ${e.message}`);
        return 1;
    }
}

module.exports = { progressLine, tiffLine, tiffSummary, summaryTail, summary, main };
