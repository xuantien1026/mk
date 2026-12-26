'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { USAGE, parseTime, parseArgs } = require('../../../src/workflows/xep_don_so_luong/options');

test('parseTime: whole seconds above 0', () => {
    assert.equal(parseTime('90'), 90);
    for (const bad of ['0', '-5', '1.5', 'abc', '']) assert.throws(() => parseTime(bad), /--time needs a whole number of seconds/);
});

test('parseArgs: the manifest and the print command, then the flags in any order', () => {
    assert.deepEqual(parseArgs(['m.json', 'l.csv']), { shirtsFirst: false, bySize: false, manifest: 'm.json', orders: 'l.csv' });
    assert.deepEqual(parseArgs(['--by-size', 'm.json', '--time', '30', 'l.csv', '--shirts-first', '--form', 'NU', '--mau', '2',
        '--design', 'd.ai', '--rap', 'r.ai', '--font', 'f.otf', '--out', 'o.pdf']), {
        shirtsFirst: true, bySize: true, timeLimit: 30, form: 'NU', variant: '2', design: 'd.ai', rap: 'r.ai',
        font: 'f.otf', out: 'o.pdf', manifest: 'm.json', orders: 'l.csv'
    });
});

test('parseArgs refuses a missing or extra file, an unknown flag, or a flag without its value', () => {
    assert.throws(() => parseArgs(['m.json']), err => err.message === USAGE);
    assert.throws(() => parseArgs(['a', 'b', 'c']), err => err.message === USAGE);
    assert.throws(() => parseArgs(['m.json', 'l.csv', '--nope']), /Unknown argument "--nope"/);
    assert.throws(() => parseArgs(['m.json', 'l.csv', '--time']), /--time needs a value/);
    assert.throws(() => parseArgs(['m.json', 'l.csv', '--constructor', 'x']), /Unknown argument/);
});
