// TIFF's LZW (compression 5), as libtiff writes it: codes packed most significant
// bit first, a Clear code to start, 9 to 12 bits wide, the width growing as soon as
// the next free code needs it, a Clear when the table fills, then End Of Information.
'use strict';

const CLEAR = 256, EOI = 257, FIRST = 258, MIN_BITS = 9, MAX_BITS = 12;
const FULL = (1 << MAX_BITS) - 2;   // 4094: the table is reset before this code is used

// Codes packed into bytes, most significant bit first.
function bitWriter(capacity) {
    const out = new Uint8Array(capacity);
    let pos = 0, acc = 0, bits = 0;
    return {
        put(code, width) {
            acc = (acc << width) | code;
            bits += width;
            while (bits >= 8) { bits -= 8; out[pos++] = (acc >>> bits) & 0xff; }
            acc &= (1 << bits) - 1;
        },
        // The bytes written, the last one padded with zero bits.
        bytes() {
            if (bits > 0) { out[pos++] = (acc << (8 - bits)) & 0xff; bits = 0; acc = 0; }
            return out.subarray(0, pos);
        }
    };
}

// The (prefix code, byte) -> code table, emptied in O(1) by moving to a new
// generation rather than clearing it.
function codeTable() {
    const codes = new Uint16Array(4096 * 256), gens = new Uint32Array(4096 * 256);
    let gen = 1;
    return {
        get: key => (gens[key] === gen ? codes[key] : -1),
        set(key, code) { gens[key] = gen; codes[key] = code; },
        clear() { gen++; }
    };
}

// The LZW stream of `data` (a Uint8Array), as a Uint8Array.
function lzwEncode(data) {
    const out = bitWriter(Math.ceil(data.length * MAX_BITS / 8) + 8);
    const table = codeTable();
    let width = MIN_BITS, next = FIRST;
    out.put(CLEAR, width);
    // After a code is written: the table grows by one, or is reset when full.
    const grow = () => {
        next++;
        if (next === FULL) { out.put(CLEAR, width); table.clear(); width = MIN_BITS; next = FIRST; }
        else if (next > (1 << width) - 1) width++;
    };
    if (data.length === 0) { out.put(EOI, width); return out.bytes(); }
    let prefix = data[0];
    for (let i = 1; i < data.length; i++) {
        const b = data[i], key = (prefix << 8) | b, found = table.get(key);
        if (found >= 0) { prefix = found; continue; }
        out.put(prefix, width);
        table.set(key, next);
        grow();
        prefix = b;
    }
    out.put(prefix, width);
    grow();
    out.put(EOI, width);
    return out.bytes();
}

module.exports = { CLEAR, EOI, FIRST, FULL, bitWriter, codeTable, lzwEncode };
