// The nhay_size command: arguments in, a one-line report or an error out.
'use strict';

const { parseArgs } = require('./options');
const { run } = require('./run');

function summary({ out, manifest }) {
    const { width, height } = manifest.pageMm;
    return `Đã tạo ${out} (${manifest.instances.length} chi tiết, trang ${width} × ${height} mm)`;
}

// Resolves to the exit code: 0 on success, 1 on any error.
async function main(args, { print = console.log, printError = console.error, runner = run } = {}) {
    try {
        print(summary(await runner(parseArgs(args))));
        return 0;
    } catch (e) {
        printError(`Lỗi: ${e.message}`);
        return 1;
    }
}

module.exports = { summary, main };
