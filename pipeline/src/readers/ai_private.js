// Illustrator's own document inside an .ai file.
//
// A PDF-compatible .ai file is a PDF. Illustrator keeps its native document (item
// names, groups, geometry, appearances) in the first page's
// /PieceInfo /Illustrator /Private dictionary, split over AIPrivateData1..NumBlock
// streams. Joined, they are "%AI24_ZStandard_Data" + a zstd frame (Illustrator 24+)
// or plain "%!PS..." text, decoding to Illustrator's PostScript-like native text.
'use strict';

const zlib = require('node:zlib');
const { PDFName, PDFNumber } = require('pdf-lib');
const { lookupKeys, streamBytes } = require('./pdf');

const ZSTD_MAGIC = '%AI24_ZStandard_Data';
const PLAIN_MAGIC = '%!PS';
const PRIVATE_KEYS = ['PieceInfo', 'Illustrator', 'Private'].map(k => PDFName.of(k));

function privateDataDict(pdfDoc) {
    const dict = lookupKeys(pdfDoc.context, pdfDoc.getPage(0).node, PRIVATE_KEYS);
    if (!dict) throw new Error('Không có dữ liệu Illustrator trong file (không phải file .ai lưu từ Illustrator?)');
    return dict;
}

// The AIPrivateData blocks joined in order.
function privateDataBlob(pdfDoc) {
    const ctx = pdfDoc.context;
    const dict = privateDataDict(pdfDoc);
    const count = ctx.lookup(dict.get(PDFName.of('NumBlock')));
    const n = count instanceof PDFNumber ? count.asNumber() : 0;
    const blocks = [];
    for (let i = 1; i <= n; i++) {
        const stream = ctx.lookup(dict.get(PDFName.of('AIPrivateData' + i)));
        if (!stream) throw new Error(`Thiếu khối dữ liệu Illustrator AIPrivateData${i}`);
        blocks.push(streamBytes(stream));
    }
    return Buffer.concat(blocks);
}

function startsWith(buf, magic) {
    return buf.subarray(0, magic.length).toString('latin1') === magic;
}

function decodeNativeText(blob) {
    if (startsWith(blob, ZSTD_MAGIC)) return zlib.zstdDecompressSync(blob.subarray(ZSTD_MAGIC.length)).toString('latin1');
    if (startsWith(blob, PLAIN_MAGIC)) return blob.toString('latin1');
    throw new Error('Định dạng dữ liệu Illustrator không hỗ trợ: ' + JSON.stringify(blob.subarray(0, 24).toString('latin1')));
}

function readNativeText(pdfDoc) {
    return decodeNativeText(privateDataBlob(pdfDoc));
}

module.exports = { ZSTD_MAGIC, privateDataDict, privateDataBlob, decodeNativeText, readNativeText };
