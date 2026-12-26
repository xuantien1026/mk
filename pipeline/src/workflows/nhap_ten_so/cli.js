// The nhap_ten_so command: arguments in, progress and a report or an error out.
'use strict';

const { parseArgs } = require('./options');
const { run } = require('./run');
const { progressLine } = require('../xep_don_so_luong/cli');

function summary({ out, counts, parts, sheets, skipped }) {
    const garments = [...counts.values()].reduce((a, b) => a + b, 0);
    const sizes = [...counts].map(([size, n]) => `${size}×${n}`).join(', ');
    const done = `Hoàn thành! Đã xếp ${parts} chi tiết của ${garments} bộ (${sizes}) vào ${sheets} tấm in (159cm × 500cm): ${out}`;
    return skipped.length ? `${done}
Bỏ qua size chưa nhảy size ở bước 1: ${skipped.join(', ')}` : done;
}

// Resolves to the exit code: 0 on success (with or without warnings), 1 on any error.
async function main(args, { print = console.log, printError = console.error, runner = run } = {}) {
    try {
        const result = await runner({ ...parseArgs(args), onProgress: p => print(progressLine(p)) });
        print(summary(result));
        for (const w of result.warnings) print(w);
        return 0;
    } catch (e) {
        printError(`Lỗi: ${e.message}`);
        return 1;
    }
}

module.exports = { summary, main };
