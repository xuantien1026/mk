// Reads the named outline shapes (rập) from an outline .ai file's native data.
//
// Measured on file_rap/*.ai (AI 29.3): a named shape with an appearance is written as
//
//   u ... U                      expanded appearance (plain PostScript art, for old
//                                readers): here a white and a rich-black ring
//   %_/ArtDictionary : %_/XMLUID : (<name>_<digits>_) ...   the copy's id
//   %_ ... XW %_76 As ...        attributes
//   %_x y m  %_x y L ... %_n     the real path geometry, every line prefixed "%_"
//   %_/ArtDictionary : %_/XMLUID : (<name>) ...             the real item's id
//
// XMLUID = the item name, XML-escaped (`_` -> `_x5F_`, a leading digit -> `_x31_`),
// plus a `_<20+ digits>_` suffix when the id is not unique. Checked against
// Illustrator's DOM: all 221 names and bounds (within 0.007 pt) of one rập file.
// Coordinates are Illustrator's document coordinates, y up.
'use strict';

const NUM = String.raw`-?\d+(?:\.\d+)?(?:[eE]-?\d+)?`;
const SEG = new RegExp(String.raw`^((?:${NUM} ){2,6})([mlLcCvVyY])$`);
const PAINT = /^[nNfFsSbB]$/;
const UID = /^%_\/XMLUID : \(([^)]*)\) ; \(AI10_ArtUID\)/;
const SUFFIX = /_\d{20,}_?$/;

function decodeUid(uid) {
    return uid.replace(SUFFIX, '').replace(/_x([0-9A-Fa-f]{2,4})_/g, (m, h) => String.fromCharCode(parseInt(h, 16)));
}

function strip(line) { return line.startsWith('%_') ? line.slice(2) : line; }

// Turn one segment line into a path command; `cur` is the current point.
function segment(line, cur) {
    const m = SEG.exec(line);
    if (!m) return null;
    const v = m[1].trim().split(' ').map(Number), op = m[2];
    switch (op) {
        case 'm': return { op: 'M', x: v[0], y: v[1] };
        case 'l': case 'L': return { op: 'L', x: v[0], y: v[1] };
        case 'c': case 'C': return { op: 'C', x1: v[0], y1: v[1], x2: v[2], y2: v[3], x: v[4], y: v[5] };
        case 'v': case 'V': return { op: 'C', x1: cur.x, y1: cur.y, x2: v[0], y2: v[1], x: v[2], y: v[3] };
        case 'y': case 'Y': return { op: 'C', x1: v[0], y1: v[1], x2: v[2], y2: v[3], x: v[2], y: v[3] };
    }
    return null;
}

// Parse the segment lines [from, to) into one subpath.
function parseSubpath(lines, from, to, closed) {
    const cmds = []; let cur = null;
    for (let i = from; i < to; i++) {
        const c = segment(strip(lines[i]), cur);
        if (!c) continue;
        cmds.push(c); cur = { x: c.x, y: c.y };
    }
    return { closed, cmds };
}

// Walk back from the line before a paint operator to the subpath's `m` line.
function subpathStart(lines, i, prefixed) {
    while (i >= 0) {
        const l = lines[i];
        if (prefixed !== l.startsWith('%_')) return -1;
        const m = SEG.exec(strip(l));
        if (!m) return -1;
        if (m[2] === 'm') return i;
        i--;
    }
    return -1;
}

// The real geometry: a %_-prefixed path (or %_*u ... %_*U compound) that ends just
// before the item's ArtDictionary. Returns { subpaths, start } or null.
function realGeometry(lines, dictStart) {
    let k = dictStart - 1;
    const last = lines[k];
    if (last === '%_*U') {                 // compound path: collect subpaths back to %_*u
        const subpaths = []; k--;
        while (k >= 0 && lines[k] !== '%_*u') {
            if (lines[k].startsWith('%_') && PAINT.test(lines[k].slice(2))) {
                const s = subpathStart(lines, k - 1, true);
                if (s < 0) return null;
                subpaths.unshift(parseSubpath(lines, s, k, /[nfsb]/.test(lines[k].slice(2))));
                k = s - 1;
            } else k--;
        }
        return subpaths.length ? { subpaths, start: k } : null;
    }
    if (!last.startsWith('%_') || !PAINT.test(last.slice(2))) return null;
    const s = subpathStart(lines, k - 1, true);
    if (s < 0) return null;
    return { subpaths: [parseSubpath(lines, s, k, /[nfsb]/.test(last.slice(2)))], start: s };
}

