// Fake new-convention design documents (design_parts.jsx): top-level layers holding
// items, and artboards. Supports the few DOM calls buildLayerParts makes: adding and
// removing a layer, adding a group, duplicating an item into a group, drawing a
// rectangle and moving it to the end of its group.
const vm = require('vm');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '../..');
const PLACE = { PLACEATEND: 'end', PLACEATBEGINNING: 'begin' };

// names.jsx, design_parts.jsx and validate.jsx in one context, with Illustrator's
// ElementPlacement.
function makeLayerEnv() {
    const context = vm.createContext({ ElementPlacement: PLACE });
    for (const rel of ['lib/names.jsx', 'lib/design_parts.jsx', 'lib/validate.jsx']) {
        vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), context);
    }
    return context;
}

function put(list, item, placement) {
    if (placement === PLACE.PLACEATBEGINNING) list.unshift(item); else list.push(item);
}

function group(name) {
    const g = { name: name, typename: 'GroupItem', pageItems: [] };
    g.pathItems = {
        rectangle(top, left, width, height) {
            const r = { typename: 'PathItem', name: '', geometricBounds: [left, top, left + width, top - height], filled: true, stroked: true };
            r.move = (target, placement) => {
                const from = g.pageItems.indexOf(r);
                if (from >= 0) g.pageItems.splice(from, 1);
                put(target.pageItems, r, placement);
            };
            g.pageItems.unshift(r);
            return r;
        }
    };
    return g;
}

// An item: { name, typename (PathItem), geometricBounds, contents }, duplicable.
function item(spec) {
    const it = Object.assign({ name: '', typename: 'PathItem', geometricBounds: [0, 10, 10, 0] }, spec);
    it.duplicate = (target, placement) => {
        const copy = item(Object.assign({}, spec, { copyOf: it }));
        put(target.pageItems, copy, placement);
        return copy;
    };
    return it;
}

function layer(name, items = [], sublayers = []) {
    const l = { name: name, pageItems: items.map(item), layers: sublayers, locked: false };
    l.groupItems = { add() { const g = group(''); l.pageItems.unshift(g); return g; } };
    return l;
}

// layers: [{ name, items, layers }]; artboards: [[left, top, right, bottom]].
function makeLayerDoc(layers, artboards) {
    const doc = {
        selection: [],
        layers: layers.map(l => layer(l.name, l.items, l.layers)),
        artboards: artboards.map(r => ({ artboardRect: r }))
    };
    doc.layers.add = function () {
        const l = layer('');
        l.remove = () => { doc.layers.splice(doc.layers.indexOf(l), 1); };
        doc.layers.unshift(l);
        return l;
    };
    return doc;
}

// A box [left, top, right, bottom] of width w and height h at (x, y) bottom-left.
const box = (x, y, w, h) => [x, y + h, x + w, y];

module.exports = { makeLayerEnv, makeLayerDoc, item, box, PLACE };
