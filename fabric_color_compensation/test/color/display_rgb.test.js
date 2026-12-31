'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { displayRgb, cssColor } = require('../../src/color/display_rgb');
const { V35 } = require('../helpers/v35');

test('displayRgb gives the table entries, and mixes between them', () => {
    assert.deepEqual(displayRgb([0, 0, 0, 0]), [255, 255, 255]);
    assert.deepEqual(displayRgb([0, 0, 0, 25]), [0xc6, 0xc8, 0xca]);
    assert.deepEqual(displayRgb([0, 0, 25, 0]), [0xff, 0xfa, 0xcb]);
    assert.deepEqual(displayRgb([0, 0, 0, 12.5]), [227, 228, 229]);
});

test('cssColor matches 3.5', () => {
    V35.colors.forEach((c, i) => assert.equal(cssColor(c), V35.rgb[i].replaceAll(' ', '')));
});
