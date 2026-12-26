// Shown bytes back to text: through the font's ToUnicode CMap when it has one, else
// through WinAnsiEncoding (what Illustrator writes for simple fonts).
'use strict';

// WinAnsi codes 0x80-0x9F that differ from Latin-1 ('' where undefined).
const WIN_ANSI_HIGH = '€\u0000‚ƒ„…†‡ˆ‰Š‹Œ\u0000Ž\u0000\u0000‘’“”•–—˜™š›œ\u0000žŸ';

function winAnsiChar(code) {
    if (code < 0x80 || code > 0x9f) return String.fromCharCode(code);
    const ch = WIN_ANSI_HIGH[code - 0x80];
    return ch === '\u0000' ? '' : ch;
}

function hexValue(hex) {
    return parseInt(hex, 16);
}

// UTF-16BE hex -> text.
function utf16(hex) {
    let out = '';
    for (let i = 0; i < hex.length; i += 4) out += String.fromCharCode(hexValue(hex.slice(i, i + 4)));
    return out;
}

// A ToUnicode CMap's text -> Map code -> text (bfchar and bfrange entries).
function parseToUnicode(cmap) {
    const map = new Map();
    for (const block of cmap.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
        for (const [, src, dst] of block[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]*)>/g)) map.set(hexValue(src), utf16(dst));
    }
    for (const block of cmap.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
        for (const [, lo, hi, rest] of block[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(<[0-9a-fA-F]*>|\[[^\]]*\])/g)) {
            const from = hexValue(lo), to = hexValue(hi);
            if (rest.startsWith('[')) {
                [...rest.matchAll(/<([0-9a-fA-F]*)>/g)].forEach(([, dst], k) => map.set(from + k, utf16(dst)));
                continue;
            }
            const first = rest.slice(1, -1), base = hexValue(first.slice(-4));
            for (let c = from; c <= to; c++) map.set(c, utf16(first.slice(0, -4)) + String.fromCharCode(base + c - from));
        }
    }
    return map;
}

// bytes (latin1 text): one byte per code, or two for a Type0 font.
function codesOf(bytes, twoByte) {
    const codes = [];
    const step = twoByte ? 2 : 1;
    for (let i = 0; i + step <= bytes.length; i += step) {
        codes.push(twoByte ? (bytes.charCodeAt(i) << 8) | bytes.charCodeAt(i + 1) : bytes.charCodeAt(i));
    }
    return codes;
}

// font: { twoByte, toUnicode (Map or null) }.
function decodeText(bytes, { twoByte, toUnicode }) {
    return codesOf(bytes, twoByte)
        .map(c => (toUnicode ? toUnicode.get(c) ?? '' : winAnsiChar(c)))
        .join('');
}

module.exports = { winAnsiChar, utf16, parseToUnicode, codesOf, decodeText };
