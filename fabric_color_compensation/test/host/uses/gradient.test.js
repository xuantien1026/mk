'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makeHostEnv } = require('../../helpers/host_env');
const { assertSame } = require('../../helpers/same');
const { cmyk, rgb, gray, gradient, gradientColor, illustrator } = require('../../helpers/fake_doc');

const env = makeHostEnv(illustrator());

test('readGradient copies the stops', () => {
    const { type, stops } = env.readGradient(gradient('G', [cmyk(1.5, 0, 0, 0), gray(40), rgb()]));
    assert.equal(type, 'linear');
    assertSame(Array.from(stops, s => [s.cmyk, s.exact, s.ramp, s.middle, s.opacity]), [
        [[1.5, 0, 0, 0], [1.5, 0, 0, 0], 0, 50, 100], [[0, 0, 0, 40], null, 50, 50, 100], [null, null, 100, 50, 100]
    ]);
});

test('the signature tells apart gradients of the same name', () => {
    const signature = colors => env.readGradient(gradient('G', colors)).signature;
    const a = signature([cmyk(1, 0, 0, 0), rgb()]);
    assert.equal(signature([cmyk(1, 0, 0, 0), rgb()]), a);
    assert.notEqual(signature([cmyk(2, 0, 0, 0), rgb()]), a);
});

test('gradientGeometry keeps what the colour gives', () => {
    const color = gradientColor(null, { angle: 45, length: 7 });
    Object.defineProperty(color, 'matrix', { get() { throw new Error('no'); } });
    assertSame(env.gradientGeometry(color), { angle: 45, length: 7 });
});
