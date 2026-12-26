// The real (editable) geometry of a named item: a "%_"-prefixed path, or a
// "%_*u ... %_*U" compound path, ending on the line just before its ArtDictionary.
'use strict';

const { makePath } = require('../geometry/path');
const { paintOp, closesPath } = require('./native_lines');
const { subpathFromLines, subpathStart } = require('./native_path');

// The prefixed subpath whose paint operator is on line k: { subpath, start } or null.
function subpathEndingAt(lines, k) {
    const op = paintOp(lines[k], true);
    const start = op ? subpathStart(lines, k - 1, true) : -1;
    if (start < 0) return null;
    return { subpath: subpathFromLines(lines.slice(start, k), closesPath(op)), start };
}

function simpleGeometry(lines, end) {
    const found = subpathEndingAt(lines, end);
    return found && { path: makePath([found.subpath]), start: found.start };
}

// Subpaths collected backwards from the "%_*U" line on `end` to its "%_*u".
function compoundGeometry(lines, end) {
    const subpaths = [];
    let k = end - 1;
    while (k >= 0 && lines[k] !== '%_*u') {
        const found = subpathEndingAt(lines, k);
        if (found) subpaths.unshift(found.subpath);
        k = found ? found.start - 1 : k - 1;
    }
    return subpaths.length ? { path: makePath(subpaths), start: k } : null;
}

// { path, start } for the item whose ArtDictionary starts on line `dict`, or null
// when no real path ends there (a group, a layer, an appearance copy...).
// `start` is the first line of the geometry.
function realGeometry(lines, dict) {
    const end = dict - 1;
    return lines[end] === '%_*U' ? compoundGeometry(lines, end) : simpleGeometry(lines, end);
}

module.exports = { subpathEndingAt, simpleGeometry, compoundGeometry, realGeometry };
