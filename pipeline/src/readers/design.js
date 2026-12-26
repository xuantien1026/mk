// A design file saved by the pipeline's convention:
//   - each part on its own top-level layer named after it (THAN_TRUOC, TAY_TRAI, ...)
//   - each part on its own artboard, which is the part's fit box
//   - the name and the number (TEN, SO) on their own top-level layers, over a part
//   - saved with "Create PDF Compatible File" on
// Each artboard is a PDF page; a page belongs to the one known layer that draws on it.
'use strict';

const { FIELD } = require('../domain/names');
const { makePlaced } = require('../elements/element');
const { pageContentText, layerNamesOfPage, drawingPerLayer } = require('./pdf_content');

const FIELD_NAMES = Object.values(FIELD);

// The layers that draw something on a page, split into known and unknown names
// (the field layers are neither: they may draw over any part).
function layersOnPage(page, knownNames) {
    const amounts = drawingPerLayer(pageContentText(page), layerNamesOfPage(page));
    const drawn = Object.keys(amounts).filter(n => amounts[n] > 0 && !FIELD_NAMES.includes(n));
    return {
        known: drawn.filter(n => knownNames.includes(n)),
        unknown: drawn.filter(n => !knownNames.includes(n))
    };
}

// Problems with one page, as messages (empty when the page is fine).
function pageProblems(pageNumber, layers, found) {
    const problems = [];
    if (layers.unknown.length) problems.push(`Trang ${pageNumber}: lớp không hợp lệ có nội dung: ${layers.unknown.join(', ')}`);
    if (layers.known.length > 1) problems.push(`Trang ${pageNumber}: có nhiều phần trên cùng một artboard: ${layers.known.join(', ')}`);
    const again = layers.known.length === 1 && found.get(layers.known[0]);
    if (again) problems.push(`${layers.known[0]} xuất hiện trên nhiều artboard (trang ${again.source.pageIndex + 1} và ${pageNumber})`);
    return problems;
}

// Map part name -> placed element (source { doc, pageIndex }, the artboard's size).
// Throws one error listing every problem found.
function readDesign(pdfDoc, knownNames) {
    const parts = new Map(), problems = [];
    pdfDoc.getPages().forEach((page, pageIndex) => {
        const layers = layersOnPage(page, knownNames);
        problems.push(...pageProblems(pageIndex + 1, layers, parts));
        if (layers.known.length !== 1) return;
        const { width, height } = page.getSize();
        parts.set(layers.known[0], makePlaced({ doc: pdfDoc, pageIndex }, width, height, layers.known[0]));
    });
    if (problems.length) throw new Error('File thiết kế không đúng quy ước:\n- ' + problems.join('\n- '));
    return parts;
}

module.exports = { layersOnPage, pageProblems, readDesign };
