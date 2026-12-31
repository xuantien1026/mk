'use strict';
// Node only measures coverage of files a test loads, so a file nobody tests would slip
// past the 100% gate. Loading everything under src/ makes its untested code count.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { SHARED, HOST_FILES } = require('../src/host/files');
const { ROOT, makeHostEnv } = require('./helpers/host_env');

const SRC = path.join(ROOT, 'src');

function filesUnder(dir, extension) {
    return fs.readdirSync(dir, { recursive: true }).filter(f => f.endsWith(extension)).map(f => f.replaceAll('\\', '/'));
}

test('every module under src/ loads', () => {
    const files = filesUnder(SRC, '.js');
    assert.ok(files.length > 0);
    for (const f of files) require(path.join(SRC, f));
});

test('every host file is in HOST_FILES, so it is loaded, tested and shipped', () => {
    const listed = HOST_FILES.filter(f => !SHARED.includes(f));
    assert.deepEqual([...listed].sort(), filesUnder(path.join(SRC, 'host'), '.jsx').sort());
    makeHostEnv();
});
