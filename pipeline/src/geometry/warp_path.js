// A path bent by a point map (an envelope warp, like Illustrator's Effect > Warp).
//
// A non-affine map does not take control points to control points, so every segment
// (straight ones too: they bend) is cut into pieces no longer than `step` along its
// control polygon, and each piece's control points are mapped. Over a short piece the
// map is nearly affine, so the result follows the exactly-mapped curve closely.
'use strict';

const { makePath, makeSubpath, curveTo, isCurve, segmentsWithStart } = require('./path');
const { bezierPiece } = require('./bezier');
const { chordCount } = require('./trace');

// A segment as cubic control points after `from`: a line's handles sit on it.
function asCubic(from, s) {
    if (isCurve(s)) return s;
    const at = k => [from[0] + k * (s.to[0] - from[0]), from[1] + k * (s.to[1] - from[1])];
    return curveTo(at(1 / 3), at(2 / 3), s.to);
}

// The segment's warped pieces, as curve segments.
function warpSegment(from, s, map, step) {
    const c = asCubic(from, s), n = chordCount(from, c, step), out = [];
    for (let k = 0; k < n; k++) {
        const [, c1, c2, to] = bezierPiece(from, c.c1, c.c2, c.to, k / n, (k + 1) / n);
        out.push(curveTo(map(c1), map(c2), map(to)));
    }
    return out;
}

// A closed subpath's closing line bends too, so it is warped as a segment of its own.
function warpSubpath(sp, map, step) {
    const segments = segmentsWithStart(sp).flatMap(([from, s]) => warpSegment(from, s, map, step));
    return makeSubpath(map(sp.start), segments, sp.closed);
}

function warpPath(path, map, step) {
    return makePath(path.subpaths.map(sp => warpSubpath(sp, map, step)));
}

module.exports = { asCubic, warpSegment, warpSubpath, warpPath };
