// The painted paths of a page, with their shapes: what page_drawing tracks (colours,
// line width, layer) plus each path's geometry in page space (the CTM applied as it
// was built, as PDF does). Anything else a layer draws (an image, a shading, a form)
// comes as { kind: <operator> } so a caller can refuse it; a clipping path as
// { kind: 'W' | 'W*', path }.
'use strict';

const { applyToPoint } = require('../geometry/matrix');
const { makePath, makeSubpath, lineTo, curveTo } = require('../geometry/path');
const { initialState, STATE_OPS, PAINT_OPS } = require('./page_drawing');

// What a layer may draw that is not a plain painted path.
const OTHER_OPS = new Set(['Do', 'sh', 'BI']);
const CLIP_OPS = new Set(['W', 'W*']);

const pairs = a => [[a[0], a[1]], [a[2], a[3]], [a[4], a[5]]];

// The path being built: finished subpaths plus the open one.
function emptyPath() {
    return { done: [], start: null, segments: [], current: null };
}

function closeSubpath(p, closed) {
    if (p.start === null) return p;
    return { done: [...p.done, makeSubpath(p.start, p.segments, closed)], start: null, segments: [], current: p.start };
}

function addSegment(p, segment) {
    return { ...p, segments: [...p.segments, segment], current: segment.to };
}

// Path construction operators: (path, args, T) -> path, T mapping user to page space.
const BUILD_OPS = {
    m: (p, [x, y], T) => ({ ...closeSubpath(p, false), start: T([x, y]), segments: [], current: T([x, y]) }),
    l: (p, [x, y], T) => addSegment(p, lineTo(T([x, y]))),
    c: (p, a, T) => addSegment(p, curveTo(...pairs(a).map(T))),
    v: (p, a, T) => addSegment(p, curveTo(p.current, T([a[0], a[1]]), T([a[2], a[3]]))),
    y: (p, a, T) => addSegment(p, curveTo(T([a[0], a[1]]), T([a[2], a[3]]), T([a[2], a[3]]))),
    h: p => closeSubpath(p, true),
    re: (p, [x, y, w, h], T) => {
        const q = closeSubpath(p, false);
        const sp = makeSubpath(T([x, y]), [lineTo(T([x + w, y])), lineTo(T([x + w, y + h])), lineTo(T([x, y + h]))], true);
        return { ...q, done: [...q.done, sp], current: T([x, y]) };
    }
};

// ops: parseOps'. layerNames: layerNamesOfPage's. Returns [{ kind: 'path', op, path,
// ...state, layer } | { kind, layer }], in drawing order; "n" (end the path unpainted)
// gives nothing.
function pagePaths(ops, layerNames = {}) {
    const out = [], stack = [], layers = [];
    let s = initialState(), path = emptyPath();
    const layer = () => layers.find(l => l !== null) ?? null;
    for (const { op, args } of ops) {
        const T = pt => applyToPoint(s.ctm, pt);
        if (op === 'q') stack.push(s);
        else if (op === 'Q') s = stack.pop() ?? s;
        else if (Object.hasOwn(STATE_OPS, op)) s = STATE_OPS[op](s, args);
        else if (op === 'BDC') layers.push(args[0] === '/OC' ? (layerNames[args[1]] ?? args[1]) : null);
        else if (op === 'BMC') layers.push(null);
        else if (op === 'EMC') layers.pop();
        else if (Object.hasOwn(BUILD_OPS, op)) path = BUILD_OPS[op](path, args, T);
        else if (OTHER_OPS.has(op)) out.push({ kind: op, layer: layer() });
        else if (CLIP_OPS.has(op)) out.push({ kind: op, path: makePath(closeSubpath(path, false).done), layer: layer() });
        else if (PAINT_OPS.has(op) || op === 'n') {
            if (op !== 'n') out.push({ kind: 'path', op, path: makePath(closeSubpath(path, false).done), ...s, layer: layer() });
            path = emptyPath();
        }
    }
    return out;
}

module.exports = { OTHER_OPS, CLIP_OPS, emptyPath, closeSubpath, addSegment, BUILD_OPS, pagePaths };
