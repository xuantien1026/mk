'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makeHostEnv } = require('../../helpers/host_env');
const { assertSame } = require('../../helpers/same');
const { cmyk, rgb, gradient, gradientColor, illustrator, item, path, text, layer, makeDoc } = require('../../helpers/fake_doc');

const RED = cmyk(0, 100, 100, 0), BLUE = cmyk(100, 50, 0, 0), GREEN = cmyk(80, 0, 100, 0);

function scan(items, wholeFile = true, options) {
    const doc = makeDoc([layer(items)], options);
    return { doc, result: makeHostEnv(illustrator(doc)).scanColors(wholeFile) };
}

test('scanColors counts items per colour: largest area first, then most items', () => {
    const { result } = scan([
        path({ stroke: GREEN }), path({ stroke: BLUE }), path({ stroke: BLUE }),
        path({ fill: RED, stroke: RED, area: 500 }), path({ fill: RED, area: 1 })
    ]);
    assertSame(result, { compensated: false, colors: [{ key: '0-100-100-0', items: 2 }, { key: '100-50-0-0', items: 2 }, { key: '80-0-100-0', items: 1 }], leftovers: 0, covered: 0, notCmyk: 0, unread: 0 });
});

test('scanColors counts a shared gradient once, and text by frame', () => {
    const g = gradientColor(gradient('G', [RED, rgb()]));
    const { result } = scan([path({ fill: g }), path({ fill: g }), text([{ fill: BLUE }, { fill: BLUE }, { fill: g }]), item('RasterItem')]);
    assertSame(result.colors, [{ key: '0-100-100-0', items: 1 }, { key: '100-50-0-0', items: 1 }]);
    assert.deepEqual([result.leftovers, result.notCmyk], [1, 1]);
});

test('scanColors reads the selection and leaves it as it was', () => {
    const frame = text([{ fill: RED }]), other = path({ fill: BLUE });
    const { doc, result } = scan([frame, other], false, { selected: [frame] });
    assertSame(result.colors, [{ key: '0-100-100-0', items: 1 }]);
    assert.deepEqual([...doc.selection], [frame]);
});

test('scanColors needs a selection', () => {
    assert.throws(() => scan([path({ fill: RED })], false), /quét chọn thiết kế trước/);
});
