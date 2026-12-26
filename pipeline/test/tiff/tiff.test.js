'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { lzwEncode } = require('../../src/tiff/lzw');
const { TYPE, MAX_OFFSET, header, valueBytes, encodeIfd, cmykTags, stripRows, tiffWriter } = require('../../src/tiff/tiff');
const { memorySink, readTags, lzwDecode, readPixels } = require('../helpers/tiff_reader');

// width x height CMYK pixels, each byte from its index.
const image = (width, height) => Buffer.from(Array.from({ length: width * height * 4 }, (_, i) => (i * 7) % 251));

test('the test decoder reads back the encoder\'s streams', () => {
    const data = Buffer.from(Array.from({ length: 30000 }, (_, i) => (i * i) % 256));
    assert.deepEqual(lzwDecode(lzwEncode(data)), data);
});

test('header: little-endian TIFF with the directory\'s offset', () => {
    assert.deepEqual([...header(0x01020304)], [0x49, 0x49, 42, 0, 4, 3, 2, 1]);
});

test('valueBytes: SHORTs, LONGs and RATIONAL pairs, little-endian', () => {
    assert.deepEqual([...valueBytes(TYPE.SHORT, [1, 2])], [1, 0, 2, 0]);
    assert.deepEqual([...valueBytes(TYPE.LONG, [258])], [2, 1, 0, 0]);
    assert.deepEqual([...valueBytes(TYPE.RATIONAL, [[150, 1]])], [150, 0, 0, 0, 1, 0, 0, 0]);
});

test('encodeIfd: entries sorted by tag, short values inline, long ones after the directory in turn', () => {
    const at = 100;
    const ifd = encodeIfd([{ tag: 300, type: TYPE.SHORT, values: [1, 2, 3] }, { tag: 256, type: TYPE.LONG, values: [7] },
        { tag: 400, type: TYPE.LONG, values: [5, 6] }], at);
    const file = Buffer.concat([header(at), Buffer.alloc(at - 8), ifd]);
    assert.deepEqual(readTags(file), { 256: [7], 300: [1, 2, 3], 400: [5, 6] });
    assert.equal(file.readUInt16LE(at + 2), 256, 'sorted');
    assert.equal(file.readUInt32LE(at + 2 + 12 + 8), at + 2 + 3 * 12 + 4, 'the first long value right after the directory');
    assert.equal(file.readUInt32LE(at + 2 + 24 + 8), at + 2 + 3 * 12 + 4 + 6, 'the next right after it');
});

test('cmykTags: an 8-bit CMYK LZW image at dpi', () => {
    const tags = Object.fromEntries(cmykTags({ width: 3, height: 2, dpi: 150, rowsPerStrip: 1, offsets: [8, 20], counts: [12, 9] }).map(t => [t.tag, t.values]));
    assert.deepEqual([tags[258], tags[259], tags[262], tags[277], tags[282], tags[296], tags[332]], [[8, 8, 8, 8], [5], [5], [4], [[150, 1]], [2], [1]]);
    assert.deepEqual([tags[273], tags[279]], [[8, 20], [12, 9]]);
});

test('stripRows: about 1 MB of rows, at least one', () => {
    assert.equal(stripRows(1000), 1048);
    assert.equal(stripRows(10, 25), 2);
    assert.equal(stripRows(5000000), 1);
});

test('tiffWriter: rows in any batches come back as the same image, strip by strip', () => {
    const sink = memorySink(), pixels = image(5, 7);
    const w = tiffWriter(sink, { width: 5, height: 7, dpi: 300, rowsPerStrip: 3 });
    w.addRows(pixels.subarray(0, 20));        // 1 row
    w.addRows(pixels.subarray(20, 100));      // 4 rows: a strip, and 2 left over
    w.addRows(pixels.subarray(100));          // 2 rows
    const size = w.finish(), file = sink.bytes();
    assert.equal(size, file.length);
    const tags = readTags(file);
    assert.deepEqual([tags[256], tags[257], tags[278], tags[273].length, tags[282]], [[5], [7], [3], 3, [[300, 1]]]);
    assert.deepEqual(readPixels(file), pixels);
    assert.equal(file.readUInt32LE(4) % 2, 0, 'the directory at an even offset');
});

test('tiffWriter: by default about 1 MB strips; refuses part rows, too many rows and too few', () => {
    const wide = tiffWriter(memorySink(), { width: 1000, height: 1, dpi: 72 });
    assert.throws(() => wide.addRows(Buffer.alloc(10)), /10 bytes is not a whole number of 4000-byte rows/);
    const w = tiffWriter(memorySink(), { width: 1, height: 1, dpi: 72 });
    assert.throws(() => w.finish(), /0 of 1 rows written/);
    assert.throws(() => w.addRows(Buffer.alloc(8)), /more than 1 rows/);
    const sink = memorySink(), one = tiffWriter(sink, { width: 1, height: 1, dpi: 72 });
    one.addRows(Buffer.alloc(4));
    one.finish();
    assert.deepEqual(readTags(sink.bytes())[278], [262144]);
});

test('tiffWriter stops before a file passes 4 GB (or the size given)', () => {
    assert.equal(MAX_OFFSET, 2 ** 32 - 1);
    const w = tiffWriter(memorySink(), { width: 100, height: 2, dpi: 72, rowsPerStrip: 1, maxSize: 200 });
    w.addRows(Buffer.alloc(400));
    assert.throws(() => w.addRows(Buffer.from(Array.from({ length: 400 }, (_, i) => i % 256))), /File TIFF vượt quá 4 GB: hãy giảm --dpi\./);
});
