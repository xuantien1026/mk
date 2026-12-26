'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { fieldPdf, simpleFont, type0Font } = require('../helpers/field_pdf');
const { cmyk, textPaints, eventPaint, appearanceOf, fieldOf, outlineAppearance, pageFields, outlinedField, readFields } = require('../../src/fields/read_fields');
const N = require('../helpers/native_doc');

const FIELDS = ['TEN', 'SO'];
const BLACK = [0, 0, 0, 1], WHITE = [0, 0, 0, 0];
// S2883's number, as Illustrator wrote it: black text, a 30 pt stroke of the glyph, white text.
const NUMBER = `/OC /MC1 BDC BT 0 0 0 1 k /T1 1 Tf 100 0 0 100 200 300 Tm (3)Tj ET
    q 1 0 0 1 200 300 cm 30 w 1 0.5 0.1 0.4 K 0 0 m 10 10 l S Q
    BT 0 0 0 0 k 100 0 0 100 200 300 Tm (3)Tj ET EMC`;

test('cmyk keeps CMYK, turns gray into black ink, and refuses the rest', () => {
    assert.deepEqual(cmyk([0.1, 0.2, 0.3, 0.4], 'SO'), [0.1, 0.2, 0.3, 0.4]);
    assert.deepEqual(cmyk([0.25], 'SO'), [0, 0, 0, 0.75]);
    assert.throws(() => cmyk([1, 0, 0], 'SO'), /^Error: Lớp SO: màu \[1,0,0\] không được hỗ trợ \(chỉ CMYK hoặc xám\)\.$/);
    assert.throws(() => cmyk(null, 'TEN'), /Lớp TEN: màu null/);
});

test('textPaints: fill, stroke, both, or nothing, for every rendering mode', () => {
    assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map(m => { const p = textPaints(m); return (p.fill ? 'f' : '') + (p.stroke ? 's' : ''); }),
        ['f', 's', 'fs', '', 'f', 's', 'fs', '']);
});

test('eventPaint: the colours an event paints, the stroke width as drawn', () => {
    const path = { kind: 'path', op: 'B', fill: [0.5], stroke: BLACK, lineWidth: 2, ctm: [3, 0, 0, 3, 0, 0], layer: 'SO' };
    assert.deepEqual(eventPaint(path), { fill: [0, 0, 0, 0.5], stroke: BLACK, strokeWidth: 6, evenOdd: false });
    assert.deepEqual(eventPaint({ ...path, op: 'f' }).stroke, null);
    const text = { kind: 'text', mode: 1, fill: null, stroke: BLACK, lineWidth: 1, matrix: [2, 0, 0, 2, 0, 0], layer: 'SO' };
    assert.deepEqual(eventPaint(text), { fill: null, stroke: BLACK, strokeWidth: 2, evenOdd: false });
    assert.equal(eventPaint({ ...text, mode: 3 }), null);
});

test('appearanceOf: every paint in order, a text object once however many runs it shows', () => {
    const t = (block, fill) => ({ kind: 'text', block, mode: 0, fill, matrix: [1, 0, 0, 1, 0, 0], layer: 'SO' });
    const paints = appearanceOf([t(0, BLACK), t(0, BLACK), { kind: 'path', op: 'S', stroke: BLACK, lineWidth: 1, ctm: [1, 0, 0, 1, 0, 0] }, t(1, WHITE), { ...t(2, WHITE), mode: 3 }]);
    assert.deepEqual(paints.map(p => [p.fill, p.stroke]), [[BLACK, null], [null, BLACK], [WHITE, null]]);
});

test('pageFields reads S2883\'s kind of number: placeholder, font, matrix and its three paints', async () => {
    const doc = await fieldPdf(`/OC /MC0 BDC 0 0 m 1 1 l S EMC ${NUMBER}`, { fonts: { '/T1': simpleFont('Digits') }, corner: [10, 20] });
    const { fields: { SO, TEN }, outlined } = pageFields(doc.getPage(0), FIELDS);
    assert.equal(TEN, undefined);
    assert.deepEqual(outlined, []);
    assert.deepEqual([SO.layer, SO.font, SO.placeholder, SO.order], ['SO', 'Digits', '3', 1]);
    assert.deepEqual(SO.matrix, [100, 0, 0, 100, 190, 280], 'less the MediaBox corner');
    assert.deepEqual(SO.appearance, [
        { fill: BLACK, stroke: null, strokeWidth: 0, evenOdd: false },
        { fill: null, stroke: [1, 0.5, 0.1, 0.4], strokeWidth: 30, evenOdd: false },
        { fill: WHITE, stroke: null, strokeWidth: 0, evenOdd: false }
    ]);
});

test('the placeholder joins a text object\'s runs, through ToUnicode; size, scaling and rise go into the matrix', async () => {
    const doc = await fieldPdf('/OC /MC2 BDC BT /T2 10 Tf 50 Tz 2 Ts 1 0 0 1 5 5 Tm <0001>Tj [<0002>] TJ ET EMC', { fonts: { '/T2': type0Font('Viet') } });
    const { TEN } = pageFields(doc.getPage(0), FIELDS).fields;
    assert.equal(TEN.placeholder, 'ẦB');
    assert.deepEqual(TEN.matrix, [5, 0, 0, 10, 5, 7]);
});

