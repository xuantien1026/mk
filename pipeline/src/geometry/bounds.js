// Axis-aligned boxes { left, bottom, right, top } in y-up space (top >= bottom).
'use strict';

function boundsOfPoints(points) {
    if (points.length === 0) return null;
    let left = Infinity, bottom = Infinity, right = -Infinity, top = -Infinity;
    for (const [x, y] of points) {
        left = Math.min(left, x);
        bottom = Math.min(bottom, y);
        right = Math.max(right, x);
        top = Math.max(top, y);
    }
    return { left, bottom, right, top };
}

// Union of boxes; null entries (empty things) are skipped, all-empty gives null.
function unionBounds(list) {
    const corners = list.filter(Boolean).flatMap(b => [[b.left, b.bottom], [b.right, b.top]]);
    return boundsOfPoints(corners);
}

function width(b) {
    return b.right - b.left;
}

function height(b) {
    return b.top - b.bottom;
}

function center(b) {
    return [(b.left + b.right) / 2, (b.bottom + b.top) / 2];
}

// Whether `inner` lies inside `outer` (edges may touch, within `tol`).
function contains(outer, inner, tol = 0) {
    return inner.left >= outer.left - tol && inner.right <= outer.right + tol
        && inner.bottom >= outer.bottom - tol && inner.top <= outer.top + tol;
}

// The box grown by `margin` on every side (shrunk when negative).
function expandBounds(b, margin) {
    return { left: b.left - margin, bottom: b.bottom - margin, right: b.right + margin, top: b.top + margin };
}

module.exports = { boundsOfPoints, unionBounds, width, height, center, contains, expandBounds };
