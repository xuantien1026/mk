// Embedding placed sources (pages of other PDFs) as Form XObjects of a page.
'use strict';

const { groupByDoc } = require('./sources');

// The page's MediaBox as a box; the form then draws it at (0, 0)-(width, height),
// even when the box does not start at the origin.
function mediaBoxOf(page) {
    const { x, y, width, height } = page.getMediaBox();
    return { left: x, bottom: y, right: x + width, top: y + height };
}

// Embeds one document's pages in a single call, so shared objects are copied once.
// Returns [[source, form], ...].
async function embedGroup(outDoc, { doc, sources }) {
    const pages = sources.map(s => doc.getPage(s.pageIndex));
    const forms = await outDoc.embedPages(pages, pages.map(mediaBoxOf));
    return sources.map((s, i) => [s, forms[i]]);
}

// Embeds each source once into `outDoc`, registers it on `page`, and returns
// xobjectName(source) for the element writer.
async function embedSources(outDoc, page, sources) {
    const names = new Map();
    for (const group of groupByDoc(sources)) {
        const byPage = new Map();
        for (const [s, form] of await embedGroup(outDoc, group)) {
            byPage.set(s.pageIndex, page.node.newXObject('Fm', form.ref).decodeText());
        }
        names.set(group.doc, byPage);
    }
    return source => names.get(source.doc).get(source.pageIndex);
}

module.exports = { mediaBoxOf, embedGroup, embedSources };
