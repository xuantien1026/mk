// Thin helpers over pdf-lib's object model.
'use strict';

const { PDFDocument, PDFString, PDFHexString, decodePDFRawStream } = require('pdf-lib');

function loadPdf(bytes) {
    return PDFDocument.load(bytes, { updateMetadata: false });
}

// Follow dictionary keys from `dict`, resolving references; undefined if any is missing.
function lookupKeys(context, dict, keys) {
    let obj = dict;
    for (const key of keys) {
        obj = obj && context.lookup(obj.get(key));
    }
    return obj;
}

// A stream's bytes with its filters (Flate etc.) undone.
function streamBytes(stream) {
    return Buffer.from(decodePDFRawStream(stream).decode());
}

// A PDF text string's value; other objects as pdf-lib prints them.
function pdfText(obj) {
    if (obj instanceof PDFString || obj instanceof PDFHexString) return obj.decodeText();
    return String(obj);
}

module.exports = { loadPdf, lookupKeys, streamBytes, pdfText };
