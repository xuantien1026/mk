'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { summary, main } = require('../../../src/workflows/nhay_size/cli');

const RESULT = { out: 'o.pdf', manifest: { pageMm: { width: 1200, height: 800.5 }, instances: [{}, {}, {}] } };

test('summary names the output, the part count and the page size', () => {
    assert.equal(summary(RESULT), 'Đã tạo o.pdf (3 chi tiết, trang 1200 × 800.5 mm)');
});

test('main runs with the parsed options, prints the summary and exits 0', async () => {
    const lines = [];
    let given;
    const code = await main(['--design', 'd.ai', '--rap', 'r.ai', '--sizes', 'S'], {
        print: l => lines.push(l),
        runner: async o => { given = o; return RESULT; }
    });
    assert.equal(code, 0);
    assert.deepEqual(given, { design: 'd.ai', rap: 'r.ai', sizes: ['S'], variants: {} });
    assert.deepEqual(lines, [summary(RESULT)]);
});

test('main prints any error and exits 1', async () => {
    const errors = [];
    assert.equal(await main(['--sizes', 'XXL'], { printError: e => errors.push(e) }), 1);
    assert.match(errors[0], /^Lỗi: Unknown size "XXL"/);
    const failing = await main(['--design', 'd', '--rap', 'r', '--sizes', 'S'],
        { printError: e => errors.push(e), runner: async () => { throw new Error('hỏng'); } });
    assert.equal(failing, 1);
    assert.equal(errors[1], 'Lỗi: hỏng');
});

test('main defaults to the console and the real run', async t => {
    const error = t.mock.method(console, 'error', () => {});
    assert.equal(await main([]), 1);
    assert.match(error.mock.calls[0].arguments[0], /^Lỗi: Usage/);
    const log = t.mock.method(console, 'log', () => {});
    const code = await main(['--design', 'd', '--rap', 'r', '--sizes', 'S'], { runner: async () => RESULT });
    assert.equal(code, 0);
    assert.equal(log.mock.calls.length, 1);
});
