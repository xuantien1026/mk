'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { DEFAULT_DPI, parseDpi, TIFF_FLAGS, TIFF_SWITCHES, TIFF_USAGE, checkTiff } = require('../../src/tiff/options');

test('parseDpi: a whole number from 72 to 1200', () => {
    assert.equal(DEFAULT_DPI, 150);
    assert.equal(parseDpi('300'), 300);
    for (const bad of ['71', '1201', '150.5', 'x']) assert.throws(() => parseDpi(bad), /--dpi là số nguyên từ 72 đến 1200/);
});

test('the shared flag, switch and usage; --dpi only with --tiff', () => {
    assert.deepEqual(TIFF_FLAGS['--dpi']({}, '200'), { dpi: 200 });
    assert.deepEqual(TIFF_SWITCHES, { '--tiff': 'tiff' });
    assert.equal(TIFF_USAGE, '[--tiff] [--dpi 150]');
    assert.throws(() => checkTiff({}, ['--dpi']), /--dpi chỉ dùng cùng --tiff/);
    checkTiff({ tiff: true }, ['--dpi']);
    checkTiff({}, []);
});
