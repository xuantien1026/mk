// Paths as polygons for the nester: each subpath a closed ring of points. Straight
// segments keep only their corners; a curve is cut into chords no longer than `step`
// (lib/export_shapes.jsx's flattening).
'use strict';

const { isCurve, segmentsWithStart } = require('./path');
const { bezierPoint } = require('./bezier');

function distance(p, q) {
    return Math.hypot(p[0] - q[0], p[1] - q[1]);
}

// How many chords a curve is cut into: its control polygon (never shorter than the
// curve) divided by step, at least 1.
function chordCount(from, s, step) {
    return Math.max(1, Math.ceil((distance(from, s.c1) + distance(s.c1, s.c2) + distance(s.c2, s.to)) / step));
}

// The points of one segment after `from`, up to and including its end.
function segmentPoints(from, s, step) {
    if (!isCurve(s)) return [s.to];
    const n = chordCount(from, s, step);
    const points = [];
    for (let k = 1; k <= n; k++) points.push(bezierPoint(from, s.c1, s.c2, s.to, k / n));
    return points;
}

function samePoint(p, q) {
    return p[0] === q[0] && p[1] === q[1];
}

// A subpath as a ring [[x, y], ...], always taken as closed; a last point back on the
// start is dropped.
function traceSubpath(sp, step) {
    const ring = [sp.start];
    for (const [from, s] of segmentsWithStart({ ...sp, closed: false })) ring.push(...segmentPoints(from, s, step));
    if (ring.length > 1 && samePoint(ring[ring.length - 1], sp.start)) ring.pop();
    return ring;
}

function tracePath(path, step) {
    return path.subpaths.map(sp => traceSubpath(sp, step));
}

module.exports = { chordCount, segmentPoints, traceSubpath, tracePath };
