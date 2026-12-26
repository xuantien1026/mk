'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { PDFDocument } = require('pdf-lib');
const { pageContentText } = require('../../../src/readers/pdf_content');
const { DEFAULT_RAP_DIR, readManifest, designPath, rapPath, outputPath, readStep2Design, run } = require('../../../src/workflows/xep_don_so_luong/run');
const { SO_DRAW, designBytes, files, memoryIo, fakeNest } = require('./fixtures');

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
