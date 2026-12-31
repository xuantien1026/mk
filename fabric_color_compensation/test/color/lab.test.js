'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { linearLight, labCurve, rgbToLab, chroma } = require('../../src/color/lab');
const { displayRgb } = require('../../src/color/display_rgb');
const { V35, assertClose } = require('../helpers/v35');

test('linearLight and labCurve are straight near black and curved above', () => {
    assertClose([linearLight(0), linearLight(5.1), linearLight(255)], [0, 0.02 / 12.92, 1]);
    assertClose([labCurve(0), labCurve(0.001), labCurve(0.125)], [16 / 116, 0.007787 + 16 / 116, 0.5]);
});

test('rgbToLab: black and white', () => {
    assertClose(rgbToLab([0, 0, 0]), [0, 0, 0]);
    assertClose(rgbToLab([255, 255, 255]), [100, 0, 0], 0.02);
});

test('rgbToLab matches 3.5', () => {
    V35.colors.forEach((c, i) => assertClose(rgbToLab(displayRgb(c)), V35.lab[i]));
});

test('chroma is the distance from grey', () => {
    assert.equal(chroma([50, 3, -4]), 5);
});
