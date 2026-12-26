// The sheets of a PDF written as TIFFs, one per sheet, next to the PDF:
// "<name> 01.tif", "<name> 02.tif", ...
'use strict';

const { loadMupdf, renderTiff } = require('./render');

// The TIFF paths for `count` sheets of the PDF at `out`.
function tiffPaths(out, count) {
    const base = out.replace(/\.pdf$/i, '');
    return Array.from({ length: count }, (_, i) => `${base} ${String(i + 1).padStart(2, '0')}.tif`);
}

// pdfBytes' pages as TIFFs at dpi. openSink(path) -> { write, patch, close }.
// onSheet(n, count) before each sheet. Returns the paths written.
async function writeTiffs(pdfBytes, out, dpi, openSink, onSheet = () => {}) {
    const mupdf = await loadMupdf();
    const doc = mupdf.Document.openDocument(pdfBytes, 'application/pdf');
    try {
        const paths = tiffPaths(out, doc.countPages());
        paths.forEach((file, i) => {
            onSheet(i + 1, paths.length);
            const page = doc.loadPage(i), sink = openSink(file);
            try {
                renderTiff(mupdf, page, dpi, sink);
            } finally {
                sink.close();
                page.destroy();
            }
        });
        return paths;
    } finally {
        doc.destroy();
    }
}

module.exports = { tiffPaths, writeTiffs };
