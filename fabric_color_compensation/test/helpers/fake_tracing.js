// What tracing artwork needs of Illustrator, on top of fake_doc: art that can be moved,
// copied, removed, rasterized and traced. The trace gives the pieces a test asks for.
'use strict';

const { illustrator, item } = require('./fake_doc');

const PLACE = { PLACEATBEGINNING: 'first', PLACEATEND: 'last', PLACEBEFORE: 'before' };

function listOf(owner) {
    return owner.pageItems || owner.pathItems;
}

function take(it) {
    const list = listOf(it.parent), at = list.indexOf(it);
    if (at < 0) throw new Error('No such element');
    list.splice(at, 1);
}

function put(it, target, place) {
    const owner = place === PLACE.PLACEBEFORE ? target.parent : target, list = listOf(owner);
    list.splice(place === PLACE.PLACEBEFORE ? list.indexOf(target) : place === PLACE.PLACEATEND ? list.length : 0, 0, it);
    it.parent = owner;
    return it;
}

// Any item, with what moving and copying needs.
function art(typename, more) {
    const it = item(typename, { visibleBounds: [0, 10, 10, 0], opacity: 50, ...more });
    (it.pageItems || it.pathItems || []).forEach(c => { c.parent = it; });
    it.remove = () => take(it);
    it.move = (target, place) => { take(it); put(it, target, place); };
    it.duplicate = (target, place) => put(art(typename, { ...more }), target, place);
    return it;
}

const piece = (fillColor, geometricBounds = [1, 9, 9, 1], more) => art('PathItem', { filled: true, fillColor, geometricBounds, area: 64, ...more });

function makeLayer(items = []) {
    const layer = { typename: 'Layer', pageItems: items, layers: [], visible: true, removed: false, remove() { layer.removed = true; } };
    items.forEach(it => { it.parent = layer; });
    layer.pathItems = { rectangle: (top, left, width, height) => put(art('PathItem', { geometricBounds: [left, top, left + width, top - height] }), layer, PLACE.PLACEATBEGINNING) };
    layer.groupItems = { add: () => put(art('GroupItem', { pageItems: [] }), layer, PLACE.PLACEATBEGINNING) };
    return layer;
}

// traces: what each tracing gives, in order. merge(group): what selecting it leads to.
function tracingEnv(items, traces, { merge = group => [group] } = {}) {
    const layers = [makeLayer(items)], shots = [], commands = [];
    const doc = {
        typename: 'Document', layers, selection: null,
        rasterize(group, box, options) {
            const tracingOptions = {}, traced = art('GroupItem', { pageItems: traces.shift() || [] });
            traced.parent = makeLayer([traced]);
            shots.push({ backdrop: group.pageItems.at(-1).fillColor, contents: group.pageItems.map(i => [i.typename, i.opacity]), box, options, tracingOptions });
            return { trace: () => ({ tracing: { tracingOptions, expandTracing: () => traced } }) };
        }
    };
    layers.add = () => { const l = makeLayer(); layers.push(l); return l; };
    const globals = {
        ...illustrator(doc), ElementPlacement: PLACE, RasterizeOptions: function () {},
        RasterizationColorModel: { GRAYSCALE: 'gray' }, AntiAliasingMethod: { ARTOPTIMIZED: 'art' },
        BlendModes: { NORMAL: 'normal', OVERLAY: 'overlay' }, TracingModeType: { TRACINGMODEBLACKANDWHITE: 'bw' }
    };
    globals.app.executeMenuCommand = name => {
        commands.push(name);
        if (name === 'expandStyle') doc.selection = merge(layers.at(-1).pageItems.find(i => i.selected));
    };
    return { doc, globals, shots, commands, layer: layers[0] };
}

module.exports = { PLACE, art, piece, makeLayer, tracingEnv };
