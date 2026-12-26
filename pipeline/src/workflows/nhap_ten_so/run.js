// nhap_ten_so with files: reads nhay_size's manifest, rebuilds from the design and rập
// files it names, takes the fields' fonts from the fonts folder, reads the print
// command, writes the sheets' PDF. File access is passed in, so tests can run it in
// memory.
'use strict';

const { PART, SO_VECTOR, FIELD } = require('../../domain/names');
const { loadPdf } = require('../../readers/pdf');
const { stripLayers } = require('../../readers/strip_layers');
const { readDesign } = require('../../readers/design');
const { readNativeText } = require('../../readers/ai_private');
const { readRapShapes } = require('../../readers/rap');
const { readFields } = require('../../fields/read_fields');
const { readDigitSet } = require('../../fields/digit_set');
const { fieldsOfParts } = require('../../fields/overlay');
const { fontDir, fontsIn, requireFont } = require('../../text/font_dir');
const { parseOrders } = require('../../orders/print_command');
const { selectOrders } = require('../../orders/select');
const { writePdf } = require('../../writer/document');
const { FILE_IO, fontPath, readFont } = require('../nhay_size/run');
const { readManifest, designPath, rapPath, outputPath } = require('../xep_don_so_luong/run');
const { nhapTenSo } = require('./nhap_ten_so');

// The design's digit sets: name -> (digit -> element), for those it has.
// Illustrator's data is read only when there is one.
function readDigitSets(doc, design, nativeOf = () => readNativeText(doc)) {
    const names = SO_VECTOR.filter(n => design.has(n));
    if (!names.length) return new Map();
    const native = nativeOf();
    return new Map(names.map(n => [n, readDigitSet(doc, native, n, design.get(n).source.pageIndex)]));
}

// The design's parts, their fields and its digit sets: the TEN and SO layers are read,
// then cut out of the drawing, so only the orders' values print.
async function readNamedDesign(bytes) {
    const doc = await loadPdf(bytes);
    const fieldsByPage = readFields(doc, Object.values(FIELD));
    stripLayers(doc, Object.values(FIELD));
    const design = readDesign(doc, [...Object.values(PART), ...SO_VECTOR]);
    return { design, fields: fieldsOfParts(design, fieldsByPage), digitSets: readDigitSets(doc, design) };
}

// The fields' fonts, by PostScript name, from the fonts folder.
function fontLookup(options, env, io) {
    const dir = fontDir(options, env);
    const fonts = fontsIn(dir, io);
    return name => requireFont(fonts, name, dir);
}

// options: parseArgs's, plus onProgress. nest: the nester, for tests.
async function run(options, io = FILE_IO, env = process.env, nest = undefined) {
    const manifest = readManifest(options.manifest, io.readFile);
    const { design, fields, digitSets } = await readNamedDesign(io.readFile(designPath(options, manifest)));
    const shapes = readRapShapes(readNativeText(await loadPdf(io.readFile(rapPath(options, manifest, env)))));
    const font = readFont(fontPath(options, env), io.readFile);
    const orders = selectOrders(parseOrders(io.readFile(options.orders).toString('utf8')), options);
    const { layout, timeLimit, shirtsFirst, bySize, onProgress, allowMissingSo } = options;
    const result = await nhapTenSo(
        { design, fields, digitSets, fontOf: fontLookup(options, env, io), shapes, font, rapName: manifest.rap, manifest, orders },
        { layout, timeLimit, shirtsFirst, bySize, onProgress, allowMissingSo }, nest);
    const out = outputPath(options);
    io.writeFile(out, await writePdf(result.pages));
    return { out, counts: result.counts, parts: result.parts.length, sheets: result.layout.sheets, skipped: result.skipped, warnings: result.warnings };
}

module.exports = { readDigitSets, readNamedDesign, fontLookup, run };
