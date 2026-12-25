// Vector paths, y-up, in points.
//
//   path     = { subpaths: [subpath] }
//   subpath  = { start: [x, y], segments: [segment], closed: boolean }
//   segment  = { to: [x, y] }                      straight line
//            | { c1: [x, y], c2: [x, y], to: [x, y] } cubic Bézier
'use strict';

const { applyToPoint } = require('./matrix');
const { boundsOfPoints } = require('./bounds');
const { bezierPoint, bezierBoundPoints } = require('./bezier');

function makePath(subpaths) {
    return { subpaths };
}

function makeSubpath(start, segments, closed) {
    return { start, segments, closed };
}

function lineTo(to) {
    return { to };
}

function curveTo(c1, c2, to) {
    return { c1, c2, to };
}

function isCurve(segment) {
    return segment.c1 !== undefined;
}

// A closed rectangle covering a bounds box, counter-clockwise from bottom-left.
function rectPath(b) {
    return makePath([makeSubpath([b.left, b.bottom], [
        lineTo([b.right, b.bottom]),
        lineTo([b.right, b.top]),
        lineTo([b.left, b.top])
    ], true)]);
}

function transformSegment(segment, m) {
    const to = applyToPoint(m, segment.to);
    if (!isCurve(segment)) return lineTo(to);
    return curveTo(applyToPoint(m, segment.c1), applyToPoint(m, segment.c2), to);
}

// Affine maps take Bézier control points to control points, so this is exact.
function transformPath(path, m) {
    return makePath(path.subpaths.map(sp => makeSubpath(
        applyToPoint(m, sp.start),
        sp.segments.map(s => transformSegment(s, m)),
        sp.closed
    )));
}

// Every segment of a subpath as [from, segment], plus the closing line if closed.
function segmentsWithStart(sp) {
    const out = [];
    let cur = sp.start;
    for (const s of sp.segments) {
        out.push([cur, s]);
        cur = s.to;
    }
    if (sp.closed) out.push([cur, lineTo(sp.start)]);
    return out;
}

function segmentBoundPoints(from, s) {
    return isCurve(s) ? bezierBoundPoints(from, s.c1, s.c2, s.to) : [from, s.to];
}

// Exact bounds of the drawn curve (not its control points), like geometricBounds.
function pathBounds(path) {
    const points = [];
    for (const sp of path.subpaths) {
        points.push(sp.start);
        for (const [from, s] of segmentsWithStart(sp)) points.push(...segmentBoundPoints(from, s));
    }
    return boundsOfPoints(points);
}

// The path as straight pieces [[x0, y0], [x1, y1]]. Like nhay_size.jsx, every segment
// (straight ones too) is cut into `steps` pieces, so scanline code sees the same points.
function flattenPath(path, steps) {
    const pieces = [];
    for (const sp of path.subpaths) {
        for (const [from, s] of segmentsWithStart(sp)) {
            const c1 = isCurve(s) ? s.c1 : from;
            const c2 = isCurve(s) ? s.c2 : s.to;
            let prev = from;
            for (let k = 1; k <= steps; k++) {
                const pt = bezierPoint(from, c1, c2, s.to, k / steps);
                pieces.push([prev, pt]);
                prev = pt;
            }
        }
    }
    return pieces;
}

module.exports = {
    makePath, makeSubpath, lineTo, curveTo, isCurve, rectPath,
    transformPath, segmentsWithStart, pathBounds, flattenPath
};
