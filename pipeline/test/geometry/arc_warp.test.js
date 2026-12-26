'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { assertClose } = require('../helpers/approx');
const { arcPoint, arcWarp } = require('../../src/geometry/arc_warp');

test('arcPoint: the ends lie on the arc, the middle at the top', () => {
    const theta = Math.PI / 2, r = 10;
    assertClose(arcPoint(r, theta, [0, 0], 0), [-r * Math.SQRT1_2, r * Math.SQRT1_2]);
    assertClose(arcPoint(r, theta, [0, 0], 1), [r * Math.SQRT1_2, r * Math.SQRT1_2]);
    assertClose(arcPoint(r, theta, [0, 0], 0.5), [0, r], 0.01);
});

test('arcPoint: the cubic stays within 0.03% of the radius for a quarter circle', () => {
    for (let t = 0; t <= 1; t += 0.05) {
        const [x, y] = arcPoint(100, Math.PI / 2, [0, 0], t);
        assertClose(Math.hypot(x, y), 100, 0.03);
    }
});

const BOX = { left: 0, bottom: 0, right: 100, top: 20 };

test('arcWarp: the bottom corners stay; the bottom middle rises to the arc', () => {
    const map = arcWarp(BOX, 0.5);
    assertClose(map([0, 0]), [0, 0], 1e-9);
    assertClose(map([100, 0]), [100, 0], 1e-9);
    const r = 50 / Math.sin(Math.PI / 4);
    assertClose(map([50, 0]), [50, r - r * Math.cos(Math.PI / 4)], 1e-9);
});

test('arcWarp: the top edge is one box-height further out along the radius', () => {
    const map = arcWarp(BOX, 0.5);
    const [x, y] = map([0, 20]);
    const r = 50 / Math.sin(Math.PI / 4);
    assertClose([x, y], [-20 * Math.sin(Math.PI / 4), 20 * Math.cos(Math.PI / 4)], 1e-9);
    assertClose(map([50, 20])[1] - map([50, 0])[1], 20, 1e-9);
    assert.ok(r > 0);
});

test('arcWarp: symmetric about the box centre', () => {
    const map = arcWarp(BOX, 0.34);
    const [lx, ly] = map([20, 7]), [rx, ry] = map([80, 7]);
    assertClose(lx + rx, 100, 1e-9);
    assertClose(ly, ry, 1e-9);
});

// Illustrator's own Warp: Arc 34% of S2883.ai's TEN: straight outline points and where
// Illustrator put them, over the straight text's bounds.
const S2883_BOX = { left: 384.51948137097384, bottom: 1524.65470897, right: 1146.9467345367416, top: 1659.8452800100001 };
const S2883_PAIRS = [
    [[384.5195, 1590.1041], [351.2063, 1580.9955]], [[464.6394, 1548.93], [450.5089, 1586.0559]],
    [[605.3177, 1585.1418], [587.0267, 1669.4775]], [[733.6969, 1639.3253], [727.421, 1742.7733]],
    [[872.501, 1640.2641], [893.2371, 1735.1174]], [[1034.6149, 1548.93], [1048.5498, 1599.6598]],
    [[1146.9467, 1636.777], [1204.0267, 1621.1715]]
];

test('arcWarp matches Illustrator to within 0.02 pt', () => {
    const map = arcWarp(S2883_BOX, 0.34);
    for (const [straight, warped] of S2883_PAIRS) assertClose(map(straight), warped, 0.02);
});

test('arcWarp refuses a bend outside (0, 1]', () => {
    for (const bend of [0, -0.3, 1.2, NaN]) assert.throws(() => arcWarp(BOX, bend), /độ cong/);
});

test('arcWarp refuses a box without area', () => {
    assert.throws(() => arcWarp({ left: 0, bottom: 0, right: 10, top: 0 }, 0.3), /không có kích thước/);
});
