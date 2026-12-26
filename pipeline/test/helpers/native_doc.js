'use strict';
// Hand-made Illustrator native text for live text: a text document, layers with texts,
// art styles with a Warp effect, and artboards, laid out as Illustrator writes them.

// ASCII85 of a Buffer ("z" for four zero bytes; a last group of n bytes as n + 1 chars).
function ascii85Encode(buf) {
    let out = '';
    for (let i = 0; i < buf.length; i += 4) {
        const group = [...buf.subarray(i, i + 4)];
        const n = group.length;
        while (group.length < 4) group.push(0);
        let v = ((group[0] << 24) | (group[1] << 16) | (group[2] << 8) | group[3]) >>> 0;
        if (v === 0 && n === 4) { out += 'z'; continue; }
        const chars = [];
        for (let k = 0; k < 5; k++) { chars.unshift(String.fromCharCode(33 + (v % 85))); v = Math.floor(v / 85); }
        out += chars.slice(0, n + 1).join('');
    }
    return out;
}

// A JS value in the text document's syntax: strings starting with "/" are names, other
// strings are written as UTF-16 when they are not Latin-1.
function serialize(v) {
    if (Array.isArray(v)) return `[ ${v.map(serialize).join(' ')} ]`;
    if (v !== null && typeof v === 'object') return `<< ${Object.entries(v).map(([k, x]) => `/${k} ${serialize(x)}`).join(' ')} >>`;
    if (typeof v === 'string' && v.startsWith('/')) return v;
    if (typeof v === 'string') {
        const latin = /^[\x00-\xff]*$/.test(v);
        const bytes = latin ? v : '\xfe\xff' + [...v].map(c => String.fromCharCode(c.charCodeAt(0) >> 8, c.charCodeAt(0) & 255)).join('');
        return `(${bytes.replace(/[\\()]/g, m => '\\' + m)})`;
    }
    return String(v);
}

// The text document lines for a tree (its top-level pairs), ASCII85 in "%" lines.
function textDocumentLines(tree) {
    const body = Object.entries(tree).map(([k, v]) => `/${k} ${serialize(v)}`).join(' ');
    const data = ascii85Encode(Buffer.from(body, 'latin1')) + '~>';
    const lines = [];
    for (let i = 0; i < data.length; i += 60) lines.push('%' + data.slice(i, i + 60));
    return ['%AI11_BeginTextDocument', '/AI11TextDocument : /ASCII85Decode ,', ...lines, '%AI11_EndTextDocument'];
}

// One story: its text (a "\r" is added, as Illustrator ends paragraphs) and first run's
// style. `style` overrides the run's style keys; `frame` is the frame's index.
function story({ text, font = 0, size = 10, justification = 2, frame = 0, style = {} }) {
    const run = { 0: font, 1: size, ...style };
    return {
        0: { 0: text + '\r', 5: { 0: [{ 0: { 0: { 0: '', 5: { 0: justification } } }, 1: text.length + 1 }] }, 6: { 0: [{ 0: { 0: { 0: '', 6: run } }, 1: text.length + 1 }] } },
        1: { 0: [{ 0: frame }] }
    };
}

// A text document tree: font names, stories, frames [{ point, matrix }].
function documentTree({ fonts, stories, frames }) {
    return {
        0: { 1: { 0: fonts.map(name => ({ 0: { 0: { 0: name, 2: 1 } } })) }, 8: { 0: frames.map(f => ({ 0: { 0: f.point, 2: { 2: f.matrix } } })) } },
        1: { 1: stories }
    };
}

// A top-level layer named `name` around `body` lines.
function layerLines(name, body) {
    return ['%AI5_BeginLayer', '1 1 1 1 0 0 1 7 128 128 128 0 50 0 Lb', `(${name}) Ln`, ...body, 'LB', '%AI5_EndLayer--'];
}

// A text item for story index `storyIndex`, with art style `style` (or none).
function textLines(storyIndex, style = null) {
    return ['u', '0 0 m', 'f', 'U', '%_/AI11Text :', '%_0 /FreeUndo ,', '%_0 /FrameIndex ,', `%_${storyIndex} /StoryIndex ,`, '%_2 /TextAntialiasing ,', '%_;', '%_',
        '%_/ArtDictionary :', '%_;', '%_', ...(style ? [`1 (${style}) XW`] : [])];
}

// An art style named `name`, with a Warp effect when `warp` is given ({ bend, ... }).
function styleLines(name, warp = null) {
    const deform = warp ? ['/BasicFilter :', '(Adobe Deform) 1 0 /Filter ,', `${warp.visible === false ? 0 : 1} /Visible ,`, '(Deform.aip) /PluginFileName ,',
        '(Warp) /Title ,', '/Dictionary : /NotRecorded ,', '(Warp: Arc) /UnicodeString (DisplayString) ,', `${warp.bend} /Real (DeformValue) ,`,
        `${warp.vertical ?? 0} /Real (DeformVert) ,`, `${warp.horizontal ?? 0} /Real (DeformHoriz) ,`, `${warp.style ?? 1} /Int (DeformStyle) ,`,
        `${warp.rotate ?? 0} /Bool (Rotate) ,`, '; /Dict ;', ' /Part ,'] : [];
    return ['/KnownStyle :', `(${name}) /Name ,`, '/ActiveStyle :', '/CompoundFilter :', ...deform, '/BasicFilter :', '(Fill Style Filter) 0 0 /Filter ,'];
}

// Artboards [{ left, top, width, height }] in the text document's coordinates (y down):
// written with PositionPoints relative to the ruler origin (here [100, 50] off) and the
// RulerOrigin at the top-left corner.
function artboardLines(boards) {
    const lines = ['%_/Array :'];
    for (const { left, top, width, height } of boards) {
        lines.push('%_/Dictionary :', '%_(Artboard) /UnicodeString (Name) ,',
            `%_${left - 100} ${50 - top} /RealPointRelToROrigin`, '%_ (PositionPoint1) ,',
            `%_${left} ${top} /RealPoint`, '%_ (RulerOrigin) ,',
            `%_${left - 100 + width} ${50 - top - height} /RealPointRelToROrigin`, '%_ (PositionPoint2) ,', '%_; ,');
    }
    return [...lines, '%_; (ArtboardArray) ,'];
}

// An item name as Illustrator writes it in an XMLUID: "_" and a leading digit escaped.
function xmlId(name) {
    return name.replace(/_/g, '_x5F_').replace(/^(\d)/, d => `_x${d.charCodeAt(0).toString(16).toUpperCase()}_`);
}

// The art dictionary naming the item just before it.
function nameLines(name) {
    return ['%_/ArtDictionary :', `%_/XMLUID : (${xmlId(name)}) ; (AI10_ArtUID) ,`, '%_;', '%_'];
}

// A filled rectangle as native path lines (y up).
function rectLines({ left, bottom, right, top }) {
    return [`${left} ${bottom} m`, `${right} ${bottom} L`, `${right} ${top} L`, `${left} ${top} L`, 'f'];
}

// A group named `name` holding `body`.
function groupLines(name, body) {
    return ['u', ...body, 'U', ...nameLines(name)];
}

// Native text from groups of lines, joined as Illustrator does (CR LF).
function nativeText(...groups) {
    return ['%!PS-Adobe-3.0', ...groups.flat(Infinity)].join('\r\n');
}

module.exports = { ascii85Encode, serialize, textDocumentLines, story, documentTree, layerLines, textLines, styleLines, artboardLines, xmlId, nameLines, rectLines, groupLines, nativeText };
