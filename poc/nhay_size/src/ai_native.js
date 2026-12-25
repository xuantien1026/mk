// Reads the Illustrator-native data embedded in a PDF-compatible .ai file.
//
// An .ai file saved with "Create PDF Compatible File" is a PDF. Illustrator keeps
// its own document (item names, groups, geometry, appearances) in the first page's
// /PieceInfo /Illustrator /Private dictionary, split over AIPrivateData1..N streams.
// Concatenated, the blocks are "%AI24_ZStandard_Data" + a zstd frame that decodes
// to Illustrator's PostScript-like native text.
'use strict';

const zlib = require('zlib');
const { PDFName, PDFNumber, PDFRawStream } = require('pdf-lib');

const ZSTD_MAGIC = '%AI24_ZStandard_Data';

function lookup(ctx, obj) { return obj ? ctx.lookup(obj) : undefined; }

function readNativeText(pdfDoc) {
    const ctx  = pdfDoc.context;
    const page = pdfDoc.getPage(0).node;
    const piece = lookup(ctx, page.get(PDFName.of('PieceInfo')));
    const ill   = piece && lookup(ctx, piece.get(PDFName.of('Illustrator')));
    const priv  = ill && lookup(ctx, ill.get(PDFName.of('Private')));
    if (!priv) throw new Error('No Illustrator private data (not an .ai file saved by Illustrator?)');

    const numBlock = lookup(ctx, priv.get(PDFName.of('NumBlock')));
    const n = numBlock instanceof PDFNumber ? numBlock.asNumber() : 0;
    const chunks = [];
    for (let i = 1; i <= n; i++) {
        const s = lookup(ctx, priv.get(PDFName.of('AIPrivateData' + i)));
        if (!(s instanceof PDFRawStream)) throw new Error('Missing AIPrivateData' + i);
        chunks.push(Buffer.from(s.contents));
    }
    const blob = Buffer.concat(chunks);
    if (blob.subarray(0, ZSTD_MAGIC.length).toString('latin1') === ZSTD_MAGIC) {
        return zlib.zstdDecompressSync(blob.subarray(ZSTD_MAGIC.length)).toString('latin1');
    }
    if (blob.subarray(0, 4).toString('latin1') === '%!PS') return blob.toString('latin1');
    throw new Error('Unsupported Illustrator private data format: ' +
        JSON.stringify(blob.subarray(0, 24).toString('latin1')));
}

module.exports = { readNativeText };
