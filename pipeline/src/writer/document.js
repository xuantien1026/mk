// A whole output PDF.
'use strict';

const { PDFDocument } = require('pdf-lib');
const { addElementPage } = require('./page');

// pages: [{ element, box }] -> the PDF's bytes.
async function writePdf(pages) {
    const outDoc = await PDFDocument.create();
    for (const { element, box } of pages) await addElementPage(outDoc, element, box);
    return outDoc.save();
}

module.exports = { writePdf };
