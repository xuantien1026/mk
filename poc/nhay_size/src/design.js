// Reads a design file saved by the POC convention (see README):
//   - each part on its own top-level layer named after it (THAN_TRUOC, TAY_TRAI, ...)
//   - each part on its own artboard; the artboard is the part's fit box
//   - saved with "Create PDF Compatible File" on
// In the PDF part, each artboard is a page and each top-level layer is an optional
// content group whose drawing is wrapped in `/OC /MCn BDC ... EMC`. A page belongs to
// the one known layer that draws anything on it.
'use strict';

const { PDFName, PDFDict, PDFArray, PDFRawStream, PDFString, PDFHexString, decodePDFRawStream } = require('pdf-lib');

function streamText(stream) {
    if (stream instanceof PDFRawStream) return Buffer.from(decodePDFRawStream(stream).decode()).toString('latin1');
    return Buffer.from(stream.getContents()).toString('latin1');
}

function pageContent(page) {
    const ctx = page.doc.context;
    const c = page.node.Contents();
    if (!c) return '';
    if (c instanceof PDFArray) return c.asArray().map(r => streamText(ctx.lookup(r))).join('\n');
    return streamText(c);
}

function textOf(obj) {
    if (obj instanceof PDFString || obj instanceof PDFHexString) return obj.decodeText();
    return obj ? String(obj) : '';
}

// Bytes of drawing per layer name on one page (top-level OC marked content only).
function drawingPerLayer(page) {
    const ctx = page.doc.context;
    const res = page.node.Resources();
    const props = res && res.lookup(PDFName.of('Properties'));
    const names = {};
    if (props instanceof PDFDict) {
        for (const [k, v] of props.entries()) {
            const ocg = ctx.lookup(v);
            names[k.asString()] = textOf(ocg && ocg.lookup(PDFName.of('Name')));
        }
    }
    const data = pageContent(page);
    const re = /\/OC\s*(\/[^\s/<>\[\]()]+)\s*BDC|\bBDC\b|\bBMC\b|\bEMC\b/g;
    const stack = [], bytes = {};
    let last = 0, m;
    while ((m = re.exec(data))) {
        const owner = stack.find(x => x !== null);
        if (owner !== undefined) bytes[owner] = (bytes[owner] || 0) + data.slice(last, m.index).trim().length;
        last = re.lastIndex;
        if (m[1]) stack.push(names[m[1]] || m[1]);
        else if (m[0] === 'EMC') stack.pop();
        else stack.push(null);
    }
    return bytes;
}

// Map each known layer name to { pageIndex, width, height }. Throws on ambiguity.
function readDesign(pdfDoc, knownNames) {
    const parts = {}, problems = [];
    pdfDoc.getPages().forEach((page, i) => {
        const bytes = drawingPerLayer(page);
        const drawn = Object.keys(bytes).filter(n => bytes[n] > 0);
        const known = drawn.filter(n => knownNames.includes(n));
        const unknown = drawn.filter(n => !knownNames.includes(n));
        if (unknown.length) problems.push(`Trang ${i + 1}: lớp không hợp lệ có nội dung: ${unknown.join(', ')}`);
        if (known.length > 1) problems.push(`Trang ${i + 1}: có nhiều phần trên cùng một artboard: ${known.join(', ')}`);
        if (known.length === 1) {
            const name = known[0];
            if (parts[name]) problems.push(`${name} xuất hiện trên nhiều artboard (trang ${parts[name].pageIndex + 1} và ${i + 1})`);
            const { width, height } = page.getSize();
            parts[name] = { pageIndex: i, width, height };
        }
    });
    if (problems.length) throw new Error('File thiết kế không đúng quy ước:\n- ' + problems.join('\n- '));
    return parts;
}

module.exports = { readDesign, drawingPerLayer };
