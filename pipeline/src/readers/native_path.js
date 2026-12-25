// Native segment lines -> geometry/path subpaths.
'use strict';

const { makeSubpath, lineTo, curveTo } = require('../geometry/path');
const { parseSegment, isPrefixed, unprefixed } = require('./native_lines');

const pt = (v, i) => [v[i], v[i + 1]];

// Segment builders; `current` is the point the segment starts from.
const BUILD = {
    l: v => lineTo(pt(v, 0)),
    c: v => curveTo(pt(v, 0), pt(v, 2), pt(v, 4)),
    v: (v, current) => curveTo(current, pt(v, 0), pt(v, 2)),   // first handle on the start
    y: v => curveTo(pt(v, 0), pt(v, 2), pt(v, 2))              // second handle on the end
};

// A subpath from segment lines (prefixed or not) whose first line is the "m".
function subpathFromLines(lines, closed) {
    const [first, ...rest] = lines.map(l => parseSegment(unprefixed(l)));
    let current = first.values;
    const segments = rest.map(s => {
        const seg = BUILD[s.op](s.values, current);
        current = seg.to;
        return seg;
    });
    return makeSubpath(pt(first.values, 0), segments, closed);
}

// Walk back from line i over segment lines with the same prefixing to the "m" line.
// Returns its index, or -1 if the run is broken first.
function subpathStart(lines, i, prefixed) {
    for (let k = i; k >= 0; k--) {
        const seg = isPrefixed(lines[k]) === prefixed && parseSegment(unprefixed(lines[k]));
        if (!seg) return -1;
        if (seg.op === 'm') return k;
    }
    return -1;
}

module.exports = { subpathFromLines, subpathStart };
