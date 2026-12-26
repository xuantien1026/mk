// The fonts folder (decision 3): every font a design's fields use must be a file
// there, found by its PostScript name. Names are compared without spaces, hyphens or
// case: Illustrator writes "UTM-HelvetIns" for a file whose name says "UTM HelvetIns".
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { parseFont } = require('./font');

const FONT_FILE = /\.(otf|ttf)$/i;
// MK/fonts by convention.
const DEFAULT_FONT_DIR = path.join(__dirname, '..', '..', '..', 'fonts');
const DIR_IO = Object.freeze({ readdir: d => fs.readdirSync(d), readFile: f => fs.readFileSync(f) });

// A PostScript name as fonts are matched by.
function fontKey(name) {
    return name.replace(/[\s-]/g, '').toLowerCase();
}

// --fonts, else $MK_FONTS, else MK/fonts.
function fontDir(options, env) {
    return options.fonts ?? env.MK_FONTS ?? DEFAULT_FONT_DIR;
}

// Map fontKey(PostScript name) -> font, for every font file in dir. A file that does not
// parse, or has no PostScript name, is skipped. A missing folder gives an empty map (a design without fields
// needs no fonts).
function fontsIn(dir, io = DIR_IO) {
    let files;
    try {
        files = io.readdir(dir).filter(f => FONT_FILE.test(f));
    } catch {
        return new Map();
    }
    const fonts = new Map();
    for (const file of files) {
        let font, name;
        try {
            font = parseFont(io.readFile(path.join(dir, file)));
            name = font.names.postScriptName.en;
        } catch {
            continue;
        }
        if (!fonts.has(fontKey(name))) fonts.set(fontKey(name), font);
    }
    return fonts;
}

function requireFont(fonts, name, dir) {
    const font = fonts.get(fontKey(name));
    if (!font) throw new Error(`Không tìm thấy font "${name}" trong thư mục font ${dir} (dùng --fonts hoặc MK_FONTS).`);
    return font;
}

module.exports = { FONT_FILE, DEFAULT_FONT_DIR, DIR_IO, fontKey, fontDir, fontsIn, requireFont };
