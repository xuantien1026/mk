'use strict';
// Tiny fonts built in memory (1000 units per em), so tests need no font files.
const opentype = require('opentype.js');
const { parseFont } = require('../../src/text/font');

function boxPath(left, bottom, right, top) {
    const p = new opentype.Path();
    p.moveTo(left, bottom);
    p.lineTo(right, bottom);
    p.lineTo(right, top);
    p.lineTo(left, top);
    p.close();
    return p;
}

// glyphs: { char: { advance, box: [left, bottom, right, top] | null } }, in font units.
// Returns the parsed font plus the raw bytes.
function makeFont(glyphs) {
    const list = [new opentype.Glyph({ name: '.notdef', advanceWidth: 500, path: new opentype.Path() })];
    for (const [ch, g] of Object.entries(glyphs)) {
        list.push(new opentype.Glyph({
            name: 'g' + ch.charCodeAt(0), unicode: ch.charCodeAt(0), advanceWidth: g.advance,
            path: g.box ? boxPath(...g.box) : new opentype.Path()
        }));
    }
    const font = new opentype.Font({ familyName: 'Test', styleName: 'Regular', unitsPerEm: 1000, ascender: 800, descender: -200, glyphs: list });
    const bytes = Buffer.from(font.toArrayBuffer());
    return { font: parseFont(bytes), bytes };
}

// "S", "M", "L", "X" as boxes 700 units tall sitting on the baseline; "-" is flat.
function blockFont() {
    return makeFont({
        S: { advance: 600, box: [50, 0, 550, 700] },
        M: { advance: 800, box: [50, 0, 750, 700] },
        L: { advance: 500, box: [50, 0, 450, 700] },
        X: { advance: 600, box: [50, -100, 550, 700] },
        '-': { advance: 400, box: [50, 300, 350, 300] },
        ' ': { advance: 300, box: null }
    });
}

module.exports = { makeFont, blockFont };
