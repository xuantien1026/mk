'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makeHostEnv } = require('../../helpers/host_env');
const { cmyk, illustrator, text, layer, makeDoc } = require('../../helpers/fake_doc');

const env = makeHostEnv(illustrator());
const RED = cmyk(0, 100, 100, 0);

test('shownCmyk is null when the selection has no single colour', () => {
    assert.equal(env.shownCmyk({ defaultFilled: true, get defaultFillColor() { throw new Error('mixed'); } }, 'fillColor'), null);
});

test('appearancePaint: null for empty text, and for text that cannot be selected', () => {
    const empty = text([]), locked = text([{ fill: cmyk(1, 1, 1, 1) }], { appearance: { fill: RED }, locked: true });
    const doc = makeDoc([layer([empty, locked])]);
    assert.deepEqual([env.appearancePaint(doc, empty), env.appearancePaint(doc, locked)], [null, null]);
});

test('only the first 40 characters are compared', () => {
    const ranges = Array.from({ length: 41 }, (_, i) => ({ characterAttributes: { fillColor: i === 40 ? RED : cmyk(1, 1, 1, 1) } }));
    assert.equal(env.someCharacterHas(ranges, 'fillColor', [0, 100, 100, 0]), false);
    assert.equal(env.someCharacterHas(ranges.slice(1), 'fillColor', [0, 100, 100, 0]), true);
});

test('a character that cannot be read has no colour', () => {
    assert.equal(env.characterCmyk({ get characterAttributes() { throw new Error('no'); } }, 'fillColor'), null);
});
