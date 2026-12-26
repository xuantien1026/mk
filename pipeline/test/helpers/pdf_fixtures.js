'use strict';
// Builds tiny PDFs shaped like Illustrator's output, saved and reloaded so they read
// exactly like files from disk.
const zlib = require('node:zlib');
const { PDFDocument, PDFName, PDFString } = require('pdf-lib');

async function reload(doc) {
    return PDFDocument.load(await doc.save(), { updateMetadata: false });
}

// An .ai-like PDF whose first page carries `blocks` (Buffers) as AIPrivateData1..n.
// `numBlock` overrides the NumBlock entry (null leaves it out).
async function aiPdf(blocks, { numBlock = blocks.length } = {}) {
    const doc = await PDFDocument.create();
    doc.addPage([100, 100]);
    return withPrivateData(doc, blocks, numBlock);
}

// doc with Illustrator's private data blocks on its first page, as Illustrator saves them.
async function withPrivateData(doc, blocks, numBlock = blocks.length) {
    const ctx = doc.context;
    const priv = ctx.obj({});
    if (numBlock !== null) priv.set(PDFName.of('NumBlock'), ctx.obj(numBlock));
    blocks.forEach((b, i) => priv.set(PDFName.of('AIPrivateData' + (i + 1)), ctx.register(ctx.stream(b))));
    doc.getPage(0).node.set(PDFName.of('PieceInfo'), ctx.obj({ Illustrator: ctx.obj({ Private: priv }) }));
    return reload(doc);
}

// Native text packed like Illustrator 24+: "%AI24_ZStandard_Data" + zstd, in `parts` blocks.
function zstdBlocks(text, parts = 1) {
    const blob = Buffer.concat([Buffer.from('%AI24_ZStandard_Data', 'latin1'), zlib.zstdCompressSync(Buffer.from(text, 'latin1'))]);
    const size = Math.ceil(blob.length / parts);
    return Array.from({ length: parts }, (_, i) => blob.subarray(i * size, (i + 1) * size));
}

// A design-like PDF. pages: [{ size: [w, h], layers: [[name, drawing], ...], loose, split, fonts }]
// Each layer becomes an OCG wrapping its drawing in /OC /MCn BDC ... EMC; `loose` is
// drawing outside any layer; `split` writes the content as an array of two streams;
// fonts: { '/T1': dict } (pdf-lib object literals, via ctx.obj) for the page's text.
async function designPdf(pages) {
    const doc = await PDFDocument.create();
    const ctx = doc.context;
    for (const p of pages) {
        const page = doc.addPage(p.size);
        const layers = p.layers || [];
        if (layers.length) {
            const props = ctx.obj({});
            layers.forEach(([name], j) => props.set(PDFName.of('MC' + j),
                ctx.register(ctx.obj({ Type: 'OCG', Name: PDFString.of(name) }))));
            const resources = ctx.obj({ Properties: props });
            if (p.fonts) {
                const fonts = ctx.obj({});
                for (const [name, dict] of Object.entries(p.fonts)) fonts.set(PDFName.of(name.slice(1)), ctx.register(dict(ctx)));
                resources.set(PDFName.of('Font'), fonts);
            }
            page.node.set(PDFName.of('Resources'), resources);
        }
        const content = (p.loose || '') + layers.map(([, d], j) => `/OC /MC${j} BDC\n${d}\nEMC\n`).join('');
        if (p.split) {
            const half = content.indexOf('\n') + 1;
            page.node.set(PDFName.of('Contents'), ctx.obj([
                ctx.register(ctx.flateStream(content.slice(0, half))),
                ctx.register(ctx.stream(content.slice(half)))
            ]));
        } else if (content) {
            page.node.set(PDFName.of('Contents'), ctx.register(ctx.flateStream(content)));
        }
    }
    return reload(doc);
}

module.exports = { reload, aiPdf, withPrivateData, zstdBlocks, designPdf };
