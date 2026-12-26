'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { PDFDocument } = require('pdf-lib');
const { pageContentText } = require('../../../src/readers/pdf_content');
const { DEFAULT_RAP_DIR, readManifest, designPath, rapPath, outputPath, readStep2Design, writeSheets, run } = require('../../../src/workflows/xep_don_so_luong/run');
const { SO_DRAW, designBytes, files, memoryIo, fakeNest } = require('./fixtures');
const { makeShape, makePaint, makeGroup } = require('../../../src/elements/element');
const { rectPath } = require('../../../src/geometry/path');
const { readTags, readPixels } = require('../../helpers/tiff_reader');

test('readManifest parses nhay_size\'s JSON, or says which file it could not read', () => {
    assert.deepEqual(readManifest('m.json', () => Buffer.from('{"a":1}')), { a: 1 });
    assert.throws(() => readManifest('m.json', () => Buffer.from('{')), /^Error: Không đọc được manifest "m\.json" của nhay_size: /);
});

test('designPath: --design, else the manifest\'s design beside it', () => {
    assert.equal(designPath({ design: 'x.ai', manifest: 'a/m.json' }, { design: 'D.ai' }), 'x.ai');
    assert.equal(designPath({ manifest: 'a/m.json' }, { design: 'D.ai' }), path.join('a', 'D.ai'));
});

test('rapPath: --rap, else in $MK_RAP_DIR, else in MK/file_rap', () => {
    assert.equal(rapPath({ rap: 'r.ai' }, { rap: 'R.ai' }, {}), 'r.ai');
    assert.equal(rapPath({}, { rap: 'R.ai' }, { MK_RAP_DIR: 'raps' }), path.join('raps', 'R.ai'));
    assert.equal(rapPath({}, { rap: 'R.ai' }, {}), path.join(DEFAULT_RAP_DIR, 'R.ai'));
    assert.equal(path.basename(DEFAULT_RAP_DIR), 'file_rap');
});

test('outputPath: --out, else "<print command> XEP.pdf" beside it', () => {
    assert.equal(outputPath({ out: 'o.pdf', orders: 'a/L.csv' }), 'o.pdf');
    assert.equal(outputPath({ orders: 'a/LENH.csv' }), path.join('a', 'LENH XEP.pdf'));
});

test('readStep2Design cuts the TEN and SO layers out of the design', async () => {
    const design = await readStep2Design(await designBytes());
    const front = design.get('THAN_TRUOC');
    const content = pageContentText(front.source.doc.getPage(front.source.pageIndex));
    assert.doesNotMatch(content, new RegExp(SO_DRAW));
    assert.match(content, /0 0 m 100 150 l S/);
});

test('run reads the manifest, design, rập and print command, and writes the sheets', async () => {
    const io = memoryIo(await files());
    const result = await run({ manifest: 'in/D SIZE.json', orders: 'in/LENH.csv', font: 'f.otf' }, io, { MK_RAP_DIR: 'rap' }, fakeNest);
    const out = path.join('in', 'LENH XEP.pdf');
    assert.deepEqual([result.out, result.parts, result.sheets, result.skipped], [out, 12, 12, ['XL']]);
    assert.deepEqual([...result.counts], [['S', 1], ['M', 2]]);
    const pdf = await PDFDocument.load(io.written.get(out));
    assert.equal(pdf.getPageCount(), 12);
});

test('run applies the FORM and Mẫu choices', async () => {
    const io = memoryIo(await files([['SIZE', 'SỐ', 'SỐ LƯỢNG', 'FORM'], ['M', '', '2', ''], ['S', '', '1', 'NỮ']]));
    const options = { manifest: 'in/D SIZE.json', orders: 'in/LENH.csv', font: 'f.otf' };
    await assert.rejects(run(options, io, { MK_RAP_DIR: 'rap' }, fakeNest), /form NỮ/);
    const result = await run({ ...options, form: 'NU' }, io, { MK_RAP_DIR: 'rap' }, fakeNest);
    assert.deepEqual([...result.counts], [['S', 1]]);
});

// A 72 x 36 pt sheet with a cyan square on its left, drawn at userUnit.
function sheet(userUnit = 1) {
    const square = makeShape(rectPath({ left: 0, bottom: 0, right: 36, top: 36 }), makePaint({ fill: [1, 0, 0, 0] }));
    return { element: makeGroup([square]), box: { left: 0, bottom: 0, right: 72, top: 36 }, userUnit };
}

test('writeSheets writes the PDF, and with --tiff one CMYK TIFF per sheet at --dpi (150 by default)', async () => {
    const io = memoryIo(new Map()), notes = [];
    const plain = await writeSheets([sheet()], { out: 'o/L.pdf' }, io);
    assert.deepEqual(plain, { out: 'o/L.pdf', tiffs: [] });
    assert.ok(io.written.get('o/L.pdf').length > 0);
    const both = await writeSheets([sheet(), sheet(2)], { out: 'o/L.pdf', tiff: true, onTiff: (n, c) => notes.push(`${n}/${c}`) }, io);
    assert.deepEqual(both.tiffs, ['o/L 01.tif', 'o/L 02.tif']);
    assert.deepEqual(notes, ['1/2', '2/2']);
    const [one, two] = both.tiffs.map(f => io.written.get(f).bytes());
    assert.deepEqual([readTags(one)[256], readTags(one)[282]], [[150], [[150, 1]]]);
    assert.deepEqual(readTags(two)[256], [150], 'a sheet stored at 1/2 size with UserUnit 2 renders at its full size');
    assert.deepEqual([...readPixels(two).subarray(70 * 4, 70 * 4 + 4)], [255, 0, 0, 0], 'the square too');
    const pixels = readPixels(one);
    assert.deepEqual([...pixels.subarray(0, 4)], [255, 0, 0, 0]);
    const low = await writeSheets([sheet()], { out: 'L.pdf', tiff: true, dpi: 72 }, io);
    assert.deepEqual(readTags(io.written.get(low.tiffs[0]).bytes())[256], [72]);
});
