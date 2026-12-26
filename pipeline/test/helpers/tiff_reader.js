// Reading back the TIFFs the pipeline writes: a memory sink to write into, the tag
// directory, and the image's bytes (LZW strips decoded, as libtiff decodes them).
'use strict';

// A sink collecting the bytes in memory; bytes() joins them.
function memorySink() {
    let buf = Buffer.alloc(0);
    const chunks = [];
    const join = () => { if (chunks.length) { buf = Buffer.concat([buf, ...chunks.splice(0)]); } return buf; };
    return {
        write: b => { chunks.push(Buffer.from(b)); },
        patch: (at, b) => { join(); Buffer.from(b).copy(buf, at); },
        close: () => {},
        bytes: join
    };
}

const SIZE = { 3: 2, 4: 4, 5: 8 };

// tag -> values (RATIONALs as [n, d]).
function readTags(file) {
    const ifd = file.readUInt32LE(4), n = file.readUInt16LE(ifd), tags = {};
    for (let i = 0; i < n; i++) {
        const e = ifd + 2 + i * 12, tag = file.readUInt16LE(e), type = file.readUInt16LE(e + 2), count = file.readUInt32LE(e + 4);
        const at = SIZE[type] * count <= 4 ? e + 8 : file.readUInt32LE(e + 8);
        tags[tag] = Array.from({ length: count }, (_, k) => (type === 3 ? file.readUInt16LE(at + k * 2)
            : type === 4 ? file.readUInt32LE(at + k * 4) : [file.readUInt32LE(at + k * 8), file.readUInt32LE(at + k * 8 + 4)]));
    }
    return tags;
}

// TIFF LZW decoding (early change), as libtiff.
function lzwDecode(data) {
    const out = [];
    let table = [], width = 9, pos = 0, prev = null;
    const read = () => {
        let code = 0;
        for (let i = 0; i < width; i++, pos++) code = (code << 1) | ((data[pos >> 3] >> (7 - (pos & 7))) & 1);
        return code;
    };
    const reset = () => { table = Array.from({ length: 258 }, (_, i) => [i]); width = 9; prev = null; };
    reset();
    while (pos + width <= data.length * 8) {
        const code = read();
        if (code === 256) { reset(); continue; }
        if (code === 257) break;
        const entry = code < table.length ? table[code] : [...prev, prev[0]];
        out.push(...entry);
        if (prev) table.push([...prev, entry[0]]);
        prev = entry;
        if (table.length + 1 >= (1 << width) && width < 12) width++;
    }
    return Buffer.from(out);
}

// The image's pixel bytes, every strip decoded.
function readPixels(file) {
    const t = readTags(file);
    return Buffer.concat(t[273].map((off, i) => lzwDecode(file.subarray(off, off + t[279][i]))));
}

module.exports = { memorySink, readTags, lzwDecode, readPixels };
