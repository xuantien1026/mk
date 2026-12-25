// The outline's look (e.g. a white and a black band around the cut line), from the
// expanded copy of its appearance that Illustrator writes just before the real path:
//
//   u ... U                       plain PostScript art: colours, widths, paths, *u..*U
//   [%_/ArtDictionary ...]        the copy's dictionary, if any: with an id, the
//                                 suffixed (and possibly outdated) name; or none
//   ... a few attribute lines (Xd, XW, As, D) ...
//   <real geometry start>
//
// Found by layout: the closing "U" is the first line above the real path, within a few
// lines, with no other art (a segment or paint operator) in between. Names are not
// compared: renaming a shape leaves the copy's old id behind ("1_QUAN_..." above
// "1_KID_QUAN"), and copies made before naming have none.
'use strict';

const { makePath } = require('../geometry/path');
const { makePaint, makeShape } = require('../elements/element');
const {
    unprefixed, parseSegment, paintOp, closesPath, fills, strokes, parseColor, parseLineWidth
} = require('./native_lines');
const { subpathFromLines } = require('./native_path');

const MAX_ATTRIBUTE_LINES = 16;

// A line that belongs to some art: a path segment or a paint operator.
function isArtLine(line) {
    return parseSegment(unprefixed(line)) !== null || paintOp(line, true) !== null || paintOp(line, false) !== null;
}

// The "U" closing the appearance copy above `start`, or -1.
function appearanceEnd(lines, start) {
    const stop = Math.max(0, start - MAX_ATTRIBUTE_LINES);
    for (let j = start - 1; j >= stop; j--) {
        if (lines[j] === 'U') return j;
        if (isArtLine(lines[j])) return -1;
    }
    return -1;
}

// The "u" / "*u" line that opens the group closed on line `close`, or -1.
function matchingOpen(lines, close) {
    let depth = 0;
    for (let i = close; i >= 0; i--) {
        if (lines[i] === 'U' || lines[i] === '*U') depth++;
        if ((lines[i] === 'u' || lines[i] === '*u') && --depth === 0) return i;
    }
    return -1;
}

// { from, to } of the appearance group of the shape whose real geometry starts on
// line `start`; or null if there is none.
function findAppearanceBlock(lines, start) {
    const to = appearanceEnd(lines, start);
    const from = to < 0 ? -1 : matchingOpen(lines, to);
    return from < 0 ? null : { from, to };
}

function paintedItem(state, subpaths, op, evenOdd) {
    return {
        fill: fills(op) ? state.fill : null,
        stroke: strokes(op) ? state.stroke : null,
        width: state.width,
        evenOdd,
        subpaths
    };
}

function addSubpath(state, lines, i, op) {
    const subpath = subpathFromLines(lines.slice(state.pathFrom, i), closesPath(op));
    state.pathFrom = -1;
    if (state.compound) {
        state.compound.subpaths.push(subpath);
        state.compound.op = op;
    } else {
        state.items.push(paintedItem(state, [subpath], op, false));
    }
}

// Compound paths (*u ... *U) are painted even-odd, so their holes stay open.
function closeCompound(state) {
    const c = state.compound;
    if (c && c.subpaths.length) state.items.push(paintedItem(state, c.subpaths, c.op, true));
    state.compound = null;
}

function readLine(state, lines, i) {
    const line = lines[i];
    if (line === '*u') { state.compound = { subpaths: [], op: null }; return; }
    if (line === '*U') { closeCompound(state); return; }
    const color = parseColor(line);
    if (color) { state[color.target] = color.cmyk; return; }
    const width = parseLineWidth(line);
    if (width !== null) { state.width = width; return; }
    const seg = parseSegment(line);
    if (seg) { if (seg.op === 'm') state.pathFrom = i; return; }
    const op = paintOp(line, false);
    if (op && state.pathFrom >= 0) addSubpath(state, lines, i, op);
}

// The painted items in lines from..to: [{ fill, stroke, width, evenOdd, subpaths }].
function parseAppearance(lines, from, to) {
    const state = { fill: null, stroke: null, width: 1, compound: null, pathFrom: -1, items: [] };
    for (let i = from; i <= to; i++) readLine(state, lines, i);
    return state.items;
}

// The visible items as shape elements (unpainted ones, op "n", are dropped).
function appearanceShapes(items) {
    return items.filter(it => it.fill || it.stroke).map(it => makeShape(makePath(it.subpaths), makePaint({
        fill: it.fill,
        stroke: it.stroke,
        strokeWidth: it.stroke ? it.width : 0,
        evenOdd: it.evenOdd
    })));
}

module.exports = { isArtLine, appearanceEnd, matchingOpen, findAppearanceBlock, parseAppearance, appearanceShapes };
