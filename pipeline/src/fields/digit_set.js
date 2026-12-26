// A pre-drawn digit set (SO_AO for shirts, SO_QUAN for pants): ten digits named 0-9
// as in the jsx (validate.jsx), on a top-level layer of the set's name that has an
// artboard of its own. The PDF draws the set without names, so each digit's name and
// box come from Illustrator's data, and its shapes and colours from the PDF: every
// shape belongs to the digit whose box holds its centre.
'use strict';

const { translation } = require('../geometry/matrix');
const { transformPath, pathBounds } = require('../geometry/path');
const { center, contains, expandBounds } = require('../geometry/bounds');
const { makeShape, makeGroup } = require('../elements/element');
const { topLevelLayers, artboards, layerItems } = require('../readers/native_doc');
const { parseOps } = require('../readers/content_ops');
const { pageContentText, layerNamesOfPage } = require('../readers/pdf_content');
const { pagePaths, CLIP_OPS } = require('../readers/page_paths');
const { eventPaint } = require('./read_fields');

const DIGITS = Object.freeze([...'0123456789']);
const SLACK = 0.5;   // pt: rounding between the PDF and Illustrator's data

function invalid(name, problems) {
    return new Error(`Bộ số vector "${name}" không hợp lệ:\n- ${problems.join('\n- ')}`);
}

// The problems with a set's named items: a digit missing or named twice.
function digitProblems(items) {
    return DIGITS.flatMap(d => {
        const n = items.filter(i => i.name === d).length;
        if (n === 0) return [`thiếu số ${d}`];
        return n > 1 ? [`số ${d} xuất hiện ${n} lần`] : [];
    });
}

// Map digit -> its box on the set's page (y up, from the artboard's bottom-left).
function digitBoxes(native, name, pageIndex) {
    const layer = topLevelLayers(native).find(l => l.name === name);
    if (!layer) throw invalid(name, [`không tìm thấy lớp ${name} trong dữ liệu Illustrator`]);
    const items = layerItems(layer.lines);
    const problems = digitProblems(items);
    if (problems.length) throw invalid(name, problems);
    const { art } = artboards(native)[pageIndex];
    return new Map(DIGITS.map(d => {
        const b = items.find(i => i.name === d).bounds;
        return [d, { left: b.left - art.left, bottom: b.bottom - art.bottom, right: b.right - art.left, top: b.top - art.bottom }];
    }));
}

// The set's shapes on its page, from the MediaBox corner. A clipping path is allowed
// only when it keeps the whole page (Illustrator clips to the artboard); anything but
// paths is refused.
function setShapes(page, name) {
    const { x, y, width, height } = page.getMediaBox();
    const pageBox = { left: x, bottom: y, right: x + width, top: y + height };
    const toCorner = translation(-x, -y);
    const shapes = [];
    for (const e of pagePaths(parseOps(pageContentText(page)), layerNamesOfPage(page))) {
        if (e.layer !== name) continue;
        if (CLIP_OPS.has(e.kind)) {
            if (!contains(pathBounds(e.path), pageBox, SLACK)) throw invalid(name, ['có vùng cắt (clipping mask) bên trong, chưa được hỗ trợ']);
            continue;
        }
        if (e.kind !== 'path') throw invalid(name, [`có nội dung không phải hình vẽ (${e.kind}: ảnh, gradient...), chưa được hỗ trợ`]);
        const paint = eventPaint(e);
        if (paint) shapes.push(makeShape(transformPath(e.path, toCorner), paint));
    }
    return shapes;
}

// Map digit -> a group of its shapes. A shape in no digit's box, or a digit without
// shapes, is an error.
function assignDigits(shapes, boxes, name) {
    const owned = new Map(DIGITS.map(d => [d, []]));
    for (const s of shapes) {
        const c = center(pathBounds(s.path));
        const d = DIGITS.find(k => contains(expandBounds(boxes.get(k), SLACK), { left: c[0], bottom: c[1], right: c[0], top: c[1] }));
        if (d === undefined) throw invalid(name, [`có hình nằm ngoài các số 0–9 (tâm tại ${c.map(v => v.toFixed(1)).join(', ')})`]);
        owned.get(d).push(s);
    }
    const empty = DIGITS.filter(d => !owned.get(d).length);
    if (empty.length) throw invalid(name, empty.map(d => `số ${d} không có hình vẽ trong PDF`));
    return new Map(DIGITS.map(d => [d, makeGroup(owned.get(d), d)]));
}

// The set drawn on page pageIndex of pdfDoc.
function readDigitSet(pdfDoc, native, name, pageIndex) {
    return assignDigits(setShapes(pdfDoc.getPage(pageIndex), name), digitBoxes(native, name, pageIndex), name);
}

module.exports = { DIGITS, digitProblems, digitBoxes, setShapes, assignDigits, readDigitSet };
