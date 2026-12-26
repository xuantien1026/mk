'use strict';
// Node only measures coverage of files a test loads, so a module nobody tests would
// slip past the 100% gate. Loading every file under src/ makes its untested code count.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const SRC = path.join(__dirname, '..', 'src');

test('every module under src/ loads', () => {
    const files = fs.readdirSync(SRC, { recursive: true }).filter(f => f.endsWith('.js'));
    assert.ok(files.length > 0);
    for (const f of files) require(path.join(SRC, f));
});
