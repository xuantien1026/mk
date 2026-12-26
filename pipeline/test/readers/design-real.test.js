'use strict';
// Reads the S2883 design (saved by the convention) when it is present on this machine.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { loadPdf } = require('../../src/readers/pdf');
const { readDesign } = require('../../src/readers/design');
const { PART, SO_VECTOR } = require('../../src/domain/names');

const file = path.join(os.homedir(), 'Downloads', 'S2883.ai');
const present = fs.existsSync(file);

test('S2883: six parts and the shirt digit set, one artboard each', { skip: !present && 'S2883.ai not present' }, async () => {
    const parts = readDesign(await loadPdf(fs.readFileSync(file)), [...Object.values(PART), ...SO_VECTOR]);
    const sizes = Object.fromEntries([...parts].map(([n, p]) => [n, [p.source.pageIndex, p.width, p.height]]));
    assert.deepEqual(sizes, {
        THAN_SAU: [0, 1535.45, 2114.78], TAY_TRAI: [1, 1263.26, 680.31], TAY_PHAI: [2, 1263.26, 680.31],
        QUAN_TRAI: [3, 2000.12, 1608.74], QUAN_PHAI: [4, 2000.12, 1608.74], THAN_TRUOC: [5, 1535.45, 2114.78],
        SO_AO: [6, 3686.04, 678.307]
    });
});
