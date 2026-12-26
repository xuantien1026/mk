'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { designPdf, reload } = require('../helpers/pdf_fixtures');
const { pageContentText, layerNamesOfPage, drawingPerLayer } = require('../../src/readers/pdf_content');
const { layerTags, stripMarkedContent, stripLayers } = require('../../src/readers/strip_layers');

test('layerTags: the /MCn keys of the named layers', () => {
    assert.deepEqual(layerTags({ '/MC0': 'THAN_SAU', '/MC1': 'SO', '/MC2': 'TEN' }, ['TEN', 'SO']), new Set(['/MC1', '/MC2']));
});

test('stripMarkedContent cuts a layer\'s block, nested marked content included, and keeps the rest', () => {
    const content = 'q /OC /MC0 BDC a /P <<>> BDC b EMC c EMC /OC /MC1 BDC d /Span BMC e EMC f EMC g Q';
    assert.equal(stripMarkedContent(content, new Set(['/MC1'])), 'q /OC /MC0 BDC a /P <<>> BDC b EMC c EMC  g Q');
    assert.equal(stripMarkedContent(content, new Set(['/MC0', '/MC1'])), 'q   g Q');
    assert.equal(stripMarkedContent(content, new Set()), content);
});

test('stripMarkedContent: a layer nested in another goes alone; an unclosed one runs to the end', () => {
    assert.equal(stripMarkedContent('/OC /MC0 BDC a /OC /MC1 BDC b EMC c EMC', new Set(['/MC1'])), '/OC /MC0 BDC a  c EMC');
    assert.equal(stripMarkedContent('a /OC /MC1 BDC b', new Set(['/MC1'])), 'a ');
});

test('stripLayers removes the layers\' drawing from every page, in a file that still loads', async () => {
    const doc = await designPdf([
        { size: [10, 10], layers: [['THAN_SAU', '0 0 m 9 9 l S'], ['SO', '1 1 m 2 2 l S'], ['TEN', '3 3 m 4 4 l S']], split: true },
        { size: [10, 10], layers: [['QUAN_TRAI', '0 0 m 9 9 l S']] }
    ]);
    assert.equal(stripLayers(doc, ['TEN', 'SO']), 1);
    const saved = await reload(doc);
    const page = saved.getPage(0);
    assert.deepEqual(drawingPerLayer(pageContentText(page), layerNamesOfPage(page)), { THAN_SAU: '0 0 m 9 9 l S'.length });
    assert.match(pageContentText(saved.getPage(1)), /0 0 m 9 9 l S/);
});
