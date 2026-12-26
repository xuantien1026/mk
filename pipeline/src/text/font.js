// Fonts, through opentype.js (OpenType/TrueType/CFF).
'use strict';

const fs = require('node:fs');
const opentype = require('opentype.js');

// A font from the bytes of a font file.
function parseFont(bytes) {
    const buf = Buffer.from(bytes);
    return opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
}

function loadFont(file) {
    return parseFont(fs.readFileSync(file));
}

module.exports = { parseFont, loadFont };
