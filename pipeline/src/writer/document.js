// A whole output PDF.
'use strict';

const { PDFDocument } = require('pdf-lib');
const { addElementPage } = require('./page');

// pages: [{ element, box, userUnit }] -> the PDF's bytes (userUnit defaults to 1).
async function writePdf(pages) {
    const outDoc = await PDFDocument.create();
    for (const { element, box, userUnit } of pages) await addElementPage(outDoc, element, box, userUnit);
    return outDoc.save();
}

module.exports = { writePdf };
