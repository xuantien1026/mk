'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { PDFDocument } = require('pdf-lib');
const { aiPdf, zstdBlocks, reload } = require('../helpers/pdf_fixtures');
const { privateDataDict, privateDataBlob, decodeNativeText, readNativeText } = require('../../src/readers/ai_private');

const TEXT = '%!PS-Adobe-3.0\n%_0 0 m\n';

test('readNativeText decodes zstd private data split over several blocks', async () => {
    assert.equal(readNativeText(await aiPdf(zstdBlocks(TEXT, 3))), TEXT);
});

test('readNativeText reads plain (uncompressed) private data', async () => {
    assert.equal(readNativeText(await aiPdf([Buffer.from(TEXT, 'latin1')])), TEXT);
});

test('privateDataBlob joins the blocks in order', async () => {
    const doc = await aiPdf([Buffer.from('ab'), Buffer.from('cd')]);
    assert.equal(privateDataBlob(doc).toString(), 'abcd');
});

test('a file without Illustrator data is refused', async () => {
    const doc = await PDFDocument.create();
    doc.addPage();
    const loaded = await reload(doc);
    assert.throws(() => privateDataDict(loaded), /Không có dữ liệu Illustrator/);
});

test('a missing block is reported by number', async () => {
    const doc = await aiPdf([Buffer.from('ab')], { numBlock: 2 });
    assert.throws(() => privateDataBlob(doc), /AIPrivateData2/);
});

test('no NumBlock means no blocks', async () => {
    const doc = await aiPdf([Buffer.from('ab')], { numBlock: null });
    assert.equal(privateDataBlob(doc).length, 0);
});

test('an unknown format is refused, quoting how it starts', () => {
    assert.throws(() => decodeNativeText(Buffer.from('%AI12_CompressedData...')), /không hỗ trợ: "%AI12_CompressedData/);
});
