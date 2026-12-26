'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { designPdf } = require('../helpers/pdf_fixtures');
const { memorySink, readTags, readPixels } = require('../helpers/tiff_reader');
const { BAND_BYTES, loadMupdf, pixelSize, bandRows, drawBand, renderTiff } = require('../../src/tiff/render');

// A 72 x 36 pt page: its left half 100% cyan, its right half empty.
async function halfCyan() {
    const doc = await designPdf([{ size: [72, 36], loose: '1 0 0 0 k 0 0 36 36 re f' }]);
    return Buffer.from(await doc.save());
}

async function openPage(bytes) {
    const mupdf = await loadMupdf();
    return { mupdf, page: mupdf.Document.openDocument(bytes, 'application/pdf').loadPage(0) };
}

// The CMYK of pixel (x, y) in rows of `width` pixels.
const pixel = (bytes, width, x, y) => [...bytes.subarray((y * width + x) * 4, (y * width + x) * 4 + 4)];

test('loadMupdf loads MuPDF once', async () => {
    assert.equal(await loadMupdf(), await loadMupdf());
});

test('pixelSize: whole pixels at dpi, never cutting the page, and the page -> pixel matrix', () => {
    assert.deepEqual(pixelSize([0, 0, 72, 36], 150), { width: 150, height: 75, matrix: [150 / 72, 0, 0, 150 / 72, 0, 0] });
    assert.deepEqual(pixelSize([10, 20, 82.1, 56], 72), { width: 73, height: 36, matrix: [1, 0, 0, 1, -10, -20] });
});

test('bandRows: whole strips of about the budget, at least one strip', () => {
    assert.equal(BAND_BYTES, 64 << 20);
    assert.equal(bandRows(100, 3, 1000), 9);
    assert.equal(bandRows(100, 30, 1000), 30);
});

test('drawBand: a band of rows in CMYK, white as no ink', async () => {
    const { mupdf, page } = await openPage(await halfCyan());
    const list = page.toDisplayList(false);
    const band = drawBand(mupdf, list, pixelSize(page.getBounds(), 72), 10, 12);
    assert.equal(band.length, 72 * 2 * 4);
    assert.deepEqual(pixel(band, 72, 5, 0), [255, 0, 0, 0]);
    assert.deepEqual(pixel(band, 72, 60, 1), [0, 0, 0, 0]);
});

test('renderTiff: the page as a CMYK TIFF at dpi, band by band', async () => {
    const { mupdf, page } = await openPage(await halfCyan());
    const sink = memorySink(), bands = [];
    const size = renderTiff(mupdf, page, 144, sink, { budget: 1, stripBytes: 144 * 4 * 8, onBand: (done, rows) => bands.push([done, rows]) });
    const file = sink.bytes(), tags = readTags(file), pixels = readPixels(file);
    assert.equal(size, file.length);
    assert.deepEqual([tags[256], tags[257], tags[282]], [[144], [72], [[144, 1]]]);
    assert.deepEqual([tags[278], bands.length], [[8], 9], 'one 8-row band per strip with a tiny budget');
    assert.deepEqual(bands.at(-1), [72, 72]);
    assert.deepEqual([pixel(pixels, 144, 10, 70), pixel(pixels, 144, 100, 3)], [[255, 0, 0, 0], [0, 0, 0, 0]]);
    assert.equal(renderTiff(mupdf, page, 72, memorySink()) > 0, true, 'the default band budget');
});
