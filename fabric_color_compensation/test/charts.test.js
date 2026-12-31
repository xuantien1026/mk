// The printable charts are whole: git can damage a PDF by changing its line ends, which
// moves everything the file refers to by position.
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { ROOT } = require('./helpers/host_env');

const CHARTS = path.join(ROOT, 'assets', 'charts');

// What is at the position the PDF gives for its table of contents.
function tableStart(pdf) {
    const [, position] = pdf.slice(-1024).match(/startxref\s+(\d+)\s+%%EOF/);
    return pdf.slice(Number(position), Number(position) + 20);
}

for (const name of fs.readdirSync(CHARTS)) {
    test(`${name} is undamaged`, () => {
        assert.match(tableStart(fs.readFileSync(path.join(CHARTS, name), 'latin1')), /^(xref|\d+ \d+ obj)/);
    });
}
