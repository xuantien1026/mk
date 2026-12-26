'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { PDFDocument, PDFName } = require('pdf-lib');
const { rectPath } = require('../../src/geometry/path');
const { makePaint, makeShape, makeGroup, makeClip, makePlaced } = require('../../src/elements/element');
const { translate } = require('../../src/elements/transform');
const { designPdf } = require('../helpers/pdf_fixtures');
const { pageContentText } = require('../../src/readers/pdf_content');
const { scaleBox, addElementPage } = require('../../src/writer/page');
const { writePdf } = require('../../src/writer/document');

const square = makeShape(rectPath({ left: 0, bottom: 0, right: 10, top: 10 }), makePaint({ fill: [0, 0, 0, 1] }));

test('addElementPage writes the element as the page content, boxed as asked', async () => {
    const out = await PDFDocument.create();
    const page = await addElementPage(out, translate(square, 5, 5), { left: -10, bottom: -20, right: 90, top: 30 });
    const reloaded = (await PDFDocument.load(await out.save())).getPage(0);
    assert.deepEqual(reloaded.getMediaBox(), { x: -10, y: -20, width: 100, height: 50 });
    assert.equal(pageContentText(reloaded), 'q\n1 0 0 1 5 5 cm\n0 0 0 1 k\n0 0 m\n10 0 l\n10 10 l\n0 10 l\nh\nf\nQ\n');
    assert.deepEqual(page.node.Resources().lookup(PDFName.of('XObject')).keys(), []);
});

test('addElementPage embeds placed drawings and refers to them', async () => {
    const design = await designPdf([{ size: [30, 40], layers: [['THAN_SAU', '0 0 m 30 40 l S']] }]);
    const placed = makePlaced({ doc: design, pageIndex: 0 }, 30, 40);
    const tree = makeClip(rectPath({ left: 0, bottom: 0, right: 15, top: 20 }), [placed]);
    const out = await PDFDocument.create();
    const page = await addElementPage(out, makeGroup([tree, square]), { left: 0, bottom: 0, right: 30, top: 40 });
    const [name] = page.node.Resources().lookup(PDFName.of('XObject')).keys();
    const content = pageContentText((await PDFDocument.load(await out.save())).getPage(0));
    assert.match(content, new RegExp(`W\nn\nq\n${name.asString()} Do\nQ`));
});

test('writePdf writes one page per entry', async () => {
    const box = { left: 0, bottom: 0, right: 10, top: 10 };
    const bytes = await writePdf([{ element: square, box }, { element: square, box }]);
    assert.equal((await PDFDocument.load(bytes)).getPageCount(), 2);
});

test('scaleBox scales every edge', () => {
    assert.deepEqual(scaleBox({ left: -10, bottom: 20, right: 30, top: 40 }, 0.5), { left: -5, bottom: 10, right: 15, top: 20 });
});

test('a page with a UserUnit is written that much smaller and marked with it', async () => {
    const out = await PDFDocument.create();
    await addElementPage(out, square, { left: -100, bottom: 0, right: 200, top: 50 }, 10);
    const reloaded = (await PDFDocument.load(await out.save())).getPage(0);
    assert.deepEqual(reloaded.getMediaBox(), { x: -10, y: 0, width: 30, height: 5 });
    assert.equal(reloaded.node.get(PDFName.of('UserUnit')).asNumber(), 10);
    assert.match(pageContentText(reloaded), /^q\n0\.1 0 0 0\.1 0 0 cm\n/);
});

test('a page without a UserUnit has no UserUnit entry', async () => {
    const out = await PDFDocument.create();
    const page = await addElementPage(out, square, { left: 0, bottom: 0, right: 10, top: 10 });
    assert.equal(page.node.get(PDFName.of('UserUnit')), undefined);
});

test('writePdf passes each page\'s UserUnit on', async () => {
    const box = { left: 0, bottom: 0, right: 10, top: 10 };
    const doc = await PDFDocument.load(await writePdf([{ element: square, box, userUnit: 2 }]));
    assert.equal(doc.getPage(0).node.get(PDFName.of('UserUnit')).asNumber(), 2);
});

test('writePdf stores a design drawn on several pages once', async () => {
    const design = await designPdf([{ size: [30, 40], layers: [['THAN_SAU', '0 0 m 30 40 l S']] }]);
    const placed = makePlaced({ doc: design, pageIndex: 0 }, 30, 40);
    const box = { left: 0, bottom: 0, right: 30, top: 40 };
    const doc = await PDFDocument.load(await writePdf([{ element: placed, box }, { element: placed, box }]));
    const forms = doc.context.enumerateIndirectObjects().filter(([, o]) => o.dict && String(o.dict.get(PDFName.of('Subtype'))) === '/Form');
    assert.equal(forms.length, 1);
});
