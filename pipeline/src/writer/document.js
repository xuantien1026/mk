// A whole output PDF.
'use strict';

const { PDFDocument } = require('pdf-lib');
const { addElementPage } = require('./page');
const { placedSources } = require('./sources');
const { embedForms } = require('./embed');

// pages: [{ element, box, userUnit }] -> the PDF's bytes (userUnit defaults to 1).
// Every source is embedded once and shared by all the pages that draw it.
async function writePdf(pages) {
    const outDoc = await PDFDocument.create();
    const forms = await embedForms(outDoc, pages.flatMap(p => placedSources(p.element)));
    for (const { element, box, userUnit } of pages) await addElementPage(outDoc, element, box, userUnit, forms);
    return outDoc.save();
}

module.exports = { writePdf };
