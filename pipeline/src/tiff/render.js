// A PDF page rendered by MuPDF into a CMYK TIFF, band by band: the page is recorded
// once (a display list), then each band of rows is drawn into its own pixmap and
// handed to the TIFF writer, so a sheet is never held whole in memory.
'use strict';

const { SAMPLES, STRIP_BYTES, stripRows, tiffWriter } = require('./tiff');

const BAND_BYTES = 64 << 20;   // about 64 MB of raw pixels drawn at a time

let loaded = null;

// MuPDF (an ES module, compiled to WebAssembly), loaded once.
function loadMupdf() {
    loaded ??= import('mupdf');
    return loaded;
}

// The page's size in pixels at dpi (whole pixels, never cutting the art) and the
// page -> pixel matrix. bounds: MuPDF's [x0, y0, x1, y1] (points, y down).
function pixelSize(bounds, dpi) {
    const scale = dpi / 72;
    const [x0, y0, x1, y1] = bounds;
    return { width: Math.ceil((x1 - x0) * scale), height: Math.ceil((y1 - y0) * scale), matrix: [scale, 0, 0, scale, (0 - x0) * scale, (0 - y0) * scale] };
}

// Rows drawn at a time: whole strips, about `budget` bytes, at least one strip.
function bandRows(rowBytes, rowsPerStrip, budget = BAND_BYTES) {
    return rowsPerStrip * Math.max(1, Math.floor(budget / (rowBytes * rowsPerStrip)));
}

// Rows y0 to y1 of the page drawn into CMYK bytes, on white (no ink: 0, 0, 0, 0;
// MuPDF's clear value is a grey level, so white is 255).
function drawBand(mupdf, list, size, y0, y1) {
    const pix = new mupdf.Pixmap(mupdf.ColorSpace.DeviceCMYK, [0, y0, size.width, y1], false);
    try {
        pix.clear(255);
        const device = new mupdf.DrawDevice(size.matrix, pix);
        list.run(device, mupdf.Matrix.identity);
        device.close();
        device.destroy();
        const px = pix.getPixels();
        return Buffer.from(px.buffer, px.byteOffset, px.length);
    } finally {
        pix.destroy();
    }
}

// Page `page` (a MuPDF page) written to sink as a TIFF at dpi. onBand(rowsDone,
// rows) after each band; budget and stripBytes: the band's and the strip's raw size.
// Returns the file's size.
function renderTiff(mupdf, page, dpi, sink, { onBand = () => {}, budget = BAND_BYTES, stripBytes = STRIP_BYTES } = {}) {
    const size = pixelSize(page.getBounds(), dpi);
    const rowsPerStrip = stripRows(size.width * SAMPLES, stripBytes);
    const writer = tiffWriter(sink, { width: size.width, height: size.height, dpi, rowsPerStrip });
    const band = bandRows(size.width * SAMPLES, rowsPerStrip, budget);
    const list = page.toDisplayList(false);
    try {
        for (let y = 0; y < size.height; y += band) {
            const y1 = Math.min(size.height, y + band);
            writer.addRows(drawBand(mupdf, list, size, y, y1));
            onBand(y1, size.height);
        }
    } finally {
        list.destroy();
    }
    return writer.finish();
}

module.exports = { BAND_BYTES, loadMupdf, pixelSize, bandRows, drawBand, renderTiff };
