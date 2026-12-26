// The fonts a page's text uses, as the fields need them: the PostScript name (to find
// the font file, decision 3) and how to turn shown bytes back into text.
'use strict';

const { PDFDict, PDFName } = require('pdf-lib');
const { streamBytes, lookupKeys } = require('./pdf');
const { parseToUnicode } = require('../text/char_codes');

// "/ABCDEF+JerseyM54" -> "JerseyM54": a subset's tag dropped.
function postScriptName(baseFont) {
    return String(baseFont).replace(/^\//, '').replace(/^[A-Z]{6}\+/, '');
}

// One font dictionary -> { postScriptName, twoByte, toUnicode }.
function fontInfo(dict) {
    const toUnicode = dict.lookup(PDFName.of('ToUnicode'));
    return {
        postScriptName: postScriptName(dict.get(PDFName.of('BaseFont'))),
        twoByte: String(dict.get(PDFName.of('Subtype'))) === '/Type0',
        toUnicode: toUnicode ? parseToUnicode(streamBytes(toUnicode).toString('latin1')) : null
    };
}

// Map resource name ('/T1_0') -> fontInfo, from the page's /Resources /Font.
function pageFonts(page) {
    const fonts = lookupKeys(page.doc.context, page.node, [PDFName.of('Resources'), PDFName.of('Font')]);
    const out = new Map();
    if (!(fonts instanceof PDFDict)) return out;
    for (const [name, ref] of fonts.entries()) out.set(name.toString(), fontInfo(page.doc.context.lookup(ref)));
    return out;
}

module.exports = { postScriptName, fontInfo, pageFonts };
