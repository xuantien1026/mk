// PDFs with text in field layers, as Illustrator writes them (decision 2).
'use strict';
const { PDFDocument, PDFName, PDFString } = require('pdf-lib');
const { reload } = require('./pdf_fixtures');

// One page, MediaBox at `corner`, layers [name, ...] tagged /MC0, /MC1, ...; fonts
// { '/T1': dict } (as pdf-lib object literals, via ctx.obj).
async function fieldPdf(content, { layers = ['THAN_SAU', 'SO', 'TEN'], fonts = {}, corner = [0, 0], size = [500, 500] } = {}) {
    const doc = await PDFDocument.create();
    const ctx = doc.context;
    const page = doc.addPage(size);
    page.setMediaBox(corner[0], corner[1], size[0], size[1]);
    const props = ctx.obj({});
    layers.forEach((name, j) => props.set(PDFName.of('MC' + j), ctx.register(ctx.obj({ Type: 'OCG', Name: PDFString.of(name) }))));
    const fontDict = ctx.obj({});
    for (const [name, dict] of Object.entries(fonts)) fontDict.set(PDFName.of(name.slice(1)), ctx.register(dict(ctx)));
    page.node.set(PDFName.of('Resources'), ctx.obj({ Properties: props, Font: fontDict }));
    page.node.set(PDFName.of('Contents'), ctx.register(ctx.flateStream(content)));
    return reload(doc);
}

// A simple WinAnsi font named ABCDEF+<name>.
const simpleFont = name => ctx => ctx.obj({ Type: 'Font', Subtype: 'Type1', BaseFont: `ABCDEF+${name}`, Encoding: 'WinAnsiEncoding' });

// A Type0 font whose ToUnicode maps code 1 to "Ầ" and 2 to "B".
const type0Font = name => ctx => ctx.obj({
    Type: 'Font', Subtype: 'Type0', BaseFont: name, Encoding: 'Identity-H',
    ToUnicode: ctx.register(ctx.flateStream('1 beginbfchar <0001> <1EA6> <0002> <0042> endbfchar'))
});

module.exports = { fieldPdf, simpleFont, type0Font };
