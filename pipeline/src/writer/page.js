// A page drawing one element tree.
'use strict';

const { PDFName, PDFNumber } = require('pdf-lib');
const { scaling } = require('../geometry/matrix');
const { width, height } = require('../geometry/bounds');
const { transform } = require('../elements/transform');
const { elementOps } = require('./element_ops');
const { placedSources } = require('./sources');
const { embedForms, registerForms } = require('./embed');

function scaleBox(b, s) {
    return { left: b.left * s, bottom: b.bottom * s, right: b.right * s, top: b.top * s };
}

// Adds a page to `outDoc` whose MediaBox is `box` (in the element's coordinates) and
// whose content draws `element`. With a `userUnit` u > 1 the page is written 1/u
// as big and marked /UserUnit u, so viewers show it at full size (this is how
// Illustrator writes pages over 14400 pt). `forms` (embedForms) are the document's
// embedded sources; without them this page's sources are embedded for it alone.
async function addElementPage(outDoc, element, box, userUnit = 1, forms = undefined) {
    const s = 1 / userUnit, b = scaleBox(box, s);
    const page = outDoc.addPage([width(b), height(b)]);
    page.setMediaBox(b.left, b.bottom, width(b), height(b));
    if (userUnit !== 1) page.node.set(PDFName.of('UserUnit'), PDFNumber.of(userUnit));
    const sources = placedSources(element);
    const xobjectName = registerForms(page, forms ?? await embedForms(outDoc, sources), sources);
    const content = elementOps(transform(element, scaling(s, s)), xobjectName).join('\n') + '\n';
    page.node.addContentStream(outDoc.context.register(outDoc.context.flateStream(content)));
    return page;
}

module.exports = { scaleBox, addElementPage };
