'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { designPdf } = require('../helpers/pdf_fixtures');
const { memorySink, readTags } = require('../helpers/tiff_reader');
const { tiffPaths, writeTiffs } = require('../../src/tiff/export');
const { fileSink } = require('../../src/tiff/file_sink');

test('tiffPaths: "<name> 01.tif" per sheet next to the PDF', () => {
    assert.deepEqual(tiffPaths('out/L.pdf', 2), ['out/L 01.tif', 'out/L 02.tif']);
    assert.deepEqual(tiffPaths('L', 1), ['L 01.tif']);
});

test('writeTiffs: one TIFF per sheet, each sink closed, sheets announced', async () => {
    const pdf = Buffer.from(await (await designPdf([{ size: [72, 72] }, { size: [36, 72] }])).save());
    const sinks = new Map(), announced = [];
    const open = f => { const s = memorySink(); let closed = false; sinks.set(f, { s, closed: () => closed }); return { ...s, close: () => { closed = true; } }; };
    const paths = await writeTiffs(pdf, 'L.pdf', 72, open, (n, count) => announced.push([n, count]));
    assert.deepEqual(paths, ['L 01.tif', 'L 02.tif']);
    assert.deepEqual(announced, [[1, 2], [2, 2]]);
    assert.deepEqual(paths.map(p => readTags(sinks.get(p).s.bytes())[256]), [[72], [36]]);
    assert.ok(paths.every(p => sinks.get(p).closed()));
    assert.deepEqual(await writeTiffs(pdf, 'M.pdf', 72, open), ['M 01.tif', 'M 02.tif'], 'no announcer');
});

test('writeTiffs closes the sink when a sheet fails', async () => {
    const pdf = Buffer.from(await (await designPdf([{ size: [72, 72] }])).save());
    let closed = false;
    const open = () => ({ write() { throw new Error('disk full'); }, patch() {}, close() { closed = true; } });
    await assert.rejects(writeTiffs(pdf, 'L.pdf', 72, open), /disk full/);
    assert.ok(closed);
});

test('fileSink writes a file as a stream and patches earlier bytes', () => {
    const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'mk-sink-')), 'a.bin');
    const s = fileSink(f);
    s.write(Buffer.from('abcd'));
    s.write(Buffer.from('ef'));
    s.patch(1, Buffer.from('XY'));
    s.close();
    assert.equal(fs.readFileSync(f).toString(), 'aXYdef');
});
