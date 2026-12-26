'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { designPdf } = require('../helpers/pdf_fixtures');
const { layersOnPage, pageProblems, readDesign } = require('../../src/readers/design');

const KNOWN = ['THAN_TRUOC', 'THAN_SAU', 'SO_AO'];
const DRAW = '0 0 m 10 10 l S';

test('readDesign gives one placed element per part, sized like its artboard', async () => {
    const doc = await designPdf([
        { size: [300, 400], layers: [['THAN_SAU', DRAW]] },
        { size: [100, 50], layers: [['THAN_TRUOC', DRAW], ['SO_AO', '']] }
    ]);
    const parts = readDesign(doc, KNOWN);
    assert.deepEqual([...parts.keys()], ['THAN_SAU', 'THAN_TRUOC']);
    const back = parts.get('THAN_SAU');
    assert.deepEqual([back.kind, back.name, back.width, back.height], ['placed', 'THAN_SAU', 300, 400]);
    assert.equal(back.source.doc, doc);
    assert.equal(parts.get('THAN_TRUOC').source.pageIndex, 1);
});

test('pages without any part (empty, or only empty layers) are skipped', async () => {
    const doc = await designPdf([{ size: [10, 10] }, { size: [10, 10], layers: [['THAN_SAU', '   ']] }]);
    assert.equal(readDesign(doc, KNOWN).size, 0);
});

test('every problem is reported at once', async () => {
    const doc = await designPdf([
        { size: [10, 10], layers: [['Layer 1', DRAW], ['THAN_SAU', DRAW]] },
        { size: [10, 10], layers: [['THAN_TRUOC', DRAW], ['SO_AO', DRAW]] },
        { size: [10, 10], layers: [['THAN_SAU', DRAW]] }
    ]);
    assert.throws(() => readDesign(doc, KNOWN), err => {
        assert.match(err.message, /không đúng quy ước/);
        assert.match(err.message, /Trang 1: lớp không hợp lệ có nội dung: Layer 1/);
        assert.match(err.message, /Trang 2: có nhiều phần trên cùng một artboard: THAN_TRUOC, SO_AO/);
        assert.match(err.message, /THAN_SAU xuất hiện trên nhiều artboard \(trang 1 và 3\)/);
        return true;
    });
});

test('layersOnPage splits drawn layers into known and unknown', async () => {
    const doc = await designPdf([{ size: [10, 10], layers: [['THAN_SAU', DRAW], ['X', DRAW], ['SO_AO', '']] }]);
    assert.deepEqual(layersOnPage(doc.getPage(0), KNOWN), { known: ['THAN_SAU'], unknown: ['X'] });
});

test('pageProblems is empty for a page with one new part', () => {
    assert.deepEqual(pageProblems(1, { known: ['THAN_SAU'], unknown: [] }, new Map()), []);
});

test('the TEN and SO layers may draw over a part', async () => {
    const doc = await designPdf([{ size: [10, 10], layers: [['THAN_SAU', DRAW], ['TEN', DRAW], ['SO', DRAW]] }]);
    assert.deepEqual(layersOnPage(doc.getPage(0), KNOWN), { known: ['THAN_SAU'], unknown: [] });
    assert.deepEqual([...readDesign(doc, KNOWN).keys()], ['THAN_SAU']);
});
