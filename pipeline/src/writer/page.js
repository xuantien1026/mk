// A page drawing one element tree.
'use strict';

const { width, height } = require('../geometry/bounds');
const { elementOps } = require('./element_ops');
const { placedSources } = require('./sources');
const { embedSources } = require('./embed');

// Adds a page to `outDoc` whose MediaBox is `box` (in the element's coordinates) and
// whose content draws `element`.
async function addElementPage(outDoc, element, box) {
    const page = outDoc.addPage([width(box), height(box)]);
    page.setMediaBox(box.left, box.bottom, width(box), height(box));
    const xobjectName = await embedSources(outDoc, page, placedSources(element));
    const content = elementOps(element, xobjectName).join('\n') + '\n';
    page.node.addContentStream(outDoc.context.register(outDoc.context.flateStream(content)));
    return page;
}

module.exports = { addElementPage };
