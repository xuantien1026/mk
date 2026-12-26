// Layout engine 1 (xep_nhanh, lib/layout_sequential.jsx). The main parts (shirt
// fronts and backs, pant pieces) go onto shelves in print order: left to right, a
// new shelf below the tallest when a row is full, a new sheet when the sheet is full.
// Then the sleeves, in order, each drop into the topmost-leftmost free space of the
// earliest sheet with room. Parts never turn.
//
// The gap is kept by growing every part and the sheet by `gap` on their right and
// bottom: grown parts that merely do not overlap are then at least a gap apart, and a
// grown part inside the grown sheet keeps the real part inside the real sheet.
'use strict';

const { SHEET_SPEC, checkFits } = require('./spec');
const { FIT_TOLERANCE, occupy, topLeftSpot } = require('./free_rects');

// A growing layout: sheets, each with its free rects, and the placements so far.
function emptyLayout() {
    return { free: [], placements: [] };
}

function addSheet(layout, spec) {
    layout.free.push([{ x: 0, y: 0, w: spec.width + spec.gap + FIT_TOLERANCE, h: spec.height + spec.gap + FIT_TOLERANCE }]);
    return layout.free.length - 1;
}

function put(layout, sheet, x, y, part, spec) {
    layout.placements.push({ sheet, x, y, rot: 0, item: part.item });
    layout.free[sheet] = occupy(layout.free[sheet], { x, y, w: part.w + spec.gap, h: part.h + spec.gap });
}

// Step 1: the main parts on shelves, in order.
function shelveParts(layout, parts, spec) {
    const W = spec.width + spec.gap + FIT_TOLERANCE, H = spec.height + spec.gap + FIT_TOLERANCE;
    let sheet = -1, shelfY = 0, shelfH = 0, x = 0;
    for (const p of parts) {
        const w = p.w + spec.gap, h = p.h + spec.gap;
        if (sheet >= 0 && x + w > W) { shelfY += shelfH; shelfH = 0; x = 0; }
        if (sheet < 0 || shelfY + h > H) { sheet = addSheet(layout, spec); shelfY = 0; shelfH = 0; x = 0; }
        put(layout, sheet, x, shelfY, p, spec);
        x += w;
        shelfH = Math.max(shelfH, h);
    }
}

// Step 2: each sleeve into the earliest sheet with room, else a new sheet.
function fillSleeves(layout, sleeves, spec) {
    for (const s of sleeves) {
        const w = s.w + spec.gap, h = s.h + spec.gap;
        let sheet = layout.free.findIndex(free => topLeftSpot(free, w, h) !== null);
        if (sheet < 0) sheet = addSheet(layout, spec);
        const spot = topLeftSpot(layout.free[sheet], w, h);
        put(layout, sheet, spot.x, spot.y, s, spec);
    }
}

// parts, sleeves: [{ w, h, label, item }] in print order, w × h the visible size.
// Returns { sheets, placements: [{ sheet, x, y, rot, item }] }.
function layoutSequential(parts, sleeves, spec = SHEET_SPEC) {
    for (const p of [...parts, ...sleeves]) checkFits(p, p.label, spec);
    const layout = emptyLayout();
    shelveParts(layout, parts, spec);
    fillSleeves(layout, sleeves, spec);
    return { sheets: layout.free.length, placements: layout.placements };
}

module.exports = { emptyLayout, addSheet, put, shelveParts, fillSleeves, layoutSequential };
