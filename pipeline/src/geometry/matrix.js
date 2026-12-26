// 2D affine matrices in PDF order [a, b, c, d, e, f]:
//   x' = a*x + c*y + e
//   y' = b*x + d*y + f
// Coordinates are y-up (PDF / Illustrator document space), in points.
'use strict';

const IDENTITY = Object.freeze([1, 0, 0, 1, 0, 0]);

function translation(dx, dy) {
    return [1, 0, 0, 1, dx, dy];
}

function scaling(sx, sy) {
    return [sx, 0, 0, sy, 0, 0];
}

// The matrix that applies `inner` first, then `outer`.
function compose(outer, inner) {
    const [a, b, c, d, e, f] = outer;
    const [A, B, C, D, E, F] = inner;
    return [
        a * A + c * B, b * A + d * B,
        a * C + c * D, b * C + d * D,
        a * E + c * F + e, b * E + d * F + f
    ];
}

// `m` applied about `origin` instead of (0, 0).
function about(m, origin) {
    const [ox, oy] = origin;
    return compose(translation(ox, oy), compose(m, translation(-ox, -oy)));
}

function applyToPoint(m, point) {
    const [x, y] = point;
    return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

// The matrix that undoes `m`, which must not flatten the plane.
function invert(m) {
    const [a, b, c, d, e, f] = m;
    const det = a * d - b * c;
    if (det === 0) throw new Error(`Matrix [${m.join(', ')}] cannot be inverted`);
    return [d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det];
}

module.exports = { IDENTITY, translation, scaling, compose, about, applyToPoint, invert };