test('a field layer that shows no text is no field; a font missing from the page is an error', async () => {
    assert.equal(fieldOf('SO', [{ kind: 'path' }], new Map(), [0, 0]), null);
    const doc = await fieldPdf('/OC /MC1 BDC BT /T9 1 Tf (3)Tj ET EMC');
    assert.throws(() => pageFields(doc.getPage(0), FIELDS), /^Error: Lớp SO: không tìm thấy font \/T9 của chữ\.$/);
});

test('readFields: the pages that have fields, by index', async () => {
    const withField = await fieldPdf(NUMBER, { fonts: { '/T1': simpleFont('Digits') } });
    assert.deepEqual([...readFields(withField, FIELDS).keys()], [0]);
    const noFieldLayer = await fieldPdf('/OC /MC0 BDC f EMC', { layers: ['THAN_SAU'] });
    assert.equal(readFields(noFieldLayer, FIELDS).size, 0);
    const silentField = await fieldPdf('/OC /MC1 BDC EMC');
    assert.equal(readFields(silentField, FIELDS).size, 0, 'a field layer that draws nothing');
});

// A TEN warped by Illustrator: its letters as outlines, one per letter and paint (white
// fill, navy stroke, white fill), as in S2883.ai.
const NAVY = [1, 0.5, 0.2, 0.4];
const letter = op => `0 0 m 10 0 l 10 10 l h ${op}`;
const OUTLINED_TEN = `/OC /MC2 BDC 0 0 0 0 k ${letter('f')} ${letter('f')} 2 w 1 0.5 0.2 0.4 K ${letter('S')} ${letter('S')} ${letter('f')} ${letter('f')} EMC`;

test('outlineAppearance: one paint per run of the same paint', () => {
    const path = (op, fill, stroke) => ({ kind: 'path', op, fill, stroke, lineWidth: 2, ctm: [1, 0, 0, 1, 0, 0], layer: 'TEN' });
    const paints = outlineAppearance([path('f', WHITE), path('f', WHITE), path('S', WHITE, NAVY), path('S', WHITE, NAVY), path('f', WHITE, NAVY)]);
    assert.deepEqual(paints.map(p => [p.fill, p.stroke, p.strokeWidth]), [[WHITE, null, 0], [null, NAVY, 2], [WHITE, null, 0]]);
});

test('pageFields: a field layer drawing only outlines is outlined, with its events and drawing order', async () => {
    const doc = await fieldPdf(`/OC /MC0 BDC 0 0 m 1 1 l S EMC ${OUTLINED_TEN}`);
    const { fields, outlined } = pageFields(doc.getPage(0), FIELDS);
    assert.deepEqual(fields, {});
    assert.deepEqual(outlined.map(o => [o.layer, o.order, o.events.length]), [['TEN', 1, 6]]);
});

// Native text with a warped TEN on the only artboard (500 x 500, as fieldPdf's page).
const warpedNative = (style = 'Bent') => N.nativeText(
    N.artboardLines([{ left: 1000, top: 1000, width: 500, height: 500 }]),
    N.styleLines('Bent', { bend: 0.3 }),
    N.textDocumentLines(N.documentTree({ fonts: ['UTM-HelvetIns'], stories: [N.story({ text: 'ABC', size: 20 })], frames: [{ point: [1250, 1100], matrix: [1, 0, 0, 1, 0, 0] }] })),
    N.layerLines('TEN', N.textLines(0, style)));

test('readFields: an outlined field\'s text from Illustrator\'s data, its appearance from the outlines', async () => {
    const doc = await fieldPdf(`${NUMBER} ${OUTLINED_TEN}`, { fonts: { '/T1': simpleFont('Digits') } });
    let reads = 0;
    const fields = readFields(doc, FIELDS, () => { reads++; return warpedNative(); }).get(0);
    assert.equal(reads, 1);
    assert.equal(fields.SO.placeholder, '3', 'text in the PDF is read as before');
    const { TEN } = fields;
    assert.deepEqual([TEN.layer, TEN.font, TEN.placeholder, TEN.text, TEN.order], ['TEN', 'UTM-HelvetIns', '', 'ABC', 3]);
    assert.deepEqual(TEN.matrix, [20, 0, 0, 20, 250, 400]);
    assert.deepEqual(TEN.warp, { style: 'arc', bend: 0.3 });
    assert.deepEqual(TEN.appearance.map(p => [p.fill, p.stroke]), [[WHITE, null], [null, NAVY], [WHITE, null]]);
});

test('readFields reads no native data when nothing is outlined', async () => {
    const doc = await fieldPdf(NUMBER, { fonts: { '/T1': simpleFont('Digits') } });
    readFields(doc, FIELDS, () => assert.fail('native data read'));
});

test('outlinedField: outlines without a text, or a text without a warp, are errors', () => {
    const o = { layer: 'TEN', events: [], order: 0 };
    assert.throws(() => outlinedField(new Map(), 0, o), /^Error: Lớp TEN, trang 1: chỉ có hình vẽ, không có chữ — hãy để TEN là chữ \(không Create Outlines\)\.$/);
    assert.throws(() => outlinedField(new Map([[2, { TEN: { warp: null } }]]), 2, o), /^Error: Lớp TEN, trang 3: chữ không có trong PDF nhưng cũng không có hiệu ứng Warp\.$/);
});

test('readFields reads the native text from the PDF itself by default', async () => {
    const doc = await fieldPdf(OUTLINED_TEN);
    assert.throws(() => readFields(doc, FIELDS), /Không có dữ liệu Illustrator trong file/);
});
