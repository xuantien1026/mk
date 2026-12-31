// A fake Illustrator document with what the host files rely on: colours are copied when
// read and written, locked items refuse changes and selection, text can be coloured by
// its characters or by its Appearance, and the current fill and stroke are the selected
// item's.
'use strict';

const cmyk = (c, m, y, k) => ({ typename: 'CMYKColor', cyan: c, magenta: m, yellow: y, black: k });
const gray = k => ({ typename: 'GrayColor', gray: k });
const rgb = () => ({ typename: 'RGBColor', red: 1, green: 2, blue: 3 });
const pattern = () => ({ typename: 'PatternColor' });
const spot = (color, tint = 100, colorType = 'process') => ({ typename: 'SpotColor', tint, spot: { color, colorType } });
const gradientColor = (gradient, more) => ({ typename: 'GradientColor', gradient, angle: 0, ...more });

function CMYKColor() { this.typename = 'CMYKColor'; }
function GradientColor() { this.typename = 'GradientColor'; }

// Illustrator's objects a host environment needs, for a document or none.
function illustrator(doc) {
    return {
        app: { version: '27.0', documents: doc ? [doc] : [], activeDocument: doc }, CMYKColor, GradientColor,
        ColorModel: { REGISTRATION: 'registration' }, DocumentColorSpace: { CMYK: 'cmyk' }, $: { sleep() {} }
    };
}

// [c, m, y, k], or the name of the gradient or the type of anything else.
function readColor(color) {
    if (!color) return null;
    if (color.typename === 'CMYKColor') return [color.cyan, color.magenta, color.yellow, color.black];
    return color.typename === 'GradientColor' ? color.gradient.name : color.typename;
}

function gradient(name, colors, { type = 'linear' } = {}) {
    const stops = colors.map((color, i) => ({ color, rampPoint: i * 100 / (colors.length - 1), midPoint: 50, opacity: 100 }));
    stops.add = () => { stops.push({}); };
    return { name, type, gradientStops: stops };
}

function isLocked(item) {
    return Boolean(item) && (item.locked === true || isLocked(item.parent));
}

// Colour properties that copy, and refuse changes while `owner` is locked.
function withColors(object, colors, owner = object) {
    for (const [property, start] of Object.entries(colors)) {
        let value = start;
        Object.defineProperty(object, property, {
            enumerable: true, configurable: true,
            get: () => value && { ...value },
            set: next => { if (isLocked(owner)) throw new Error('Target layer cannot be modified'); value = { ...next }; }
        });
    }
    return object;
}

function item(typename, more) {
    return { typename, name: '', locked: false, geometricBounds: [0, 10, 10, 0], ...more };
}

function path({ fill, stroke, ...more } = {}) {
    return withColors(item('PathItem', { area: -100, filled: Boolean(fill), stroked: Boolean(stroke), ...more }), { fillColor: fill, strokeColor: stroke });
}

function compound(paths, more) {
    const it = item('CompoundPathItem', { pathItems: paths, ...more });
    paths.forEach(p => { p.parent = it; });
    return it;
}

function group(children, more) {
    const it = item('GroupItem', { pageItems: children, ...more });
    children.forEach(c => { c.parent = it; });
    return it;
}

const NO_COLOR = { typename: 'NoColor' };

// characters: [{ fill, stroke }]; appearance: { fill, stroke } when coloured there.
function text(characters, { appearance, ...more } = {}) {
    const it = item('TextFrame', more);
    it.textRanges = characters.map(c => ({ characterAttributes: withColors({}, { fillColor: c.fill || NO_COLOR, strokeColor: c.stroke || NO_COLOR }, it) }));
    const all = {};
    for (const property of ['fillColor', 'strokeColor']) {
        Object.defineProperty(all, property, {
            get: () => it.textRanges[0].characterAttributes[property],
            set: color => { for (const r of it.textRanges) r.characterAttributes[property] = color; }
        });
    }
    it.textRange = { characterAttributes: all };
    it.shown = appearance && withColors({}, { fillColor: appearance.fill, strokeColor: appearance.stroke }, it);
    return it;
}

function layer(items, { layers = [], ...more } = {}) {
    const it = { typename: 'Layer', visible: true, locked: false, pageItems: items, layers, ...more };
    [...items, ...layers].forEach(c => { c.parent = it; });
    return it;
}

function eachItem(container, visit) {
    for (const it of container.pageItems || []) { visit(it); eachItem(it, visit); }
    for (const l of container.layers || []) eachItem(l, visit);
}

// What a selected item shows its colours through.
function shownOwner(it) {
    return it.typename === 'TextFrame' ? it.shown || it.textRange.characterAttributes : it;
}

function addDefaultColor(doc, property, defaultProperty, switchName) {
    let unselected = cmyk(0, 0, 0, 0);
    const owner = () => (doc.selection && doc.selection.length ? shownOwner(doc.selection[0]) : null);
    Object.defineProperty(doc, defaultProperty, {
        configurable: true,
        get: () => (owner() ? owner()[property] : { ...unselected }),
        set: color => { if (owner()) owner()[property] = color; else unselected = color; }
    });
    Object.defineProperty(doc, switchName, { configurable: true, get: () => { const c = doc[defaultProperty]; return Boolean(c) && c.typename !== 'NoColor'; } });
}

function named(list, make) {
    list.add = () => { const it = make(list.length); list.push(it); return it; };
    return list;
}

function makeDoc(layers, { selected = [], colorSpace = 'cmyk' } = {}) {
    let selection = selected;
    const doc = { typename: 'Document', documentColorSpace: colorSpace, layers };
    Object.defineProperty(doc, 'selection', { get: () => selection, set: next => { selection = next || []; } });
    layers.forEach(l => { l.parent = doc; });
    eachItem(doc, it => Object.defineProperty(it, 'selected', { set: () => { if (!isLocked(it)) selection = [it]; } }));
    addDefaultColor(doc, 'fillColor', 'defaultFillColor', 'defaultFilled');
    addDefaultColor(doc, 'strokeColor', 'defaultStrokeColor', 'defaultStroked');
    doc.swatches = named([{ name: '[None]' }], () => ({}));
    doc.gradients = named([], n => gradient(`New Gradient ${n + 1}`, [cmyk(0, 0, 0, 0), cmyk(0, 0, 0, 100)]));
    return doc;
}

module.exports = {
    cmyk, gray, rgb, pattern, spot, gradientColor, gradient, readColor, illustrator, isLocked,
    item, path, compound, group, text, layer, makeDoc
};
