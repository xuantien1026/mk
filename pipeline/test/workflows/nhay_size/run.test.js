'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { PDFDocument } = require('pdf-lib');
const { designPdf, aiPdf, zstdBlocks } = require('../../helpers/pdf_fixtures');
const { realSquare } = require('../../helpers/native_text');
const { blockFont } = require('../../helpers/fonts');
const { pageContentText } = require('../../../src/readers/pdf_content');
const { DEFAULT_FONT, FILE_IO, fontPath, outputPath, manifestPath, readFont, run } = require('../../../src/workflows/nhay_size/run');

const DRAW = '0 0 m 100 150 l S';

// An in-memory file system: reads from `files`, records writes in `written`.
function memoryIo(files) {
    const written = new Map();
    return {
        written,
        readFile: f => {
            if (!files.has(f)) throw new Error(`ENOENT: ${f}`);
            return files.get(f);
        },
        writeFile: (f, data) => written.set(f, data)
    };
}

async function inputs() {
    const design = await designPdf([
        { size: [100, 150], layers: [['THAN_TRUOC', DRAW]] },
        { size: [100, 150], layers: [['THAN_SAU', DRAW]] }
    ]);
    const native = ['x', 'y', ...['S', 'M'].flatMap(s => [...realSquare(`${s}_x5F_TRUOC`, 300), ...realSquare(`${s}_x5F_SAU`, 300)])].join('\n');
    const rap = await aiPdf(zstdBlocks(native));
    return new Map([
        ['in/D.ai', Buffer.from(await design.save())],
        ['in/R.ai', Buffer.from(await rap.save())],
        ['f.otf', blockFont().bytes]
    ]);
}

test('fontPath: --font, then $MK_SIZE_FONT, then Illustrator\'s Myriad Pro', () => {
    assert.equal(fontPath({ font: 'a.otf' }, { MK_SIZE_FONT: 'b.otf' }), 'a.otf');
    assert.equal(fontPath({}, { MK_SIZE_FONT: 'b.otf' }), 'b.otf');
    assert.equal(fontPath({}, {}), DEFAULT_FONT);
    assert.match(DEFAULT_FONT, /MyriadPro-Regular\.otf$/);
});

test('outputPath: --out, else "<design> SIZE.pdf" beside the design', () => {
    assert.equal(outputPath({ out: 'x.pdf', design: 'a/b.ai' }), 'x.pdf');
    assert.equal(outputPath({ design: 'a/S2883.ai' }), path.join('a', 'S2883 SIZE.pdf'));
});

test('manifestPath swaps .pdf for .json', () => {
    assert.equal(manifestPath('a/x.PDF'), 'a/x.json');
    assert.equal(manifestPath('a/x'), 'a/x.json');
});

test('readFont parses the font file, or says which file it could not read', () => {
    assert.equal(readFont('f.otf', () => blockFont().bytes).unitsPerEm, 1000);
    assert.throws(() => readFont('nope.otf', () => { throw new Error('ENOENT'); }),
        /Không đọc được font "nope\.otf" \(dùng --font hoặc MK_SIZE_FONT\): ENOENT/);
});

test('FILE_IO reads, writes, streams and lists real files', async () => {
    const fs = require('node:fs'), os = require('node:os');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nhay-size-'));
    const f = path.join(dir, 'a.txt');
    FILE_IO.writeFile(f, 'hi');
    assert.equal(FILE_IO.readFile(f).toString(), 'hi');
    assert.deepEqual(FILE_IO.readdir(dir), ['a.txt']);
    const sink = FILE_IO.openSink(path.join(dir, 'b.bin'));
    sink.write(Buffer.from('ok'));
    sink.close();
    assert.equal(FILE_IO.readFile(path.join(dir, 'b.bin')).toString(), 'ok');
    fs.rmSync(dir, { recursive: true });
});

test('run reads the files, writes the PDF and its manifest, and reports them', async () => {
    const io = memoryIo(await inputs());
    const result = await run({ design: 'in/D.ai', rap: 'in/R.ai', sizes: ['S', 'M'], variants: {}, font: 'f.otf', orderCode: 'MLX' }, io, {});
    const out = path.join('in', 'D SIZE.pdf');
    assert.equal(result.out, out);
    assert.equal(result.manifestFile, path.join('in', 'D SIZE.json'));
    assert.deepEqual([...io.written.keys()], [out, result.manifestFile]);
    const manifest = JSON.parse(io.written.get(result.manifestFile));
    assert.deepEqual(manifest, result.manifest);
    assert.equal(manifest.design, 'D.ai');
    assert.equal(manifest.rap, 'R.ai');
    assert.equal(manifest.orderCode, 'MLX');
    assert.deepEqual(manifest.instances.map(i => i.name), ['S_FRONT', 'S_BACK', 'M_FRONT', 'M_BACK']);
    const pdf = await PDFDocument.load(io.written.get(out));
    assert.equal(pdf.getPageCount(), 1);
    assert.match(pageContentText(pdf.getPage(0)), /Do\n/);
});

test('run stops when a file cannot be read', async () => {
    const files = await inputs();
    files.delete('f.otf');
    await assert.rejects(run({ design: 'in/D.ai', rap: 'in/R.ai', sizes: ['S'], variants: {}, font: 'f.otf' }, memoryIo(files), {}),
        /Không đọc được font "f\.otf"/);
});
