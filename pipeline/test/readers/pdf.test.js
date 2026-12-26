'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { PDFDocument, PDFName, PDFString, PDFHexString } = require('pdf-lib');
const { loadPdf, lookupKeys, streamBytes, pdfText } = require('../../src/readers/pdf');

test('loadPdf reads saved bytes', async () => {
    const doc = await PDFDocument.create();
    doc.addPage([10, 20]);
    const loaded = await loadPdf(await doc.save());
    assert.deepEqual(loaded.getPage(0).getSize(), { width: 10, height: 20 });
});

test('lookupKeys follows references through nested dictionaries', async () => {
    const doc = await PDFDocument.create();
    const ctx = doc.context;
    const inner = ctx.register(ctx.obj({ C: 42 }));
    const outer = ctx.obj({ A: ctx.obj({ B: inner }) });
    const keys = ['A', 'B', 'C'].map(k => PDFName.of(k));
    assert.equal(lookupKeys(ctx, outer, keys).asNumber(), 42);
});

test('lookupKeys is undefined when a key is missing', async () => {
    const doc = await PDFDocument.create();
    const ctx = doc.context;
    assert.equal(lookupKeys(ctx, ctx.obj({}), [PDFName.of('A'), PDFName.of('B')]), undefined);
});

test('streamBytes undoes Flate and passes plain streams through', async () => {
    const doc = await PDFDocument.create();
    const ctx = doc.context;
    assert.equal(streamBytes(ctx.flateStream('hello')).toString(), 'hello');
    assert.equal(streamBytes(ctx.stream('plain')).toString(), 'plain');
});

test('pdfText decodes text strings and prints other objects', () => {
    assert.equal(pdfText(PDFString.of('THAN_SAU')), 'THAN_SAU');
    assert.equal(pdfText(PDFHexString.fromText('TAY')), 'TAY');
    assert.equal(pdfText(PDFName.of('X')), '/X');
});
