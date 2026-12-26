// Free space on a sheet as maximal free rectangles (MaxRects), for layout engine 1.
// Rects are { x, y, w, h }, y down.
'use strict';

const FIT_TOLERANCE = 0.001;   // pt, so an exact fit is not lost to float rounding

function rectInside(a, b) {
    return a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h;
}

function overlaps(a, b) {
    return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

// The up to 4 maximal pieces of free rect f around the used rect r (which overlaps it).
function piecesAround(f, r) {
    const pieces = [];
    if (r.x > f.x) pieces.push({ x: f.x, y: f.y, w: r.x - f.x, h: f.h });
    if (r.x + r.w < f.x + f.w) pieces.push({ x: r.x + r.w, y: f.y, w: f.x + f.w - r.x - r.w, h: f.h });
    if (r.y > f.y) pieces.push({ x: f.x, y: f.y, w: f.w, h: r.y - f.y });
    if (r.y + r.h < f.y + f.h) pieces.push({ x: f.x, y: r.y + r.h, w: f.w, h: f.y + f.h - r.y - r.h });
    return pieces;
}

// Drops every rect lying inside another; of two identical rects the first stays.
function dropContained(rects) {
    return rects.filter((a, m) => !rects.some((b, n) =>
        n !== m && rectInside(a, b) && (n < m || !rectInside(b, a))));
}

// The free rects after rect r is used.
function occupy(freeRects, r) {
    return dropContained(freeRects.flatMap(f => overlaps(f, r) ? piecesAround(f, r) : [f]));
}

// The topmost, then leftmost, free rect that holds a w × h part, or null.
function topLeftSpot(freeRects, w, h) {
    let best = null;
    for (const f of freeRects) {
        if (best && (f.y > best.y || (f.y === best.y && f.x >= best.x))) continue;
        if (w <= f.w + FIT_TOLERANCE && h <= f.h + FIT_TOLERANCE) best = f;
    }
    return best;
}

module.exports = { FIT_TOLERANCE, rectInside, overlaps, piecesAround, dropContained, occupy, topLeftSpot };
