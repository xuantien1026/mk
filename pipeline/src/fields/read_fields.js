// The TEN and SO fields of a design (decision 2: each on its own top-level layer).
// A field is read from what its layer draws on a part's page:
//   - where and how big: the first text object's font, size and matrix, and its text
//     (the placeholder);
//   - how it looks: every fill and stroke the layer paints, in order (Illustrator
//     writes a text with several fills and strokes as one text object per fill and
//     the strokes as paths), which drawField repeats for the new text.
// Coordinates are the part's own: the page's, less the MediaBox's corner, as the
// placed design draws it.
//
// A layer that draws only outlines holds a text with a Warp effect (Illustrator writes
// that as outlines): its text comes from Illustrator's own data (native_fields.js), its
// appearance from the outlines' paints, one per run of the same paint (one outline per
// letter and paint).
'use strict';

const { translation, compose } = require('../geometry/matrix');
const { makePaint } = require('../elements/element');
const { lengthScale } = require('../elements/visible_bounds');
const { pageContentText, layerNamesOfPage } = require('../readers/pdf_content');
const { parseOps } = require('../readers/content_ops');
const { drawingEvents } = require('../readers/page_drawing');
const { pageFonts } = require('../readers/page_fonts');
const { decodeText } = require('../text/char_codes');
const { readNativeText } = require('../readers/ai_private');
const { nativeFields } = require('./native_fields');

// A written colour as CMYK, which is all the writer draws: gray converts, the rest is
// refused.
function cmyk(colour, layer) {
    if (colour && colour.length === 4) return colour;
    if (colour && colour.length === 1) return [0, 0, 0, 1 - colour[0]];
    throw new Error(`Lớp ${layer}: màu ${JSON.stringify(colour)} không được hỗ trợ (chỉ CMYK hoặc xám).`);
}

// Text rendering modes 0-2 (and 4-6, the same plus clipping): fill, stroke, both;
// 3 and 7 are invisible.
function textPaints(mode) {
    const m = mode % 4;
    return { fill: m === 0 || m === 2, stroke: m === 1 || m === 2 };
}

const PATH_PAINTS = {
    S: { stroke: true }, s: { stroke: true },
    f: { fill: true }, F: { fill: true }, 'f*': { fill: true },
    B: { fill: true, stroke: true }, 'B*': { fill: true, stroke: true }, b: { fill: true, stroke: true }, 'b*': { fill: true, stroke: true }
};

// One event's paint, or null when it paints nothing.
function eventPaint(e) {
    const uses = e.kind === 'text' ? textPaints(e.mode) : PATH_PAINTS[e.op];
    if (!uses.fill && !uses.stroke) return null;
    const scale = lengthScale(e.kind === 'text' ? e.matrix : e.ctm);
    return makePaint({
        fill: uses.fill ? cmyk(e.fill, e.layer) : null,
        stroke: uses.stroke ? cmyk(e.stroke, e.layer) : null,
        strokeWidth: uses.stroke ? e.lineWidth * scale : 0
    });
}

// The layer's paints in drawing order; a text object counts once, however many runs
// it shows.
function appearanceOf(events) {
    const seen = new Set(), paints = [];
    for (const e of events) {
        if (e.kind === 'text') {
            if (seen.has(e.block)) continue;
            seen.add(e.block);
        }
        const paint = eventPaint(e);
        if (paint) paints.push(paint);
    }
    return paints;
}

// The field drawn by `events` (one layer's, on one page), or null when it shows no
// text. fonts: pageFonts; corner: the MediaBox's [left, bottom]; order: where the
// field comes in the page's drawing (fields are drawn in that order).
function fieldOf(layer, events, fonts, corner, order = 0) {
    const texts = events.filter(e => e.kind === 'text');
    if (!texts.length) return null;
    const first = texts[0], font = fonts.get(first.font);
    if (!font) throw new Error(`Lớp ${layer}: không tìm thấy font ${first.font} của chữ.`);
    const runs = texts.filter(e => e.block === first.block);
    const textSpace = [first.size * first.hscale / 100, 0, 0, first.size, 0, first.rise];
    return {
        layer, order,
        font: font.postScriptName,
        placeholder: runs.map(e => decodeText(e.bytes, font)).join(''),
        matrix: compose(translation(-corner[0], -corner[1]), compose(first.matrix, textSpace)),
        appearance: appearanceOf(events)
    };
}

const samePaint = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// The paints of outlines (path events, which always paint) in order, a run of the
// same paint once.
function outlineAppearance(events) {
    const paints = [];
    for (const e of events) {
        const paint = eventPaint(e);
        if (!(paints.length && samePaint(paints.at(-1), paint))) paints.push(paint);
    }
    return paints;
}

// One page's field layers: { fields: { TEN, SO } from text in the PDF, outlined:
// [{ layer, events, order }] for layers that draw only outlines }. A layer that draws
// nothing is neither.
function pageFields(page, fieldNames) {
    const names = layerNamesOfPage(page), out = { fields: {}, outlined: [] };
    if (!Object.values(names).some(n => fieldNames.includes(n))) return out;
    const events = drawingEvents(parseOps(pageContentText(page)), names);
    const { x, y } = page.getMediaBox(), fonts = pageFonts(page);
    for (const layer of fieldNames) {
        const own = events.filter(e => e.layer === layer);
        if (!own.length) continue;
        const order = events.indexOf(own[0]);
        const field = fieldOf(layer, own, fonts, [x, y], order);
        if (field) out.fields[layer] = field;
        else out.outlined.push({ layer, events: own, order });
    }
    return out;
}

// The field of an outlined layer on page `index`, from the native fields.
function outlinedField(native, index, { layer, events, order }) {
    const field = native.get(index)?.[layer];
    if (!field) throw new Error(`Lớp ${layer}, trang ${index + 1}: chỉ có hình vẽ, không có chữ — hãy để ${layer} là chữ (không Create Outlines).`);
    if (!field.warp) throw new Error(`Lớp ${layer}, trang ${index + 1}: chữ không có trong PDF nhưng cũng không có hiệu ứng Warp.`);
    return { ...field, order, appearance: outlineAppearance(events) };
}

// Map pageIndex -> { TEN, SO }, for the pages that have any. nativeOf() gives the
// design's native text; it is read only when some field is outlined.
function readFields(pdfDoc, fieldNames, nativeOf = () => readNativeText(pdfDoc)) {
    const out = new Map(), outlined = [];
    pdfDoc.getPages().forEach((page, i) => {
        const found = pageFields(page, fieldNames);
        if (Object.keys(found.fields).length) out.set(i, found.fields);
        for (const o of found.outlined) outlined.push([i, o]);
    });
    if (!outlined.length) return out;
    const native = nativeFields(nativeOf(), [...new Set(outlined.map(([, o]) => o.layer))]);
    for (const [i, o] of outlined) out.set(i, { ...out.get(i), [o.layer]: outlinedField(native, i, o) });
    return out;
}

module.exports = { cmyk, textPaints, PATH_PAINTS, eventPaint, appearanceOf, fieldOf, outlineAppearance, pageFields, outlinedField, readFields };
