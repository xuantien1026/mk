// A CMYK TIFF (baseline TIFF 6.0, little-endian, 8 bits per ink, LZW strips),
// written as its rows arrive so a sheet is never held whole: the header first, then
// each strip compressed, then the tag directory, whose place is patched into the
// header last. A file must stay under 4 GB (classic TIFF's offsets are 32-bit).
'use strict';

const { lzwEncode } = require('./lzw');

const TYPE = Object.freeze({ SHORT: 3, LONG: 4, RATIONAL: 5 });
const MAX_OFFSET = 0xffffffff;
const SAMPLES = 4;   // C, M, Y, K
const STRIP_BYTES = 1 << 20;   // about 1 MB of raw rows per strip

// "II", 42, then the tag directory's offset.
function header(ifdOffset) {
    const b = Buffer.alloc(8);
    b.write('II', 0, 'latin1');
    b.writeUInt16LE(42, 2);
    b.writeUInt32LE(ifdOffset, 4);
    return b;
}

// A value's bytes: SHORTs, LONGs, or RATIONALs given as [numerator, denominator] pairs.
function valueBytes(type, values) {
    const flat = type === TYPE.RATIONAL ? values.flat() : values;
    const size = type === TYPE.SHORT ? 2 : 4;
    const b = Buffer.alloc(flat.length * size);
    flat.forEach((v, i) => (size === 2 ? b.writeUInt16LE(v, i * 2) : b.writeUInt32LE(v, i * 4)));
    return b;
}

// The tag directory at file offset `at`: entries ([{ tag, type, values }], sorted by
// tag here) then the values too long to sit in their entry (over 4 bytes). Every
// type here is 2, 4 or 8 bytes, so each value starts at an even offset when `at` is
// even, as TIFF asks.
function encodeIfd(entries, at) {
    const sorted = [...entries].sort((a, b) => a.tag - b.tag);
    const dirSize = 2 + sorted.length * 12 + 4;
    const dir = Buffer.alloc(dirSize), extra = [];
    let extraAt = at + dirSize;
    dir.writeUInt16LE(sorted.length, 0);
    sorted.forEach(({ tag, type, values }, i) => {
        const e = 2 + i * 12, bytes = valueBytes(type, values);
        dir.writeUInt16LE(tag, e);
        dir.writeUInt16LE(type, e + 2);
        dir.writeUInt32LE(values.length, e + 4);
        if (bytes.length <= 4) { bytes.copy(dir, e + 8); return; }
        dir.writeUInt32LE(extraAt, e + 8);
        extra.push(bytes);
        extraAt += bytes.length;
    });
    // the next directory's offset (none) stays 0
    return Buffer.concat([dir, ...extra]);
}

// The tags of a CMYK LZW image. dpi: pixels per inch, both ways.
function cmykTags({ width, height, dpi, rowsPerStrip, offsets, counts }) {
    const S = TYPE.SHORT, L = TYPE.LONG;
    return [
        { tag: 256, type: L, values: [width] },                  // ImageWidth
        { tag: 257, type: L, values: [height] },                 // ImageLength
        { tag: 258, type: S, values: [8, 8, 8, 8] },             // BitsPerSample
        { tag: 259, type: S, values: [5] },                      // Compression: LZW
        { tag: 262, type: S, values: [5] },                      // PhotometricInterpretation: separated
        { tag: 273, type: L, values: offsets },                  // StripOffsets
        { tag: 277, type: S, values: [SAMPLES] },                // SamplesPerPixel
        { tag: 278, type: L, values: [rowsPerStrip] },           // RowsPerStrip
        { tag: 279, type: L, values: counts },                   // StripByteCounts
        { tag: 282, type: TYPE.RATIONAL, values: [[dpi, 1]] },   // XResolution
        { tag: 283, type: TYPE.RATIONAL, values: [[dpi, 1]] },   // YResolution
        { tag: 284, type: S, values: [1] },                      // PlanarConfiguration: chunky
        { tag: 296, type: S, values: [2] },                      // ResolutionUnit: inch
        { tag: 332, type: S, values: [1] }                       // InkSet: CMYK
    ];
}

// Rows per strip for rows of `rowBytes` bytes: about STRIP_BYTES, at least 1.
function stripRows(rowBytes, budget = STRIP_BYTES) {
    return Math.max(1, Math.floor(budget / rowBytes));
}

function tooBig() {
    return new Error('File TIFF vượt quá 4 GB: hãy giảm --dpi.');
}

// A writer of one width x height CMYK image to sink ({ write(bytes), patch(offset,
// bytes) }). addRows(bytes): whole rows, top to bottom, 4 bytes a pixel. finish()
// once every row is in; returns the file's size. maxSize: the largest file allowed.
function tiffWriter(sink, { width, height, dpi, rowsPerStrip = stripRows(width * SAMPLES), maxSize = MAX_OFFSET }) {
    const rowBytes = width * SAMPLES, stripSize = rowBytes * rowsPerStrip;
    const offsets = [], counts = [];
    let at = 8, rows = 0, pending = [], pendingBytes = 0;
    const put = bytes => {
        if (at + bytes.length > maxSize) throw tooBig();
        sink.write(bytes);
        at += bytes.length;
    };
    const flush = raw => {
        const strip = lzwEncode(raw);
        offsets.push(at);
        counts.push(strip.length);
        put(strip);
    };
    sink.write(header(0));
    return {
        addRows(bytes) {
            if (bytes.length % rowBytes) throw new Error(`addRows: ${bytes.length} bytes is not a whole number of ${rowBytes}-byte rows`);
            rows += bytes.length / rowBytes;
            if (rows > height) throw new Error(`addRows: more than ${height} rows`);
            const data = pendingBytes ? Buffer.concat([...pending, bytes]) : bytes;
            let start = 0;
            for (; data.length - start >= stripSize; start += stripSize) flush(data.subarray(start, start + stripSize));
            pending = start < data.length ? [Buffer.from(data.subarray(start))] : [];
            pendingBytes = data.length - start;
        },
        finish() {
            if (rows !== height) throw new Error(`finish: ${rows} of ${height} rows written`);
            if (pendingBytes) flush(pending[0]);
            if (at % 2) put(Buffer.alloc(1));
            const ifdAt = at;
            put(encodeIfd(cmykTags({ width, height, dpi, rowsPerStrip, offsets, counts }), ifdAt));
            sink.patch(4, header(ifdAt).subarray(4));
            return at;
        }
    };
}

module.exports = { TYPE, MAX_OFFSET, SAMPLES, STRIP_BYTES, header, valueBytes, encodeIfd, cmykTags, stripRows, tiffWriter };
