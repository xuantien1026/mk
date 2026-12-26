'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { USAGE, parseSizes, parseVariant, parseArgs } = require('../../../src/workflows/nhay_size/options');

test('parseSizes splits on commas and trims', () => {
    assert.deepEqual(parseSizes(' S, M,,1 KID '), ['S', 'M', '1 KID']);
});

test('parseSizes refuses unknown sizes and an empty list', () => {
    assert.throws(() => parseSizes('S,XXL'), /Unknown size "XXL" \(known: 1 KID, .*6XL\)/);
    assert.throws(() => parseSizes(' , '), /--sizes needs at least one size/);
});

test('parseVariant splits POSITION=STYLE at the first =', () => {
    assert.deepEqual(parseVariant('TRUOC=TIM'), ['TRUOC', 'TIM']);
    assert.deepEqual(parseVariant('TAY=A=B'), ['TAY', 'A=B']);
});

test('parseVariant needs both halves', () => {
    for (const bad of ['TIM', '=TIM', 'TRUOC=']) assert.throws(() => parseVariant(bad), /--variant needs POSITION=STYLE/);
});

test('parseArgs reads every flag', () => {
    const o = parseArgs(['--design', 'd.ai', '--rap', 'r.ai', '--sizes', 'S,M', '--variant', 'TRUOC=TIM',
        '--variant', 'TAY=BO', '--order-code', ' MK2611-1 ', '--font', 'f.otf', '--out', 'o.pdf']);
    assert.deepEqual(o, { design: 'd.ai', rap: 'r.ai', sizes: ['S', 'M'], variants: { TRUOC: 'TIM', TAY: 'BO' }, orderCode: 'MK2611-1', font: 'f.otf', out: 'o.pdf' });
});

test('parseArgs needs --design, --rap and --sizes', () => {
    assert.throws(() => parseArgs(['--design', 'd.ai', '--rap', 'r.ai']), err => err.message === USAGE);
    assert.throws(() => parseArgs([]), err => err.message === USAGE);
});

test('parseArgs refuses unknown flags (even object keys) and flags without a value', () => {
    assert.throws(() => parseArgs(['--size', 'S']), /Unknown argument "--size"\nUsage/);
    assert.throws(() => parseArgs(['toString', 'x']), /Unknown argument "toString"/);
    assert.throws(() => parseArgs(['--design']), /--design needs a value/);
});
