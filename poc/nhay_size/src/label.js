// SIZE label glyphs, replacing Illustrator's createOutline(): the text is turned into
// glyph outlines with opentype.js and measured on its actual ink, as glyphBounds() does.
'use strict';

const fs = require('fs');
const opentype = require('opentype.js');
const { pathBounds, mapPath } = require('./geometry');

function loadFont(file) {
    const buf = fs.readFileSync(file);
    return opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
}

// Outline of `text` at font size 1, y up, origin on the baseline.
function textPath(font, text) {
    const cmds = font.getPath(text, 0, 0, 1).commands;
    const subpaths = []; let sp = null, cur = null;
    for (const c of cmds) {
        if (c.type === 'M') { sp = { closed: false, cmds: [{ op: 'M', x: c.x, y: -c.y }] }; subpaths.push(sp); cur = c; }
        else if (c.type === 'L') { sp.cmds.push({ op: 'L', x: c.x, y: -c.y }); cur = c; }
        else if (c.type === 'C') { sp.cmds.push({ op: 'C', x1: c.x1, y1: -c.y1, x2: c.x2, y2: -c.y2, x: c.x, y: -c.y }); cur = c; }
        else if (c.type === 'Q') {   // quadratic -> cubic
            sp.cmds.push({ op: 'C',
                x1: cur.x + 2 / 3 * (c.x1 - cur.x), y1: -(cur.y + 2 / 3 * (c.y1 - cur.y)),
                x2: c.x + 2 / 3 * (c.x1 - c.x),     y2: -(c.y + 2 / 3 * (c.y1 - c.y)),
                x: c.x, y: -c.y });
            cur = c;
        } else if (c.type === 'Z') sp.closed = true;
    }
    return { subpaths };
}

// The label's glyph outlines, scaled so the ink is exactly `glyphHeight` tall.
// Returns { path, width } with the ink's bottom-left at (0, 0).
function sizeLabel(font, text, glyphHeight) {
    const unit = textPath(font, text);
    const b = pathBounds(unit);
    const s = glyphHeight / (b.top - b.bottom);
    const path = mapPath(unit, s, -b.left * s, s, -b.bottom * s);
    return { path, width: (b.right - b.left) * s };
}

module.exports = { loadFont, sizeLabel };
