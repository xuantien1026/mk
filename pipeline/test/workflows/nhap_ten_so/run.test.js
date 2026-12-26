'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { PDFDocument } = require('pdf-lib');
const { pageContentText } = require('../../../src/readers/pdf_content');
const { readDigitSets, readNamedDesign, fontLookup, run } = require('../../../src/workflows/nhap_ten_so/run');
const { readDesign } = require('../../../src/readers/design');
const { setPdf, setNative } = require('../../helpers/digit_set');
const { withPrivateData, zstdBlocks } = require('../../helpers/pdf_fixtures');
const { NUMBER, designBytes, files, fakeNest } = require('./fixtures');

test('readNamedDesign reads the fields of each part\'s page, then cuts the field layers out', async () => {
    const { design, fields } = await readNamedDesign(await designBytes());
    assert.deepEqual([...fields].map(([part, f]) => [part, Object.keys(f)]),
        [['THAN_TRUOC', []], ['THAN_SAU', ['SO']], ['QUAN_TRAI', ['SO']], ['QUAN_PHAI', []]]);
    assert.equal(fields.get('THAN_SAU').SO.font, 'Test-Regular');
    const back = design.get('THAN_SAU');
    const content = pageContentText(back.source.doc.getPage(back.source.pageIndex));
    assert.ok(!content.includes(NUMBER.slice(0, 20)), 'the number is not drawn with the design');
});

test('fontLookup finds a field\'s font in --fonts, else $MK_FONTS, and names a missing one', async () => {
    const io = await files();
    assert.equal(fontLookup({ fonts: 'fonts' }, {}, io)('Test-Regular').names.postScriptName.en, 'TestRegular', 'matched without hyphens');
    assert.ok(fontLookup({}, { MK_FONTS: 'fonts' }, io)('Test Regular'));
    assert.throws(() => fontLookup({}, { MK_FONTS: 'fonts' }, io)('Nope'), /^Error: Không tìm thấy font "Nope" trong thư mục font fonts /);
});

const OPTIONS = { manifest: 'in/D SIZE.json', orders: 'in/LENH.csv', font: 'f.otf', fonts: 'fonts' };

test('run reads the manifest, design, rập, fonts and print command, and writes the sheets', async () => {
    const io = await files();
    const result = await run(OPTIONS, io, { MK_RAP_DIR: 'rap' }, fakeNest);
    const out = path.join('in', 'LENH XEP.pdf');
    assert.deepEqual([result.out, result.parts, result.sheets, result.skipped], [out, 12, 12, ['XL']]);
    assert.deepEqual([...result.counts], [['S', 1], ['M', 2]]);
    assert.equal((await PDFDocument.load(io.written.get(out))).getPageCount(), 12);
});

test('run with the in-order layout and the FORM choice', async () => {
    const io = await files([['SIZE', 'SỐ', 'FORM'], ['M', '10', ''], ['S', '7', 'NỮ']]);
    await assert.rejects(run({ ...OPTIONS, layout: 'thu-tu' }, io, { MK_RAP_DIR: 'rap' }), /form NỮ/);
    const result = await run({ ...OPTIONS, layout: 'thu-tu', form: 'NU' }, io, { MK_RAP_DIR: 'rap' });
    assert.deepEqual([[...result.counts], result.sheets], [[['S', 1]], 1]);
});

test("readDigitSets reads each set the design has, and Illustrator's data only then", async () => {
    const doc = await setPdf();
    const sets = readDigitSets(doc, readDesign(doc, ['SO_AO']), () => setNative());
    assert.deepEqual([...sets.keys()], ['SO_AO']);
    assert.equal(sets.get('SO_AO').size, 10);
    const none = readDigitSets(doc, new Map(), () => assert.fail("read Illustrator's data"));
    assert.equal(none.size, 0);
});

test("readDigitSets reads Illustrator's data from the file by default", async () => {
    const doc = await withPrivateData(await setPdf(), zstdBlocks(setNative()));
    assert.equal(readDigitSets(doc, readDesign(doc, ['SO_AO'])).get('SO_AO').size, 10);
});

test('readNamedDesign has no digit sets for a design without them', async () => {
    assert.equal((await readNamedDesign(await designBytes())).digitSets.size, 0);
});
