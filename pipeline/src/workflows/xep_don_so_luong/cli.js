// The xep_don_so_luong command: arguments in, progress and a report or an error out.
'use strict';

const { parseArgs } = require('./options');
const { run } = require('./run');

function progressLine({ generation, evaluations, best, elapsedMs }) {
    return `Đang tìm cách xếp tốt nhất... ${Math.round(elapsedMs / 1000)}s, thế hệ ${generation}: `
        + `${best.sheets} tấm (${best.fitness.toFixed(2)}), đã thử ${evaluations} cách`;
}

function summary({ out, counts, parts, sheets, skipped }) {
    const sizes = [...counts].map(([size, n]) => `${size}×${n}`).join(', ');
    const done = `Hoàn thành! Đã xếp ${parts} chi tiết (${sizes}) vào ${sheets} tấm in (159cm × 500cm): ${out}`;
    return skipped.length ? `${done}
Bỏ qua size chưa nhảy size ở bước 1: ${skipped.join(', ')}` : done;
}

// Resolves to the exit code: 0 on success, 1 on any error.
async function main(args, { print = console.log, printError = console.error, runner = run } = {}) {
    try {
        print(summary(await runner({ ...parseArgs(args), onProgress: p => print(progressLine(p)) })));
        return 0;
    } catch (e) {
        printError(`Lỗi: ${e.message}`);
        return 1;
    }
}

module.exports = { progressLine, summary, main };
