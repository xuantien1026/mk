'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makeHostEnv } = require('../helpers/host_env');

// Files that keep what is written. open: whether they can be opened.
function fakeFiles({ opens = true, fails = false } = {}) {
    const written = {};
    function File(name) {
        this.open = mode => { if (fails) throw new Error('disk'); if (mode === 'w') written[name] = []; return opens; };
        this.writeln = line => { written[name].push(line); };
        this.close = () => {};
    }
    return { File, written };
}

test('the log goes to the folder, one line per step, and starts over', () => {
    const { File, written } = fakeFiles(), env = makeHostEnv({ File });
    env.setLogFolder('C:/panel');
    env.startLog('a.txt', 'one');
    env.startLog('a.txt', 'QUET');
    env.logStep('đọc');
    assert.deepEqual(written, { 'C:/panel/a.txt': ['QUET', 'đọc'] });
});

test('nothing is written before there is a folder', () => {
    const env = makeHostEnv();
    env.startLog('a.txt', 'QUET');
    env.logStep('x');
});

test('a log that cannot be written does not stop the work', () => {
    for (const options of [{ opens: false }, { fails: true }]) {
        const env = makeHostEnv(fakeFiles(options));
        env.setLogFolder('C:/panel');
        env.startLog('a.txt', 'QUET');
        env.logStep('x');
    }
});
