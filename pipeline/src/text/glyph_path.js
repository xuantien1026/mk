// opentype.js path commands -> geometry/path.
//
// opentype.js gives y-down (screen) coordinates and may use quadratic curves (TrueType);
// the pipeline is y-up with cubic curves only. A quadratic with control point Q from P0
// to P1 is exactly the cubic with handles P0 + 2/3 (Q - P0) and P1 + 2/3 (Q - P1).
'use strict';

const { makePath, makeSubpath, lineTo, curveTo } = require('../geometry/path');

const flip = (x, y) => [x, -y];

function quadToCubic(from, control, to) {
    const third = (a, b) => [a[0] + 2 / 3 * (b[0] - a[0]), a[1] + 2 / 3 * (b[1] - a[1])];
    return curveTo(third(from, control), third(to, control), to);
}

// One command applied to the subpath being built; `state` holds { subpaths, current }.
const APPLY = {
    M: (state, c) => {
        state.current = flip(c.x, c.y);
        state.subpaths.push(makeSubpath(state.current, [], false));
    },
    L: (state, c) => addSegment(state, lineTo(flip(c.x, c.y))),
    C: (state, c) => addSegment(state, curveTo(flip(c.x1, c.y1), flip(c.x2, c.y2), flip(c.x, c.y))),
    Q: (state, c) => addSegment(state, quadToCubic(state.current, flip(c.x1, c.y1), flip(c.x, c.y))),
    Z: state => { state.subpaths.at(-1).closed = true; }
};

function addSegment(state, segment) {
    state.subpaths.at(-1).segments.push(segment);
    state.current = segment.to;
}

function commandsToPath(commands) {
    const state = { subpaths: [], current: null };
    for (const c of commands) APPLY[c.type](state, c);
    return makePath(state.subpaths);
}

module.exports = { quadToCubic, commandsToPath };
