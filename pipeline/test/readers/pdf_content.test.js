'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { designPdf } = require('../helpers/pdf_fixtures');
const { pageContentText, layerNamesOfPage, drawingPerLayer } = require('../../src/readers/pdf_content');

test('pageContentText of a page with nothing drawn is empty', async () => {
    const doc = await designPdf([{ size: [10, 10] }]);
    assert.equal(pageContentText(doc.getPage(0)), '');
});

test('pageContentText decodes the content stream', async () => {
    const doc = await designPdf([{ size: [10, 10], loose: '0 0 m 1 1 l S\n' }]);
    assert.equal(pageContentText(doc.getPage(0)), '0 0 m 1 1 l S\n');
});

test('pageContentText joins an array of content streams', async () => {
    const doc = await designPdf([{ size: [10, 10], loose: 'q\nQ\n', split: true }]);
    assert.equal(pageContentText(doc.getPage(0)), 'q\n\nQ\n');
});

test('layerNamesOfPage maps property keys to layer names', async () => {
    const doc = await designPdf([{ size: [10, 10], layers: [['THAN_SAU', 'x'], ['LOGO', 'y']] }]);
    assert.deepEqual(layerNamesOfPage(doc.getPage(0)), { '/MC0': 'THAN_SAU', '/MC1': 'LOGO' });
});

test('layerNamesOfPage of a page without layers is empty', async () => {
    const doc = await designPdf([{ size: [10, 10] }]);
    assert.deepEqual(layerNamesOfPage(doc.getPage(0)), {});
});

test('drawingPerLayer counts trimmed drawing per layer', () => {
    const content = '/OC /MC0 BDC\n 0 0 m f \nEMC\n/OC /MC1 BDC\nEMC';
    assert.deepEqual(drawingPerLayer(content, { '/MC0': 'A', '/MC1': 'B' }), { A: 7, B: 0 });
});

test('drawingPerLayer gives nested marked content to the outer layer', () => {
    // Inner tags' operands ("/Span <<...>>", "/P") count too: only "more than 0" matters.
    const content = '/OC /MC0 BDC ab /Span <</MCID 0>> BDC cd EMC /P BMC ef EMC EMC';
    assert.deepEqual(drawingPerLayer(content, { '/MC0': 'A' }), { A: 'ab /Span <</MCID 0>>cd/Pef'.length });
});

test('drawingPerLayer ignores drawing outside layers and keeps unmapped keys', () => {
    assert.deepEqual(drawingPerLayer('xx /OC /MC9 BDC y EMC zz', {}), { '/MC9': 1 });
});
