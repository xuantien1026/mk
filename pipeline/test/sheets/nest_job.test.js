'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { rectPath } = require('../../src/geometry/path');
const { makePaint, makeShape, makeGroup } = require('../../src/elements/element');
const { SIZES } = require('../../src/domain/names');
const { SHEET_SPEC } = require('../../src/sheets/spec');
const { DEFAULT_TIME_LIMIT, shapesOf, soPairs, nestStages, nestJob, layoutOfResult } = require('../../src/sheets/nest_job');

const outlined = (w, h) => makeGroup([makeShape(rectPath({ left: 0, bottom: 0, right: w, top: h }), makePaint({ fill: [0, 0, 0, 1] }))], 'p');
const it = (size, n, side, numbered = false) => ({ size, n, side, numbered });

test('shapesOf traces one shape per key, from its first part', () => {
    const shapes = shapesOf([{ key: 'M_FRONT', element: outlined(10, 20) }, { key: 'M_FRONT', element: outlined(99, 99) }, { key: 'M_BACK', element: outlined(5, 5) }]);
    assert.deepEqual(Object.keys(shapes), ['M_FRONT', 'M_BACK']);
    assert.equal(shapes.M_FRONT.w, 10);
});

test('soPairs pairs each order\'s front and back when a front of that size is numbered', () => {
    const items = [it('M', 1, 'FRONT'), it('M', 1, 'BACK'), it('M', 2, 'FRONT', true), it('M', 2, 'BACK'),
        it('L', 1, 'FRONT'), it('L', 1, 'BACK'), it('S', 1, 'BACK'), it('M', 1, 'LEFT_SLEEVE')];
    assert.deepEqual(soPairs(items), [[0, 1], [2, 3]]);
    assert.deepEqual(soPairs([]), []);
});

test('nestStages: pants after shirts, size by size, or both; neither gives none', () => {
    const items = [it('L', 1, 'FRONT'), it('L', 1, 'LEFT_PANT'), it('S', 1, 'BACK'), it('S', 1, 'RIGHT_PANT_2')];
    assert.equal(nestStages(items), null);
    assert.deepEqual(nestStages(items, { shirtsFirst: true }), [0, 1, 0, 1]);
    const L = 2 * SIZES.indexOf('L'), S = 2 * SIZES.indexOf('S');
    assert.deepEqual(nestStages(items, { bySize: true }), [L, L, S, S]);
    assert.deepEqual(nestStages(items, { shirtsFirst: true, bySize: true }), [L, L + 1, S, S + 1]);
});

test('nestJob: the sheet, the gap, both rotations, shared shapes, pairs, and stages when asked', () => {
    const parts = [{ key: 'M_FRONT', element: outlined(10, 20), item: it('M', 1, 'FRONT', true) },
        { key: 'M_BACK', element: outlined(10, 20), item: it('M', 1, 'BACK') }];
    const job = nestJob(parts);
    assert.deepEqual(job.sheet, { w: SHEET_SPEC.width, h: SHEET_SPEC.height });
    assert.equal(job.gap, SHEET_SPEC.gap);
    assert.deepEqual(job.rotations, [0, 180]);
    assert.equal(job.timeLimit, DEFAULT_TIME_LIMIT);
    assert.deepEqual(job.parts, [{ shape: 'M_FRONT' }, { shape: 'M_BACK' }]);
    assert.deepEqual(job.pairs, [[0, 1]]);
    assert.equal('stages' in job, false);
    const custom = nestJob(parts, { spec: { width: 1, height: 2, gap: 3 }, timeLimit: 5, shirtsFirst: true });
    assert.deepEqual([custom.sheet, custom.gap, custom.timeLimit, custom.stages], [{ w: 1, h: 2 }, 3, 5, [0, 0]]);
});

test('layoutOfResult maps the nester\'s parts back to their items', () => {
    const parts = [{ item: 'a' }, { item: 'b' }];
    const result = { sheets: 2, fitness: 1, evaluations: 7, placements: [{ part: 1, sheet: 1, x: 3, y: 4, rot: 180 }, { part: 0, sheet: 0, x: 0, y: 0, rot: 0 }] };
    assert.deepEqual(layoutOfResult(result, parts), {
        sheets: 2, evaluations: 7,
        placements: [{ sheet: 1, x: 3, y: 4, rot: 180, item: 'b' }, { sheet: 0, x: 0, y: 0, rot: 0, item: 'a' }]
    });
});
