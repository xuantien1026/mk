'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makeHostEnv } = require('../../helpers/host_env');
const { assertSame } = require('../../helpers/same');
const { cmyk, rgb, spot, gradient, gradientColor, readColor, illustrator, item, path, compound, group, text, layer, makeDoc } = require('../../helpers/fake_doc');

const RED = cmyk(0, 100, 100, 0), BLUE = cmyk(100, 50, 0, 0);
const RED_TO = [5, 90, 80, 0], BLUE_TO = [90, 40, 0, 5];
const NO_OVERLAYS = { covered: 0, failed: 0, skipped: 0 };
const SWAP = [{ from: [0, 100, 100, 0], to: RED_TO }];
const BOTH = [...SWAP, { from: [100, 50, 0, 0], to: BLUE_TO }];

function replace(items, replacements = SWAP, options = { wholeFile: true, mark: false }, selected) {
    const doc = makeDoc([layer(items)], { selected });
    return { doc, result: makeHostEnv(illustrator(doc)).replaceColors(replacements, options) };
}

const fillsOf = frame => frame.textRanges.map(r => readColor(r.characterAttributes.fillColor));
const stopsOf = it => it.fillColor.gradient.gradientStops.map(s => readColor(s.color));

test('paths, compound paths, spot colours and strokes get the new colour; others stay', () => {
    const a = path({ fill: RED, stroke: BLUE }), first = path({ fill: spot(RED) }), other = path({ fill: BLUE });
    const { result } = replace([group([a]), compound([first]), other]);
    assert.deepEqual([a.fillColor, a.strokeColor, first.fillColor, other.fillColor].map(readColor), [RED_TO, [100, 50, 0, 0], RED_TO, [100, 50, 0, 0]]);
    assertSame(result, { items: 2, failed: 0, leftovers: 0, overlays: NO_OVERLAYS, notCmyk: 0, unread: 0 });
});

test('two colours can trade places', () => {
    const a = path({ fill: RED, stroke: BLUE });
    const { result } = replace([a], [{ from: [0, 100, 100, 0], to: [100, 50, 0, 0] }, { from: [100, 50, 0, 0], to: [0, 100, 100, 0] }]);
    assert.deepEqual([readColor(a.fillColor), readColor(a.strokeColor)], [[100, 50, 0, 0], [0, 100, 100, 0]]);
    assert.equal(result.items, 1);
});

test('only the selection changes, and it is selected again after', () => {
    const a = path({ fill: RED }), b = path({ fill: RED });
    const { doc } = replace([a, b], SWAP, { wholeFile: false }, [a]);
    assert.deepEqual([a, b].map(p => readColor(p.fillColor)), [RED_TO, [0, 100, 100, 0]]);
    assert.deepEqual([...doc.selection], [a]);
});

test('locked artwork changes and is locked again', () => {
    const a = path({ fill: RED, locked: true }), frame = text([{ fill: RED }]), g = group([frame], { locked: true });
    const { result } = replace([a, g]);
    assert.deepEqual([readColor(a.fillColor), fillsOf(frame), a.locked, g.locked, result.failed], [RED_TO, [RED_TO], true, true, 0]);
});

test('text: one colour at once, several by character', () => {
    const plain = text([{ fill: RED }, { fill: RED }]), mixed = text([{ fill: RED }, { fill: BLUE }, { fill: rgb() }]), partly = text([{ fill: BLUE }, { fill: RED }]);
    replace([plain, mixed], BOTH);
    replace([partly]);
    assert.deepEqual([fillsOf(plain), fillsOf(mixed), fillsOf(partly)], [[RED_TO, RED_TO], [RED_TO, BLUE_TO, 'RGBColor'], [[100, 50, 0, 0], RED_TO]]);
    const two = text([{ fill: RED }, { fill: BLUE }]);
    replace([two], BOTH);
    assert.deepEqual(fillsOf(two), [RED_TO, BLUE_TO]);
});

test('text coloured in its Appearance changes there', () => {
    const frame = text([{ fill: BLUE }], { appearance: { fill: RED, stroke: BLUE } });
    replace([frame], BOTH);
    assert.deepEqual([readColor(frame.shown.fillColor), readColor(frame.shown.strokeColor), fillsOf(frame)], [RED_TO, BLUE_TO, [[100, 50, 0, 0]]]);
});

test('a gradient is copied, once, so artwork outside the selection keeps its own', () => {
    const shared = gradient('G', [RED, spot(BLUE), cmyk(1.5, 0, 0, 0)]);
    const [a, b, outside] = [1, 2, 3].map(angle => path({ fill: gradientColor(shared, { angle }) }));
    const { doc, result } = replace([a, b, outside], SWAP, { wholeFile: false }, [a, b]);
    assert.deepEqual(stopsOf(a), [RED_TO, 'SpotColor', [1.5, 0, 0, 0]]);
    assert.deepEqual([a.fillColor.angle, b.fillColor.angle, outside.fillColor.gradient, doc.gradients.length, result.items], [1, 2, shared, 1, 2]);
    assert.equal(b.fillColor.gradient, a.fillColor.gradient);
});

test('a gradient without the colour stays', () => {
    const g = gradient('G', [BLUE, rgb()]), it = path({ fill: gradientColor(g) });
    replace([it, path({ fill: RED })]);
    assert.equal(it.fillColor.gradient, g);
});

test('text gradients: a whole frame at once, or by character', () => {
    const g = gradient('G', [RED, BLUE]), other = gradient('H', [RED, RED]), kept = gradient('K', [BLUE, BLUE]);
    const names = gs => gs.map(x => ({ fill: gradientColor(x) }));
    const whole = text(names([g, g])), mixed = text(names([g, other])), partly = text(names([kept, g]));
    const { result } = replace([whole, mixed, partly]);
    assert.deepEqual(fillsOf(whole), ['New Gradient 1', 'New Gradient 1']);
    assert.deepEqual(fillsOf(mixed), ['New Gradient 1', 'New Gradient 2']);
    assert.deepEqual(fillsOf(partly), ['K', 'New Gradient 1']);
    assert.equal(result.items, 3);
});

test('mark marks the file', () => {
    const { doc } = replace([path({ fill: RED })], SWAP, { wholeFile: true, mark: true });
    assert.equal(doc.swatches.length, 2);
});

test('what does not work is counted and the rest goes on', () => {
    const broken = path({ fill: RED });
    Object.defineProperty(broken, 'fillColor', { get: () => RED, set: () => { throw new Error('no'); } });
    const { result } = replace([broken, item('RasterItem'), path({ fill: RED })]);
    assertSame(result, { items: 1, failed: 1, leftovers: 1, overlays: NO_OVERLAYS, notCmyk: 0, unread: 0 });
});

test('nothing to replace is an error, and locks are still put back', () => {
    const frame = text([{ fill: BLUE }], { locked: true });
    assert.throws(() => replace([frame]), /Không tìm thấy màu nào/);
    assert.equal(frame.locked, true);
    assert.throws(() => replace([], SWAP, { wholeFile: false }), /Vùng chọn đã mất/);
});
