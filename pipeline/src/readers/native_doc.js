// Pieces of Illustrator's native text (readNativeText) that live text and digit sets
// need: the text document, the top-level layers, the texts and the named items in
// them, each text's art style's warp, and the artboards. Illustrator does not document this format, so every reader here
// fails with a message rather than guessing.
'use strict';

const { splitLines, unprefixed, uidOf, decodeUid, isArtDictionary, parseSegment, paintOp } = require('./native_lines');
const { boundsOfPoints } = require('../geometry/bounds');
const { ascii85Decode } = require('./ascii85');
const { parseTextDocument } = require('./text_document');

const BEGIN_DOCUMENT = '%AI11_BeginTextDocument';
const DOCUMENT_KEY = '/AI11TextDocument : /ASCII85Decode ,';

function fail(what) {
    throw new Error(`Dữ liệu Illustrator: ${what} (file lưu bằng phiên bản Illustrator khác?)`);
}

// The text document's tree: the ASCII85 lines after its key, each with its leading
// "%" dropped, up to "~>".
function textDocument(native) {
    const lines = splitLines(native);
    const begin = lines.indexOf(BEGIN_DOCUMENT);
    const key = begin < 0 ? -1 : lines.indexOf(DOCUMENT_KEY, begin);
    if (key < 0) fail('không có dữ liệu chữ (AI11TextDocument)');
    const data = [];
    for (let i = key + 1; i < lines.length; i++) {
        data.push(lines[i].replace(/^%_?/, ''));
        if (lines[i].includes('~>')) return parseTextDocument(ascii85Decode(data.join('')));
    }
    return fail('dữ liệu chữ không có điểm kết thúc "~>"');
}

const LAYER_NAME = /^\((.*)\) Ln$/;

// The top-level layers: [{ name, lines }], lines being everything inside the layer
// (its sublayers too).
function topLevelLayers(native) {
    const layers = [];
    let depth = 0, current = null;
    for (const line of splitLines(native)) {
        if (line === '%AI5_BeginLayer') {
            if (depth++ === 0) { current = { name: null, lines: [] }; layers.push(current); continue; }
        } else if (line === '%AI5_EndLayer--') {
            if (--depth === 0) { current = null; continue; }
        }
        if (!current) continue;
        const name = current.name === null && depth === 1 && LAYER_NAME.exec(line);
        if (name) current.name = name[1];
        else current.lines.push(line);
    }
    return layers;
}

const TEXT_START = '%_/AI11Text :';
const STYLE = /^1 \((.*)\) XW$/;

// The texts in a layer's lines: [{ story, frame, style }]: the text document's story
// and frame indexes, and the name of the art style set after the text (or null).
function layerTexts(lines) {
    const texts = [];
    lines.forEach((line, i) => {
        if (line !== TEXT_START) return;
        const text = { story: null, frame: null, style: null };
        let k = i + 1;
        for (; k < lines.length && lines[k] !== '%_;'; k++) {
            const m = /^%_(-?\d+) \/(StoryIndex|FrameIndex) ,$/.exec(lines[k]);
            if (m) text[m[2] === 'StoryIndex' ? 'story' : 'frame'] = Number(m[1]);
        }
        if (text.story === null) fail('chữ không có StoryIndex');
        for (; k < lines.length && lines[k] !== TEXT_START; k++) {
            const m = STYLE.exec(lines[k]);
            if (m) { text.style = m[1]; break; }
        }
        texts.push(text);
    });
    return texts;
}

// The lines of the art style named `name`: from its "(name) /Name ," to the next
// style (unprefixed).
function styleLines(native, name) {
    const lines = splitLines(native).map(unprefixed);
    const start = lines.indexOf(`(${name}) /Name ,`);
    if (start < 0) fail(`không tìm thấy kiểu (art style) "${name}"`);
    const end = lines.indexOf('/KnownStyle :', start);
    return lines.slice(start, end < 0 ? lines.length : end);
}

const DEFORM_KEYS = { DeformValue: 'bend', DeformHoriz: 'horizontal', DeformVert: 'vertical', DeformStyle: 'style', Rotate: 'rotate' };

