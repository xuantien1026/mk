// The external drawings (placed elements' sources: { doc, pageIndex }) in a tree.
'use strict';

function placedSources(el) {
    if (el.kind === 'placed') return [el.source];
    return (el.children || []).flatMap(placedSources);
}

// The sources grouped by document, each page once, in first-seen order:
// [{ doc, sources: [...] }]. Embedding a group in one go copies the objects its
// pages share (fonts, images) only once.
function groupByDoc(sources) {
    const docs = new Map();
    for (const s of sources) {
        const pages = docs.get(s.doc) || new Map();
        if (!pages.has(s.pageIndex)) pages.set(s.pageIndex, s);
        docs.set(s.doc, pages);
    }
    return [...docs].map(([doc, pages]) => ({ doc, sources: [...pages.values()] }));
}

module.exports = { placedSources, groupByDoc };
