'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { PDFDocument, PDFName } = require('pdf-lib');
const { designPdf } = require('../helpers/pdf_fixtures');
const { mediaBoxOf, embedGroup, embedForms, formOf, registerForms } = require('../../src/writer/embed');

// Embeds the sources and registers them on the page, as a page writer does.
async function embedOnPage(out, page, sources) {
    return registerForms(page, await embedForms(out, sources), sources);
}

// A one-page document whose MediaBox does not start at the origin.
async function offsetDoc() {
    const doc = await PDFDocument.create();
    const page = doc.addPage([100, 50]);
    page.setMediaBox(20, 30, 100, 50);
    page.drawRectangle({ x: 20, y: 30, width: 10, height: 10 });
    return doc;
}

test('mediaBoxOf reads the box, wherever it starts', async () => {
    const doc = await offsetDoc();
    assert.deepEqual(mediaBoxOf(doc.getPage(0)), { left: 20, bottom: 30, right: 120, top: 80 });
});

test('each page is embedded once and named once on the page', async () => {
    const design = await designPdf([{ size: [10, 10] }, { size: [20, 20] }]);
    const out = await PDFDocument.create();
    const page = out.addPage();
    const s0 = { doc: design, pageIndex: 0 }, s1 = { doc: design, pageIndex: 1 };
    const name = await embedOnPage(out, page, [s0, s1, { doc: design, pageIndex: 0 }]);
    assert.notEqual(name(s0), name(s1));
    assert.equal(name({ doc: design, pageIndex: 0 }), name(s0));
    const xobjects = page.node.Resources().lookup(PDFName.of('XObject'));
    assert.equal(xobjects.keys().length, 2);
    assert.ok(xobjects.get(PDFName.of(name(s0))));
});

test('an embedded page is moved so its box starts at (0, 0)', async () => {
    const src = await offsetDoc();
    const out = await PDFDocument.create();
    const page = out.addPage();
    const name = await embedOnPage(out, page, [{ doc: src, pageIndex: 0 }]);
    const saved = await PDFDocument.load(await out.save());   // forms are written on save
    const xobjects = saved.getPage(0).node.Resources().lookup(PDFName.of('XObject'));
    const form = xobjects.lookup(PDFName.of(name({ doc: src, pageIndex: 0 })));
    assert.deepEqual(form.dict.lookup(PDFName.of('BBox')).asArray().map(n => n.asNumber()), [20, 30, 120, 80]);
    assert.deepEqual(form.dict.lookup(PDFName.of('Matrix')).asArray().map(n => n.asNumber()), [1, 0, 0, 1, -20, -30]);
});

test('embedGroup embeds the pages of a document together, paired with their sources', async () => {
    const draw = '0 0 m 1 1 l S\n';
    const design = await designPdf([{ size: [10, 10], loose: draw }, { size: [20, 20], loose: draw }]);
    const out = await PDFDocument.create();
    const s0 = { doc: design, pageIndex: 0 }, s1 = { doc: design, pageIndex: 1 };
    const pairs = await embedGroup(out, { doc: design, sources: [s1, s0] });
    assert.deepEqual(pairs.map(([s, form]) => [s, form.width]), [[s1, 20], [s0, 10]]);
});

test('pages sharing a resource carry one copy of it', async () => {
    const src = await PDFDocument.create();
    const font = await src.embedFont('Helvetica');
    for (let i = 0; i < 2; i++) src.addPage([50, 50]).drawText('x', { font });
    const design = await PDFDocument.load(await src.save());
    const out = await PDFDocument.create();
    await embedOnPage(out, out.addPage(), [{ doc: design, pageIndex: 0 }, { doc: design, pageIndex: 1 }]);
    const saved = await PDFDocument.load(await out.save());
    const fonts = saved.context.enumerateIndirectObjects().filter(([, o]) => o.get && String(o.get(PDFName.of('Type'))) === '/Font');
    assert.equal(fonts.length, 1);
});

test('embedForms gives one form per page; formOf finds it', async () => {
    const design = await designPdf([{ size: [10, 10] }, { size: [20, 20] }]);
    const out = await PDFDocument.create();
    const forms = await embedForms(out, [{ doc: design, pageIndex: 1 }, { doc: design, pageIndex: 1 }]);
    assert.equal(forms.get(design).size, 1);
    assert.equal(formOf(forms, { doc: design, pageIndex: 1 }).width, 20);
});

test('forms embedded once can be registered on several pages, all drawing the same object', async () => {
    const design = await designPdf([{ size: [10, 10] }]);
    const out = await PDFDocument.create();
    const s0 = { doc: design, pageIndex: 0 };
    const forms = await embedForms(out, [s0]);
    const [p1, p2] = [out.addPage(), out.addPage()];
    const ref = p => {
        const name = registerForms(p, forms, [s0])(s0);
        return p.node.Resources().lookup(PDFName.of('XObject')).get(PDFName.of(name));
    };
    assert.equal(ref(p1), ref(p2));
});
