// What a PDF page draws, per optional-content layer.
//
// Illustrator writes each top-level layer as an optional content group (OCG) and
// wraps its drawing in "/OC /MCn BDC ... EMC", where /MCn is a key of the page's
// /Resources /Properties pointing at the OCG, whose /Name is the layer name.
'use strict';

const { PDFArray, PDFDict, PDFName } = require('pdf-lib');
const { streamBytes, pdfText, lookupKeys } = require('./pdf');

// The page's content streams joined, as latin1 text.
function pageContentText(page) {
    const contents = page.node.Contents();
    if (contents === undefined) return '';
    const ctx = page.doc.context;
    const streams = contents instanceof PDFArray ? contents.asArray().map(r => ctx.lookup(r)) : [contents];
    return streams.map(s => streamBytes(s).toString('latin1')).join('\n');
}

// { '/MC0': 'THAN_SAU', ... } from the page's /Resources /Properties.
function layerNamesOfPage(page) {
    const props = lookupKeys(page.doc.context, page.node, [PDFName.of('Resources'), PDFName.of('Properties')]);
    if (!(props instanceof PDFDict)) return {};
    const names = {};
    for (const [key, ref] of props.entries()) {
        const ocg = page.doc.context.lookup(ref);
        names[key.asString()] = pdfText(ocg.get(PDFName.of('Name')));
    }
    return names;
}

const MARKS = /\/OC\s*(\/[^\s/<>[\]()]+)\s*BDC|\bBDC\b|\bBMC\b|\bEMC\b/g;

// Characters of drawing (whitespace trimmed) per layer, for content inside
// "/OC /MCn BDC ... EMC". Nested marked content counts for the outermost layer;
// drawing outside every layer is not counted. `names` maps /MCn to layer names
// (an unmapped /MCn counts under its own key).
function drawingPerLayer(content, names) {
    const stack = [], amounts = {};
    let last = 0;
    for (const m of content.matchAll(MARKS)) {
        const owner = stack.find(x => x !== null);
        const amount = content.slice(last, m.index).trim().length;
        if (owner !== undefined) amounts[owner] = (amounts[owner] || 0) + amount;
        last = m.index + m[0].length;
        if (m[1]) stack.push(names[m[1]] || m[1]);
        else if (m[0] === 'EMC') stack.pop();
        else stack.push(null);
    }
    return amounts;
}

module.exports = { pageContentText, layerNamesOfPage, drawingPerLayer };
