// Cubic Bézier helpers. Points are [x, y].
'use strict';

function bezierPoint(p0, p1, p2, p3, t) {
    const mt = 1 - t;
    const a = mt * mt * mt, b = 3 * mt * mt * t, c = 3 * mt * t * t, d = t * t * t;
    return [
        a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0],
        a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]
    ];
}

// Real roots of a*t^2 + b*t + c = 0 (degenerating to linear when a is ~0).
function quadraticRoots(a, b, c) {
    const EPS = 1e-12;
    if (Math.abs(a) < EPS) return Math.abs(b) < EPS ? [] : [-c / b];
    const disc = b * b - 4 * a * c;
    if (disc < 0) return [];
    const s = Math.sqrt(disc);
    return [(-b - s) / (2 * a), (-b + s) / (2 * a)];
}

// Parameters in (0, 1) where one coordinate of the curve has a turning point.
function extremaOnAxis(v0, v1, v2, v3) {
    // Derivative / 3 = a t^2 + b t + c
    const a = -v0 + 3 * v1 - 3 * v2 + v3;
    const b = 2 * (v0 - 2 * v1 + v2);
    const c = v1 - v0;
    return quadraticRoots(a, b, c).filter(t => t > 0 && t < 1);
}

// The points that bound the curve exactly: its ends plus its turning points.
function bezierBoundPoints(p0, p1, p2, p3) {
    const ts = extremaOnAxis(p0[0], p1[0], p2[0], p3[0])
        .concat(extremaOnAxis(p0[1], p1[1], p2[1], p3[1]));
    return [p0, p3].concat(ts.map(t => bezierPoint(p0, p1, p2, p3, t)));
}

// The curve's control points split at t (de Casteljau): [left four, right four].
function splitBezier(p0, p1, p2, p3, t) {
    const lerp = (a, b) => [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
    const a = lerp(p0, p1), b = lerp(p1, p2), c = lerp(p2, p3);
    const d = lerp(a, b), e = lerp(b, c), f = lerp(d, e);
    return [[p0, a, d, f], [f, e, c, p3]];
}

// The control points of the part of the curve between t0 and t1 (0 <= t0 < t1 <= 1).
function bezierPiece(p0, p1, p2, p3, t0, t1) {
    const right = splitBezier(p0, p1, p2, p3, t0)[1];
    return splitBezier(...right, (t1 - t0) / (1 - t0))[0];
}

module.exports = { bezierPoint, quadraticRoots, extremaOnAxis, bezierBoundPoints, splitBezier, bezierPiece };
