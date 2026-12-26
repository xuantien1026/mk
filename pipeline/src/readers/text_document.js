// Illustrator's text document (AI11TextDocument): a PostScript-like tree of
// dictionaries "<< /key value ... >>", arrays "[ ... ]", strings "( ... )", names,
// numbers and booleans. Since Illustrator 2020 its keys are bare numbers (/0, /1, ...).
// The whole document is a run of key-value pairs, like a dictionary without brackets.
//
// Values: a dictionary is an object keyed by the key without "/", an array an array,
// a string a JS string (UTF-16 when it starts with the FE FF mark, else one char per
// byte), a name the string "/name", true/false booleans, numbers numbers.
'use strict';

const DELIMITER = /[\s()<>[\]/]/;
const ESCAPES = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' };
const LINE_BREAK = /^(\r\n|\r|\n)/;

function utf16(bytes) {
    let s = '';
    for (let i = 2; i + 1 < bytes.length; i += 2) s += String.fromCharCode((bytes.charCodeAt(i) << 8) | bytes.charCodeAt(i + 1));
    return s;
}

// The escape after a backslash at k - 1: [text it stands for, length used].
function readEscape(src, k) {
    const rest = src.slice(k, k + 3);
    const lineBreak = LINE_BREAK.exec(rest);
    if (lineBreak) return ['', lineBreak[0].length];          // line continuation
    const octal = /^[0-7]{1,3}/.exec(rest);
    if (octal) return [String.fromCharCode(parseInt(octal[0], 8)), octal[0].length];
    return [ESCAPES[src[k]] ?? src[k], 1];
}

// A string from "(" at `i`: [value, index after ")"]. Nested parentheses balance;
// backslash escapes are the usual PostScript ones.
function readString(src, i) {
    let depth = 1, out = '';
    for (let k = i + 1; k < src.length; k++) {
        const c = src[k];
        if (c === '\\') {
            const [text, used] = readEscape(src, k + 1);
            out += text;
            k += used;
            continue;
        }
        if (c === '(') depth++;
        if (c === ')' && --depth === 0) return [out.startsWith('\xfe\xff') ? utf16(out) : out, k + 1];
        out += c;
    }
    throw new Error('Dữ liệu chữ Illustrator: chuỗi không có dấu đóng ")"');
}

function readToken(src, i) {
    let k = i;
    while (k < src.length && !DELIMITER.test(src[k])) k++;
    return [src.slice(i, k), k];
}

function skipSpace(src, i) {
    while (i < src.length && /\s/.test(src[i])) i++;
    return i;
}

// Key-value pairs from `i` until `close` (or the end when close is null).
function readPairs(src, i, close) {
    const out = {};
    for (;;) {
        i = skipSpace(src, i);
        if (close === null ? i >= src.length : src.startsWith(close, i)) return [out, i + (close ? close.length : 0)];
        const [key, afterKey] = readValue(src, i);
        if (typeof key !== 'string' || !key.startsWith('/')) throw new Error(`Dữ liệu chữ Illustrator: khoá không hợp lệ tại ${i}`);
        const [value, next] = readValue(src, afterKey);
        out[key.slice(1)] = value;
        i = next;
    }
}

function readArray(src, i) {
    const out = [];
    for (;;) {
        i = skipSpace(src, i);
        if (src[i] === ']') return [out, i + 1];
        const [value, next] = readValue(src, i);
        out.push(value);
        i = next;
    }
}

const WORDS = { true: true, false: false };

// One value from `i` (whitespace skipped): [value, index after it].
function readValue(src, i) {
    i = skipSpace(src, i);
    if (i >= src.length) throw new Error('Dữ liệu chữ Illustrator: hết dữ liệu giữa chừng');
    if (src.startsWith('<<', i)) return readPairs(src, i + 2, '>>');
    if (src[i] === '[') return readArray(src, i + 1);
    if (src[i] === '(') return readString(src, i);
    if (src[i] === '/') { const [name, next] = readToken(src, i + 1); return ['/' + name, next]; }
    const [word, next] = readToken(src, i);
    if (Object.hasOwn(WORDS, word)) return [WORDS[word], next];
    const n = Number(word);
    if (word === '' || Number.isNaN(n)) throw new Error(`Dữ liệu chữ Illustrator: không hiểu ${JSON.stringify(src.slice(i, i + 12))} tại ${i}`);
    return [n, next];
}

// The document's tree from its bytes (a Buffer, read as latin1).
function parseTextDocument(bytes) {
    return readPairs(bytes.toString('latin1'), 0, null)[0];
}

module.exports = { utf16, readEscape, readString, readToken, skipSpace, readPairs, readArray, readValue, parseTextDocument };
