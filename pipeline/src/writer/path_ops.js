// geometry/path -> path construction operators (m, l, c, h).
'use strict';

const { isCurve } = require('../geometry/path');
const { op } = require('./format');

function segmentOp(s) {
    return isCurve(s) ? op([...s.c1, ...s.c2, ...s.to], 'c') : op(s.to, 'l');
}

function subpathOps(sp) {
    return [op(sp.start, 'm'), ...sp.segments.map(segmentOp), ...(sp.closed ? ['h'] : [])];
}

function pathOps(path) {
    return path.subpaths.flatMap(subpathOps);
}

module.exports = { segmentOp, subpathOps, pathOps };
