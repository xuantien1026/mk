// nhay_size with files: reads the design, the rập file and the font, writes the PDF
// and its JSON manifest. File access is passed in, so tests can run it in memory.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { PART, SO_VECTOR } = require('../../domain/names');
const { loadPdf } = require('../../readers/pdf');
const { readDesign } = require('../../readers/design');
const { readNativeText } = require('../../readers/ai_private');
const { readRapShapes } = require('../../readers/rap');
const { parseFont } = require('../../text/font');
const { writePdf } = require('../../writer/document');
const { nhaySize } = require('./nhay_size');
const { manifestOf } = require('./manifest');
const { fileSink } = require('../../tiff/file_sink');

// Myriad Pro, as nhay_size.jsx uses; it ships with Illustrator, not with this code.
const DEFAULT_FONT = 'C:/Program Files/AI/Adobe Illustrator 2023/Support Files/Required/Fonts/MyriadPro-Regular.otf';
const FILE_IO = Object.freeze({
    readFile: f => fs.readFileSync(f),
    writeFile: (f, data) => fs.writeFileSync(f, data),
    readdir: d => fs.readdirSync(d),
    openSink: f => fileSink(f)
});

// --font, else $MK_SIZE_FONT, else Illustrator's Myriad Pro.
function fontPath(options, env) {
    return options.font ?? env.MK_SIZE_FONT ?? DEFAULT_FONT;
}

// --out, else "<design name> SIZE.pdf" next to the design.
function outputPath(options) {
    if (options.out) return options.out;
    const { dir, name } = path.parse(options.design);
    return path.join(dir, `${name} SIZE.pdf`);
}

function manifestPath(out) {
    return out.replace(/\.pdf$/i, '') + '.json';
}

function readFont(file, readFile) {
    let bytes;
    try {
        bytes = readFile(file);
    } catch (e) {
        throw new Error(`Không đọc được font "${file}" (dùng --font hoặc MK_SIZE_FONT): ${e.message}`);
    }
    return parseFont(bytes);
}

async function run(options, io = FILE_IO, env = process.env) {
    const design = readDesign(await loadPdf(io.readFile(options.design)), [...Object.values(PART), ...SO_VECTOR]);
    const shapes = readRapShapes(readNativeText(await loadPdf(io.readFile(options.rap))));
    const font = readFont(fontPath(options, env), io.readFile);
    const rapName = path.basename(options.rap);
    const orderCode = options.orderCode ?? '';
    const { tree, box, userUnit, variants } = nhaySize({ design, shapes, sizes: options.sizes, requested: options.variants, font, rapName, orderCode });
    const manifest = manifestOf({ design: path.basename(options.design), rap: rapName, sizes: options.sizes, variants, orderCode, tree, box, userUnit });
    const out = outputPath(options);
    io.writeFile(out, await writePdf([{ element: tree, box, userUnit }]));
    io.writeFile(manifestPath(out), JSON.stringify(manifest, null, 2));
    return { out, manifestFile: manifestPath(out), manifest };
}

module.exports = { DEFAULT_FONT, FILE_IO, fontPath, outputPath, manifestPath, readFont, run };
