'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { rectPath } = require('../../src/geometry/path');
const { makePaint, makeShape, makeGroup } = require('../../src/elements/element');
const { defaultNester, layoutNest } = require('../../src/sheets/nest');

// A w × h part whose outline is a 1 pt cut line.
const part = (key, w, h, item) => ({
    key, label: key, item,
    element: makeGroup([makeShape(rectPath({ left: 0, bottom: 0, right: w, top: h }), makePaint({ stroke: [0, 0, 0, 1], strokeWidth: 1 }))], key)
});

test('layoutNest sends the job and the run options to the nester, and maps its result', async () => {
    const calls = [];
    const fake = async (job, opts) => {
        calls.push([job, opts]);
        return { sheets: 1, fitness: 1, evaluations: 3, placements: [{ part: 0, sheet: 0, x: 0, y: 0, rot: 0 }] };
    };
    const onProgress = () => {};
    const layout = await layoutNest([part('M_FRONT', 10, 10, 'a')], { timeLimit: 2, threads: 0, seed: 5, onProgress }, fake);
    assert.deepEqual(layout, { sheets: 1, evaluations: 3, placements: [{ sheet: 0, x: 0, y: 0, rot: 0, item: 'a' }] });
    assert.equal(calls[0][0].timeLimit, 2);
    assert.deepEqual(calls[0][1], { onProgress, threads: 0, seed: 5 });
});

test('no parts: no sheets, and the nester is not run', async () => {
    assert.deepEqual(await layoutNest([], {}, () => assert.fail('ran')), { sheets: 0, placements: [], evaluations: 0 });
});

test('the real nester places small parts on one sheet, a gap apart', async () => {
    const spec = { width: 100, height: 100, gap: 4 };
    const parts = [part('A', 40, 30, 'a'), part('B', 40, 30, 'b'), part('C', 40, 30, 'c')];
    const layout = await layoutNest(parts, { spec, timeLimit: 0.2, threads: 0 }, defaultNester());
    assert.equal(layout.sheets, 1);
    assert.equal(layout.placements.length, 3);
    // 41 × 31 visible boxes: never overlapping, kept the gap apart (less the nester's 0.5 mm simplification slack)
    const ps = layout.placements;
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
        const a = ps[i], b = ps[j], g = 4 - 0.01;
        assert.ok(a.x + 41 + g <= b.x || b.x + 41 + g <= a.x || a.y + 31 + g <= b.y || b.y + 31 + g <= a.y);
    }
});
