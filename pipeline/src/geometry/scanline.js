// Horizontal scanline queries over a flattened path (see path.flattenPath).
// Ported unchanged from nhay_size.jsx, which uses them to find room for the SIZE label.
'use strict';

// The x-intervals [[x0, x1], ...] inside the shape on the line y = Y (even-odd).
function intervalsAtY(pieces, Y) {
    const xs = [];
    for (const [a, b] of pieces) {
        const ya = a[1], yb = b[1];
        if ((ya <= Y && Y < yb) || (yb <= Y && Y < ya)) {
            xs.push(a[0] + (b[0] - a[0]) * (Y - ya) / (yb - ya));
        }
    }
    xs.sort((p, q) => p - q);
    const out = [];
    for (let j = 0; j + 1 < xs.length; j += 2) out.push([xs[j], xs[j + 1]]);
    return out;
}

// The interval containing x on line y, or undefined.
function intervalContaining(pieces, x, y) {
    return intervalsAtY(pieces, y).find(iv => iv[0] <= x && x <= iv[1]);
}

// The free horizontal room around x across the band y0..y1, sampled on lines + 1
// scanlines: { left, right }, or null if x falls outside the shape on any of them.
function roomAround(pieces, x, y0, y1, lines) {
    let left = -Infinity, right = Infinity;
    for (let k = 0; k <= lines; k++) {
        const iv = intervalContaining(pieces, x, y0 + (y1 - y0) * k / lines);
        if (!iv) return null;
        left = Math.max(left, iv[0]);
        right = Math.min(right, iv[1]);
    }
    return { left, right };
}

// The middle x of the piece starts lying within `tol` of the bottom line, or null.
function bottomCenterX(pieces, bottomY, tol) {
    let min = Infinity, max = -Infinity;
    for (const [start] of pieces) {
        if (start[1] > bottomY + tol) continue;
        min = Math.min(min, start[0]);
        max = Math.max(max, start[0]);
    }
    return min === Infinity ? null : (min + max) / 2;
}

module.exports = { intervalsAtY, intervalContaining, roomAround, bottomCenterX };
