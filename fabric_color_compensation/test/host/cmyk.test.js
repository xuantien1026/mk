'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makeHostEnv } = require('../helpers/host_env');
const { assertSame } = require('../helpers/same');
const { cmyk, gray, rgb, spot, illustrator, readColor } = require('../helpers/fake_doc');

const env = makeHostEnv(illustrator());

test('toCmyk reads CMYK, grey and spot colours at their tint', () => {
    assertSame(env.toCmyk(cmyk(1, 2, 3, 4)), [1, 2, 3, 4]);
    assertSame(env.toCmyk(gray(30)), [0, 0, 0, 30]);
    assertSame(env.toCmyk(spot(cmyk(100, 50, 0, 10), 50)), [50, 25, 0, 5]);
});

test('toCmyk gives null for what has no CMYK values', () => {
    for (const color of [undefined, rgb(), spot(rgb()), spot(cmyk(1, 1, 1, 1), 100, 'registration')]) assert.equal(env.toCmyk(color), null);
});

test('makeCmykColor and colorKey', () => {
    assert.deepEqual(readColor(env.makeCmykColor([1, 2, 3, 4])), [1, 2, 3, 4]);
    assert.equal(env.colorKey([0.4, 85.5, 56, 0]), '0-86-56-0');
});

test('sameCmyk allows for rounding', () => {
    assert.deepEqual([env.sameCmyk([1, 2, 3, 4], [1.5, 2, 3, 4]), env.sameCmyk([1, 2, 3, 4], [1, 2, 3, 4.7])], [true, false]);
});
