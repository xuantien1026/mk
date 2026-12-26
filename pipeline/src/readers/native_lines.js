// Single lines of Illustrator's native text.
//
// Lines prefixed "%_" belong to the real, editable art; unprefixed lines are the
// plain PostScript copy kept for old readers (e.g. expanded appearances).
// Item names are stored as XML ids: "%_/XMLUID : (<id>) ; (AI10_ArtUID)", where the id
// is the name with characters escaped as _xHH_ (so "_" is "_x5F_" and a leading digit
// "1" is "_x31_"), plus a "_<20+ digits>_" suffix when the id is not unique.
'use strict';

const PREFIX = '%_';
const UID = /^%_\/XMLUID : \(([^)]*)\) ; \(AI10_ArtUID\)/;
const UID_SUFFIX = /_\d{20,}_?$/;
const ESCAPE = /_x([0-9A-Fa-f]{2,4})_/g;
const NUMBER = /^-?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/;
const COLOR = /^((?:\S+ ){4})([kK])$/;
const WIDTH = /^(\S+) w$/;
const ART_DICTIONARY = '%_/ArtDictionary';
const PAINT_OPS = 'nNfFsSbB';
// Operands per segment operator; v/y are curves with one handle on an anchor.
const SEGMENT_OPERANDS = { m: 2, l: 2, c: 6, v: 4, y: 4 };

function splitLines(text) {
    return text.replace(/\r\n?/g, '\n').split('\n');
}

function isPrefixed(line) {
    return line.startsWith(PREFIX);
}

function unprefixed(line) {
    return isPrefixed(line) ? line.slice(PREFIX.length) : line;
}

function isArtDictionary(line) {
    return line.startsWith(ART_DICTIONARY);
}

// The raw XML id on a XMLUID line, or null.
function uidOf(line) {
    const m = UID.exec(line);
    return m ? m[1] : null;
}

// The item name an XML id stands for.
function decodeUid(uid) {
    return uid.replace(UID_SUFFIX, '').replace(ESCAPE, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function parseNumbers(words) {
    return words.every(w => NUMBER.test(w)) ? words.map(Number) : null;
}

// { op, values } for a path segment line ("x y m", "... C", ...), op in m l c v y; or null.
function parseSegment(line) {
    const words = line.split(' ');
    const op = words.pop().toLowerCase();
    if (!Object.hasOwn(SEGMENT_OPERANDS, op) || words.length !== SEGMENT_OPERANDS[op]) return null;
    const values = parseNumbers(words);
    return values && { op, values };
}

// The paint operator of a line (with or without the "%_" prefix as asked), or null.
function paintOp(line, prefixed) {
    if (isPrefixed(line) !== prefixed) return null;
    const op = unprefixed(line);
    return op.length === 1 && PAINT_OPS.includes(op) ? op : null;
}

// Lower-case paint operators close the path before painting.
function closesPath(op) {
    return op === op.toLowerCase();
}

function fills(op) {
    return 'fFbB'.includes(op);
}

function strokes(op) {
    return 'sSbB'.includes(op);
}

// { target: 'fill' | 'stroke', cmyk } for a "c m y k k" / "c m y k K" line, or null.
function parseColor(line) {
    const m = COLOR.exec(line);
    const cmyk = m && parseNumbers(m[1].trim().split(' '));
    if (!cmyk) return null;
    return { target: m[2] === 'k' ? 'fill' : 'stroke', cmyk };
}

// The stroke width on a "w w" line, or null.
function parseLineWidth(line) {
    const m = WIDTH.exec(line);
    const v = m && parseNumbers([m[1]]);
    return v ? v[0] : null;
}

module.exports = {
    splitLines, isPrefixed, unprefixed, isArtDictionary, uidOf, decodeUid,
    parseSegment, paintOp, closesPath, fills, strokes, parseColor, parseLineWidth
};