// The Warp effect (Adobe Deform) in the art style `name`: { visible, bend, horizontal,
// vertical, style, rotate } (numbers as written), or null when it has none.
function styleWarp(native, name) {
    const lines = styleLines(native, name);
    const at = lines.findIndex(l => l.startsWith('(Adobe Deform) '));
    if (at < 0) return null;
    const warp = { visible: lines[at + 1] === '1 /Visible ,' };
    for (let i = at + 2; i < lines.length && lines[i] !== '/Part ,' && !lines[i].startsWith('/BasicFilter'); i++) {
        const m = /^(-?[\d.]+) \/(?:Real|Int|Bool) \((\w+)\) ,$/.exec(lines[i]);
        if (m && Object.hasOwn(DEFORM_KEYS, m[2])) warp[DEFORM_KEYS[m[2]]] = Number(m[1]);
    }
    for (const key of Object.values(DEFORM_KEYS)) if (!(key in warp)) fail(`hiệu ứng Warp của kiểu "${name}" thiếu ${key}`);
    return warp;
}

const POINT = /^%_(-?[\d.]+) (-?[\d.]+) \/RealPoint(?:RelToROrigin)?$/;

// The artboards, in order (page order): [{ origin, width, height, art }], origin being
// the artboard's top-left corner in the text document's coordinates (its RulerOrigin),
// art its box in the art's coordinates (y up, as paths are written).
function artboards(native) {
    const lines = splitLines(native);
    const end = lines.indexOf('%_; (ArtboardArray) ,');
    if (end < 0) fail('không tìm thấy danh sách artboard');
    const out = [];
    let current = {};
    const point = i => { const m = POINT.exec(lines[i - 1]); if (!m) fail('điểm artboard không đọc được'); return [Number(m[1]), Number(m[2])]; };
    for (let i = 0; i < end; i++) {
        const key = /^%_ \((PositionPoint1|RulerOrigin|PositionPoint2)\) ,$/.exec(lines[i]);
        if (!key) continue;
        current[key[1]] = point(i);
        if (key[1] === 'PositionPoint2') {
            const { PositionPoint1: p1, RulerOrigin: origin, PositionPoint2: p2 } = current;
            if (!p1 || !origin) fail('artboard thiếu toạ độ');
            out.push({ origin, width: p2[0] - p1[0], height: p1[1] - p2[1], art: { left: p1[0], top: p1[1], right: p2[0], bottom: p2[1] } });
            current = {};
        }
    }
    return out;
}

const OPENS = new Set(['u', '*u']), CLOSES = new Set(['U', '*U']);

// The points of a segment line (its anchors and handles), or [].
function segmentPoints(line) {
    const seg = parseSegment(unprefixed(line));
    if (!seg) return [];
    const pts = [];
    for (let i = 0; i < seg.values.length; i += 2) pts.push([seg.values[i], seg.values[i + 1]]);
    return pts;
}

// The named items directly in a layer (a group, a compound path or a path, each named
// by the XMLUID written right after it): [{ name, bounds }] in the art's coordinates,
// bounds covering the item's anchors and handles. Unnamed items are left out.
function layerItems(lines) {
    const items = [];
    let depth = 0, points = [], ended = null;
    lines.forEach((line, i) => {
        const op = unprefixed(line);
        if (OPENS.has(op)) {
            if (depth++ === 0 && ended) points = [];   // the item before it had no name
            ended = null;
            return;
        }
        if (CLOSES.has(op)) { if (--depth === 0) ended = points; return; }
        const uid = depth === 0 && ended && isArtDictionary(lines[i - 1]) ? uidOf(line) : null;
        if (uid !== null) { if (ended.length) items.push({ name: decodeUid(uid), bounds: boundsOfPoints(ended) }); ended = null; points = []; return; }
        if (isArtDictionary(line)) return;
        if (ended) { ended = null; points = []; }
        points.push(...segmentPoints(line));
        if (depth === 0 && (paintOp(line, false) || paintOp(line, true))) ended = points;
    });
    return items;
}

module.exports = { textDocument, topLevelLayers, layerTexts, styleLines, styleWarp, artboards, segmentPoints, layerItems };
