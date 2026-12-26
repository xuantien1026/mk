'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parseOps } = require('../../src/readers/content_ops');
const { emptyPath, closeSubpath, addSegment, pagePaths } = require('../../src/readers/page_paths');
const { lineTo } = require('../../src/geometry/path');

const paths = (content, names = { '/MC0': 'SO_AO' }) => pagePaths(parseOps(content), names);

test('closeSubpath and addSegment build the path; closing nothing changes nothing', () => {
    assert.deepEqual(closeSubpath(emptyPath(), true), emptyPath());
    const p = addSegment({ ...emptyPath(), start: [0, 0], current: [0, 0] }, lineTo([1, 0]));
    assert.deepEqual(closeSubpath(p, true), { done: [{ start: [0, 0], segments: [{ to: [1, 0] }], closed: true }], start: null, segments: [], current: [0, 0] });
});

test('pagePaths: every painted path in page space, with its paint state and layer', () => {
    const [a, b] = paths('/OC /MC0 BDC q 2 0 0 2 10 0 cm 0 0 1 rg 1 1 m 2 1 l 2 2 1 2 0 2 c h f Q 0 0 1 RG 3 w 0 0 m 5 5 l S EMC');
    assert.deepEqual([a.kind, a.op, a.layer, a.fill, b.stroke, b.lineWidth], ['path', 'f', 'SO_AO', [0, 0, 1], [0, 0, 1], 3]);
    assert.deepEqual(a.path.subpaths, [{ start: [12, 2], segments: [{ to: [14, 2] }, { c1: [14, 4], c2: [12, 4], to: [10, 4] }], closed: true }]);
    assert.deepEqual(b.path.subpaths, [{ start: [0, 0], segments: [{ to: [5, 5] }], closed: false }]);
});

test('pagePaths: v and y curves, rectangles, and several subpaths in one path', () => {
    const [p] = paths('0 0 m 1 1 2 2 v 3 3 4 4 y 10 10 2 3 re f*');
    const [first, rect] = p.path.subpaths;
    assert.deepEqual(first.segments, [{ c1: [0, 0], c2: [1, 1], to: [2, 2] }, { c1: [3, 3], c2: [4, 4], to: [4, 4] }]);
    assert.deepEqual(rect, { start: [10, 10], segments: [{ to: [12, 10] }, { to: [12, 13] }, { to: [10, 13] }], closed: true });
    assert.equal(p.layer, null);
});

test('pagePaths: an unpainted path is dropped; a clip comes with its path; images, shadings and forms are reported', () => {
    const out = paths('/OC /MC0 BDC 0 0 m 1 1 l n 0 0 5 5 re W n /Im1 Do /Sh1 sh BI EMC /Tag BMC 1 1 m 2 2 l S EMC');
    assert.deepEqual(out.map(e => e.kind), ['W', 'Do', 'sh', 'BI', 'path']);
    assert.equal(out[0].path.subpaths.length, 1);
    assert.equal(out[1].layer, 'SO_AO');
    assert.equal(out[4].layer, null, 'a marked-content tag that is not a layer');
    const [tagged, unnamed] = paths('/Span <<>> BDC 0 0 m 1 1 l S EMC /OC /MC9 BDC 0 0 m 1 1 l S EMC');
    assert.deepEqual([tagged.layer, unnamed.layer], [null, '/MC9'], 'a BDC that is not /OC, and a layer the page does not name');
});
