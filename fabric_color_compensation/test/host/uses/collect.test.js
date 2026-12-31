'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makeHostEnv } = require('../../helpers/host_env');
const { assertSame } = require('../../helpers/same');
const { cmyk, rgb, pattern, gradient, gradientColor, illustrator, item, path, compound, group, text, layer, makeDoc } = require('../../helpers/fake_doc');

const RED = cmyk(0, 100, 100, 0), BLUE = cmyk(100, 50, 0, 0);

function collect(items, { sleep = () => {}, beforeText } = {}) {
    const doc = makeDoc([layer(items)]);
    return makeHostEnv({ ...illustrator(doc), $: { sleep } }).collectColorUses(doc, items, beforeText);
}

const brief = found => Array.from(found.uses, u => [u.kind, u.id, u.property, u.cmyk || (u.characters ? Array.from(u.characters, c => [c.index, c.cmyk || c.gradient.type]) : u.gradient.type)]);

test('paths: fill with its area, and stroke', () => {
    const found = collect([path({ fill: RED, stroke: BLUE }), path()]);
    assertSame(brief(found), [['path', 1, 'fillColor', [0, 100, 100, 0]], ['path', 1, 'strokeColor', [100, 50, 0, 0]]]);
    assertSame(Array.from(found.uses, u => u.area), [100, 0]);
});

test('compound paths are read by their first path; one without paths has no colours', () => {
    const first = path({ fill: RED }), it = compound([first, path({ fill: BLUE })]);
    const found = collect([it, compound([])]);
    assertSame(brief(found), [['path', 1, 'fillColor', [0, 100, 100, 0]]]);
    assert.deepEqual([found.uses[0].item, found.uses[0].target, found.uses[0].area], [it, first, 50]);
});

test('groups are read inside, except the panel’s overlays', () => {
    const found = collect([group([group([path({ fill: RED })])]), path({ fill: BLUE, name: 'BU MAU - PHU TRANG' })]);
    assert.equal(found.uses.length, 1);
});

test('a gradient shared by two items is read once', () => {
    const shared = gradient('G', [RED, rgb()]);
    const found = collect([path({ fill: gradientColor(shared) }), path({ stroke: gradientColor(shared) })]);
    assertSame(brief(found), [['gradient', 1, 'fillColor', 'linear'], ['gradient', 2, 'strokeColor', 'linear']]);
    assert.equal(found.uses[0].gradient, found.uses[1].gradient);
    assert.equal(found.notCmyk, 1);
});

test('what cannot be replaced is left over, once per item, unless it is covered', () => {
    const images = ['RasterItem', 'PlacedItem', 'SymbolItem', 'MeshItem', 'PluginItem'].map((t, i) => item(t, { geometricBounds: [i * 50, 10, i * 50 + 10, 0] }));
    const covered = item('RasterItem', { geometricBounds: [900, 10, 910, 0] });
    const overlay = item('GroupItem', { name: 'BU MAU - PHU TRANG', geometricBounds: [900, 10, 910, 0], pageItems: [] });
    const tiled = path({ fill: pattern(), stroke: pattern() }), tiledStroke = path({ stroke: pattern() });
    const tiledText = text([{ fill: pattern() }, { fill: pattern() }]);
    const found = collect([...images, covered, overlay, tiled, tiledStroke, tiledText]);
    assert.deepEqual(Array.from(found.leftovers, l => l.item), [...images, tiled, tiledText]);
    assert.equal(found.covered, 1);
});

test('colours that are not CMYK are counted; unknown items are passed over', () => {
    const found = collect([path({ fill: rgb() }), item('GraphItem')]);
    assert.deepEqual([found.uses.length, found.notCmyk, found.unread], [0, 1, 0]);
});

test('text: solid colours and gradients by character, with the first gradient’s geometry', () => {
    const g = gradient('G', [RED, BLUE]);
    const found = collect([text([{ fill: RED }, { fill: gradientColor(g, { angle: 30 }) }, { fill: BLUE, stroke: RED }, { fill: gradientColor(g, { angle: 60 }) }])]);
    assertSame(brief(found), [
        ['text', 1, 'fillColor', [[0, [0, 100, 100, 0]], [2, [100, 50, 0, 0]]]],
        ['textGradient', 1, 'fillColor', [[1, 'linear'], [3, 'linear']]],
        ['text', 1, 'strokeColor', [[2, [0, 100, 100, 0]]]]
    ]);
    assert.deepEqual([found.uses[1].geometry.angle, found.uses[1].length], [30, 4]);
});

test('text coloured in its Appearance is read as shown', () => {
    const shown = [text([{ fill: BLUE }], { appearance: { fill: RED, stroke: BLUE } }), text([{ fill: RED }], { appearance: { fill: RED, stroke: BLUE } }), text([{ fill: BLUE }], { appearance: { fill: RED } })];
    assertSame(brief(collect(shown)), [
        ['appearance', 1, 'fillColor', [0, 100, 100, 0]], ['appearance', 1, 'strokeColor', [100, 50, 0, 0]],
        ['appearance', 2, 'fillColor', [0, 100, 100, 0]], ['appearance', 2, 'strokeColor', [100, 50, 0, 0]],
        ['appearance', 3, 'fillColor', [0, 100, 100, 0]]
    ]);
});

test('beforeText is called for text only', () => {
    const frame = text([{ fill: RED }]), seen = [];
    collect([path({ fill: RED }), frame], { beforeText: f => seen.push(f) });
    assert.deepEqual(seen, [frame]);
});

// Text whose first character fails to give its colour `failures` times.
function failingText(failures) {
    const frame = text([{ fill: RED }]), attributes = frame.textRanges[0].characterAttributes;
    let left = failures;
    frame.textRanges[0] = { get characterAttributes() { if (left-- > 0) throw new Error('an Illustrator error occurred'); return attributes; } };
    return frame;
}

// Looking for an Appearance reads the character twice first (fill only, as it has no stroke).
test('a character that fails to read is tried again after a moment', () => {
    let slept = 0;
    assert.equal(collect([failingText(4)], { sleep: () => { slept++; } }).uses.length, 1);
    assert.ok(slept > 0);
});

test('an item that keeps failing is counted, and the others are still read', () => {
    const found = collect([failingText(99), path({ fill: BLUE })]);
    assert.deepEqual([found.unread, brief(found).filter(([kind]) => kind === 'path').length], [1, 1]);
});
