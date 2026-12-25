// Named outline shapes from an outline (rập) file's native text.
// Checked against Illustrator's DOM on a real rập file: all 221 names, and bounds
// within 0.007 pt (see test/readers/rap-real.test.js).
'use strict';

const { splitLines, uidOf, decodeUid, isArtDictionary } = require('./native_lines');
const { realGeometry } = require('./rap_geometry');
const { findAppearanceBlock, parseAppearance, appearanceShapes } = require('./rap_appearance');
const { pathBounds } = require('../geometry/path');
const { unionBounds, contains } = require('../geometry/bounds');
const { elementBounds } = require('../elements/bounds');

// The outline shapes above the real path, if they enclose it; [] otherwise. An
// outline draws around the cut line, so anything that does not enclose the path is
// some neighbouring art, not this shape's look.
function outlineOf(lines, start, path) {
    const block = findAppearanceBlock(lines, start);
    const shapes = block ? appearanceShapes(parseAppearance(lines, block.from, block.to)) : [];
    const box = unionBounds(shapes.map(s => elementBounds(s)));
    return box && contains(box, pathBounds(path), 0.01) ? shapes : [];
}

// The shape whose XMLUID is on line i: { name, path, outline }, or null.
// `outline` is the shape's look as shape elements ([] when it has none).
function shapeAt(lines, i) {
    const uid = uidOf(lines[i]);
    const geometry = uid !== null && isArtDictionary(lines[i - 1]) && realGeometry(lines, i - 1);
    if (!geometry) return null;
    return { name: decodeUid(uid), path: geometry.path, outline: outlineOf(lines, geometry.start, geometry.path) };
}

// Map name -> shape. The file lists art bottom to top, so with duplicate names the
// topmost wins, which is what Illustrator's getByName is expected to return.
function readRapShapes(nativeText) {
    const lines = splitLines(nativeText);
    const shapes = new Map();
    for (let i = 2; i < lines.length; i++) {
        const shape = shapeAt(lines, i);
        if (shape) shapes.set(shape.name, shape);
    }
    return shapes;
}

module.exports = { outlineOf, shapeAt, readRapShapes };
