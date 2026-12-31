'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makeHostEnv } = require('../../helpers/host_env');
const { assertSame } = require('../../helpers/same');
const { readColor } = require('../../helpers/fake_doc');
const { art, tracingEnv } = require('../../helpers/fake_tracing');

const env = makeHostEnv();

test('growBox, pictureMargin', () => {
    assertSame(env.growBox([0, 10, 20, 0], 2), [-2, 12, 22, -2]);
    assert.deepEqual([env.pictureMargin([0, 10, 20, 0]), env.pictureMargin([0, 1000, 20, 0])], [2, 20]);
});

test('pictureResolution: 3000 pixels at most, between 72 and 300 per inch', () => {
    assert.deepEqual([100, 1440, 9000].map(w => env.pictureResolution([0, 10, w, 0])), [300, 150, 72]);
});

test('pictureOnBackdrop: a full-strength copy on a plain background larger than the picture', () => {
    const image = art('RasterItem', { visibleBounds: [0, 100, 200, 0], blendingMode: 'multiply' });
    const { doc, globals, shots } = tracingEnv([image], []), layer = doc.layers.add();
    const { box, margin } = makeHostEnv(globals).pictureOnBackdrop(doc, image, layer, [0, 0, 0, 100]);
    assertSame([box, margin], [[0, 100, 200, 0], 4]);
    const [{ backdrop, contents, options }] = shots;
    assertSame([readColor(backdrop), contents, shots[0].box], [[0, 0, 0, 100], [['RasterItem', 100], ['PathItem', 50]], [-4, 104, 204, -4]]);
    assert.deepEqual([options.resolution, options.colorModel, options.transparency], [300, 'gray', false]);
    assert.equal(image.opacity, 50, 'the original is unchanged');
});
