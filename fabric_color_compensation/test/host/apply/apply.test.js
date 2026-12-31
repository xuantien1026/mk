'use strict';
// What Illustrator does wrong now and then, which the fake document does not do itself.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makeHostEnv } = require('../../helpers/host_env');
const { cmyk, gradient, gradientColor, readColor, illustrator, text, layer, makeDoc } = require('../../helpers/fake_doc');

const env = makeHostEnv(illustrator());
const RED = cmyk(0, 100, 100, 0);

test('applyAppearance fails when the text cannot be selected or the colour does not change', () => {
    const change = { use: { item: {}, property: 'fillColor' }, to: [1, 2, 3, 4] };
    const stubborn = color => ({ selection: [1], get defaultFillColor() { return color; }, set defaultFillColor(_) {} });
    assert.throws(() => env.applyAppearance({ doc: { selection: null } }, change), /khong chon duoc/);
    for (const color of [RED, null]) {
        const doc = Object.defineProperty(stubborn(color), 'selection', { get: () => [1], set() {} });
        assert.throws(() => env.applyAppearance({ doc }, change), /mau khong doi/);
    }
});

test('writeStop goes on when a stop refuses its middle point or opacity', () => {
    const stop = { set midPoint(_) { throw new Error('no'); } };
    env.writeStop(stop, { cmyk: [0, 100, 100, 0], exact: [0, 100, 100, 0], ramp: 10, middle: 50, opacity: 80 }, {}, false);
    assert.deepEqual([stop.rampPoint, stop.opacity, readColor(stop.color)], [10, 80, [0, 100, 100, 0]]);
});

// A frame with one gradient over both characters, and what applying a copy needs.
function wholeText(options) {
    const old = gradient('Old', [RED, RED]), copy = gradient('Copy', [RED, RED]);
    const frame = text([{ fill: gradientColor(old) }, { fill: gradientColor(old) }], options);
    const doc = makeDoc([layer([frame])]);
    return { frame, copy, context: { doc, unlocked: [] }, use: { item: frame, property: 'fillColor', geometry: { angle: 30 } } };
}
const names = frame => frame.textRanges.map(r => readColor(r.characterAttributes.fillColor));

test('through the selection, text without a current gradient gets a new one with the old geometry', () => {
    const { frame, copy, context, use } = wholeText({ appearance: { fill: RED } });
    env.applyWholeTextGradient(context, use, copy);
    assert.deepEqual([readColor(frame.shown.fillColor), frame.shown.fillColor.angle], ['Copy', 30]);
});

test('on the characters, when the text cannot be selected', () => {
    const { frame, copy, context, use } = wholeText();
    Object.defineProperty(context, 'doc', { value: { selection: null } });
    env.applyWholeTextGradient(context, use, copy);
    assert.deepEqual(names(frame), ['Copy', 'Copy']);
});

test('with a new gradient colour, when the characters’ own cannot be changed', () => {
    let value = null;
    const attributes = { get fillColor() { if (!value) throw new Error('an Illustrator error occurred'); return value; }, set fillColor(c) { value = c; } };
    const use = { item: { textRange: { characterAttributes: attributes } }, property: 'fillColor', geometry: { angle: 30 } };
    env.applyWholeTextGradient({ doc: { selection: null }, unlocked: [] }, use, { name: 'Copy' });
    assert.deepEqual([value.gradient.name, value.angle], ['Copy', 30]);
});

test('an error when no way works', () => {
    const attributes = { get fillColor() { throw new Error('no'); }, set fillColor(_) {} };
    const use = { item: { textRange: { characterAttributes: attributes } }, property: 'fillColor', geometry: {} };
    assert.throws(() => env.applyWholeTextGradient({ doc: { selection: null }, unlocked: [] }, use, { name: 'Copy' }), /khong doi/);
});
