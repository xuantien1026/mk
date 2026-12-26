// xep_don_so_luong with files: reads nhay_size's manifest, rebuilds from the design and
// rập files it names, reads the print command, writes the sheets' PDF. File access
// is passed in, so tests can run it in memory.
'use strict';

const path = require('node:path');
const { PART, SO_VECTOR, FIELD } = require('../../domain/names');
const { loadPdf } = require('../../readers/pdf');
const { stripLayers } = require('../../readers/strip_layers');
const { readDesign } = require('../../readers/design');
const { readNativeText } = require('../../readers/ai_private');
const { readRapShapes } = require('../../readers/rap');
const { parseOrders } = require('../../orders/print_command');
const { selectOrders } = require('../../orders/select');
const { writePdf } = require('../../writer/document');
const { writeTiffs } = require('../../tiff/export');
const { DEFAULT_DPI } = require('../../tiff/options');
const { FILE_IO, fontPath, readFont } = require('../nhay_size/run');
const { xepDonSoLuong } = require('./xep_don_so_luong');

// The rập files' folder by convention: MK/file_rap.
const DEFAULT_RAP_DIR = path.join(__dirname, '..', '..', '..', '..', 'file_rap');

function readManifest(file, readFile) {
    try {
        return JSON.parse(readFile(file).toString('utf8'));
    } catch (e) {
        throw new Error(`Không đọc được manifest "${file}" của nhay_size: ${e.message}`);
    }
}

// --design, else the manifest's design next to it (nhay_size writes both there).
function designPath(options, manifest) {
    return options.design ?? path.join(path.dirname(options.manifest), manifest.design);
}

// --rap, else the manifest's rập file in $MK_RAP_DIR, else in MK/file_rap.
function rapPath(options, manifest, env) {
    return options.rap ?? path.join(env.MK_RAP_DIR ?? DEFAULT_RAP_DIR, manifest.rap);
}

// --out, else "<print command> XEP.pdf" next to it.
function outputPath(options) {
    if (options.out) return options.out;
    const { dir, name } = path.parse(options.orders);
    return path.join(dir, `${name} XEP.pdf`);
}

// The design's parts, with the TEN and SO layers cut out: a quantity order prints
// neither.
async function readStep2Design(bytes) {
    const doc = await loadPdf(bytes);
    stripLayers(doc, Object.values(FIELD));
    return readDesign(doc, [...Object.values(PART), ...SO_VECTOR]);
}

// options: parseArgs's, plus onProgress. nest: the nester, for tests.
async function run(options, io = FILE_IO, env = process.env, nest = undefined) {
    const manifest = readManifest(options.manifest, io.readFile);
    const design = await readStep2Design(io.readFile(designPath(options, manifest)));
    const shapes = readRapShapes(readNativeText(await loadPdf(io.readFile(rapPath(options, manifest, env)))));
    const font = readFont(fontPath(options, env), io.readFile);
    const orders = selectOrders(parseOrders(io.readFile(options.orders).toString('utf8')), options);
    const { timeLimit, shirtsFirst, bySize, onProgress } = options;
    const result = await xepDonSoLuong({ design, shapes, font, rapName: manifest.rap, manifest, orders },
        { timeLimit, shirtsFirst, bySize, onProgress }, nest);
    const { out, tiffs } = await writeSheets(result.pages, options, io);
    return { out, tiffs, counts: result.counts, parts: result.parts.length, sheets: result.layout.sheets, skipped: result.skipped };
}

// The sheets written as a PDF at outputPath, and with --tiff as one TIFF per sheet
// next to it (options.onTiff(n, count) before each). Returns { out, tiffs }.
async function writeSheets(pages, options, io) {
    const out = outputPath(options), pdf = await writePdf(pages);
    io.writeFile(out, pdf);
    const tiffs = options.tiff ? await writeTiffs(pdf, out, options.dpi ?? DEFAULT_DPI, io.openSink, options.onTiff) : [];
    return { out, tiffs };
}

module.exports = { DEFAULT_RAP_DIR, readManifest, designPath, rapPath, outputPath, readStep2Design, writeSheets, run };
