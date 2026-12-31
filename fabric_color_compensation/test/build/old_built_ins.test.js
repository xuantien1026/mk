'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { newerCalls, requireOldBuiltIns } = require('../../src/build/old_built_ins');
const { ROOT } = require('../helpers/host_env');

test('newerCalls finds calls to newer built-ins only', () => {
    assert.deepEqual(newerCalls('a.at(-1); b.findLast(f); structuredClone(c); d.flat(); e.format(1); at(2)'), ['.at(', '.findLast(', 'structuredClone(']);
});

test('requireOldBuiltIns names each call once', () => {
    requireOldBuiltIns('a.map(f)');
    assert.throws(() => requireOldBuiltIns('a.at(0); a.at(1)'), /do not have: \.at\($/);
});

// The build checks what the panel uses so far; this checks what it will use.
test('no module for the panel calls newer built-ins', () => {
    for (const dir of ['chart', 'color', 'compensation', 'panel', 'sets']) {
        for (const f of fs.readdirSync(path.join(ROOT, 'src', dir), { recursive: true }).filter(n => n.endsWith('.js'))) {
            assert.deepEqual(newerCalls(fs.readFileSync(path.join(ROOT, 'src', dir, f), 'utf8')), [], `${dir}/${f}`);
        }
    }
});