// The expanded appearance block (u ... U) that sits before the real path's
// attribute lines, if its id names the same item. Returns paint items:
// [{ fill: [c,m,y,k] | null, stroke: [c,m,y,k] | null, width, evenOdd, subpaths }]
function appearance(lines, start, name) {
    let j = start - 1, guard = 0;
    while (j >= 0 && !lines[j].startsWith('%_/ArtDictionary') && guard++ < 16) j--;
    if (j < 0 || !lines[j].startsWith('%_/ArtDictionary')) return null;
    const uid = UID.exec(lines[j + 1] || '');
    if (!uid || decodeUid(uid[1]) !== name) return null;
    let end = j - 1;
    if (lines[end] !== 'U') return null;
    let depth = 0, i = end;
    for (; i >= 0; i--) {
        if (lines[i] === 'U' || lines[i] === '*U') depth++;
        else if (lines[i] === 'u' || lines[i] === '*u') { if (--depth === 0) break; }
    }
    if (i < 0) return null;

    const items = []; let fill = null, stroke = null, width = 1;
    let compound = null, pathFrom = -1;
    const cmyk = l => l.split(' ').slice(0, 4).map(Number);
    for (let x = i; x <= end; x++) {
        const l = lines[x];
        if (l === '*u') { compound = []; continue; }
        if (l === '*U') {
            if (compound && compound.length) items.push({ fill, stroke, width, evenOdd: true, subpaths: compound, paint: compound.paint });
            compound = null; continue;
        }
        if (/^(-?[\d.]+ ){4}k$/.test(l)) { fill = cmyk(l); continue; }
        if (/^(-?[\d.]+ ){4}K$/.test(l)) { stroke = cmyk(l); continue; }
        if (/^-?[\d.]+ w$/.test(l)) { width = Number(l.split(' ')[0]); continue; }
        if (SEG.test(l)) { if (pathFrom < 0) pathFrom = x; continue; }
        if (PAINT.test(l) && pathFrom >= 0) {
            const sp = parseSubpath(lines, pathFrom, x, /[nfsb]/.test(l));
            pathFrom = -1;
            if (compound) { compound.push(sp); compound.paint = l; }
            else items.push({ fill, stroke, width, evenOdd: false, subpaths: [sp], paint: l });
        }
    }
    // Resolve which paints apply: f/F fill, s/S stroke, b/B both, n/N none.
    return items.map(it => ({
        fill:    /[fFbB]/.test(it.paint) ? it.fill : null,
        stroke:  /[sSbB]/.test(it.paint) ? it.stroke : null,
        width:   it.width, evenOdd: it.evenOdd, subpaths: it.subpaths
    })).filter(it => it.fill || it.stroke);
}

// All named shapes in the outline file: Map name -> { name, subpaths, style }.
function readShapes(nativeText) {
    const lines = nativeText.replace(/\r\n?/g, '\n').split('\n');
    const shapes = new Map();
    for (let i = 0; i < lines.length; i++) {
        const m = UID.exec(lines[i]);
        if (!m || !lines[i - 1] || !lines[i - 1].startsWith('%_/ArtDictionary')) continue;
        const geo = realGeometry(lines, i - 1);
        if (!geo) continue;                       // an appearance copy, a layer, a group...
        const name = decodeUid(m[1]);
        // Duplicates: the file is written bottom-to-top, so the last one is the topmost,
        // which is what Illustrator's getByName is expected to return (not verified).
        shapes.set(name, { name, subpaths: geo.subpaths, style: appearance(lines, geo.start, name) });
    }
    return shapes;
}

module.exports = { readShapes, decodeUid };
