// Removing layers' drawing from a loaded PDF: every "/OC /MCn BDC ... EMC" block whose
// layer is one of the given names is cut out of the page's content, so nothing
// downstream (viewer or RIP) can print it. Step 2 drops the design's TEN and SO
// layers this way: it draws names and numbers itself.
//
// Like drawingPerLayer, the content is scanned for the operators as text: a "BDC" or
// "EMC" inside a string or inline image would be misread (Illustrator writes neither
// there in its layers' wrappers).
'use strict';

const { PDFName } = require('pdf-lib');
const { pageContentText, layerNamesOfPage } = require('./pdf_content');

const MARKS = /\/OC\s*(\/[^\s/<>[\]()]+)\s*BDC|\bBDC\b|\bBMC\b|\bEMC\b/g;

// The /MCn keys whose layer is one of layerNames.
function layerTags(names, layerNames) {
    return new Set(Object.keys(names).filter(tag => layerNames.includes(names[tag])));
}

// content without the marked-content blocks opened by one of `tags` (nested ones
// go with them).
function stripMarkedContent(content, tags) {
    let out = '', last = 0, depth = 0, cut = -1;
    for (const m of content.matchAll(MARKS)) {
        if (m[0] === 'EMC') {
            depth--;
            if (depth === cut) { last = m.index + m[0].length; cut = -1; }
            continue;
        }
        if (cut < 0 && m[1] && tags.has(m[1])) {
            out += content.slice(last, m.index);
            cut = depth;
        }
        depth++;
    }
    return cut < 0 ? out + content.slice(last) : out;
}

// Cuts layerNames' drawing out of every page of pdfDoc (in place). Returns the number
// of pages changed.
function stripLayers(pdfDoc, layerNames) {
    let changed = 0;
    for (const page of pdfDoc.getPages()) {
        const tags = layerTags(layerNamesOfPage(page), layerNames);
        if (!tags.size) continue;
        const content = stripMarkedContent(pageContentText(page), tags);
        const stream = pdfDoc.context.flateStream(Buffer.from(content, 'latin1'));
        page.node.set(PDFName.of('Contents'), pdfDoc.context.register(stream));
        changed++;
    }
    return changed;
}

module.exports = { layerTags, stripMarkedContent, stripLayers };
