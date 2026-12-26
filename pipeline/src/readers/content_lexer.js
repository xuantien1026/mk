// PDF content streams as tokens: numbers, names, strings (bytes, as latin1 text),
// array and dictionary brackets, and operators. Inline images (BI ... ID data EI) are
// skipped whole, so their data is never read as operators.
'use strict';

const WHITE = /[\0\t\n\f\r ]/;
const DELIM = /[()<>[\]{}/%]/;
const ESCAPES = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' };

function isRegular(ch) {
    return ch !== undefined && !WHITE.test(ch) && !DELIM.test(ch);
}

// Reads a run of regular characters from i: [text, next index].
function readRegular(s, i) {
    let j = i;
    while (isRegular(s[j])) j++;
    return [s.slice(i, j), j];
}

// A literal string from the "(" at i: [value, next index]. Parentheses nest; a
// backslash escapes, including octal codes and line continuations.
function readLiteral(s, i) {
    let out = '', depth = 1, j = i + 1;
    while (j < s.length) {
        const ch = s[j];
        if (ch === '\\') {
            const next = s[j + 1];
            const octal = /^[0-7]{1,3}/.exec(s.slice(j + 1, j + 4));
            if (octal) { out += String.fromCharCode(parseInt(octal[0], 8) & 0xff); j += 1 + octal[0].length; continue; }
            if (next === '\r' || next === '\n') { j += next === '\r' && s[j + 2] === '\n' ? 3 : 2; continue; }
            out += ESCAPES[next] ?? next;
            j += 2;
            continue;
        }
        if (ch === '(') depth++;
        if (ch === ')' && --depth === 0) return [out, j + 1];
        out += ch;
        j++;
    }
    throw new Error('Unterminated string in content stream');
}

// A hex string from the "<" at i: [value, next index]; an odd last digit counts as
// followed by 0.
function readHex(s, i) {
    const end = s.indexOf('>', i);
    if (end < 0) throw new Error('Unterminated hex string in content stream');
    const hex = s.slice(i + 1, end).replace(/\s+/g, '');
    const padded = hex.length % 2 ? hex + '0' : hex;
    let out = '';
    for (let k = 0; k < padded.length; k += 2) out += String.fromCharCode(parseInt(padded.slice(k, k + 2), 16));
    return [out, end + 1];
}

// The index just after an inline image's data: past " EI" following its "ID".
function skipInlineImage(s, i) {
    const m = /\sEI(?=[\0\t\n\f\r ]|$)/g;
    m.lastIndex = i;
    const found = m.exec(s);
    return found ? found.index + found[0].length : s.length;
}

function tokenize(s) {
    const tokens = [];
    let i = 0;
    while (i < s.length) {
        const ch = s[i];
        if (WHITE.test(ch)) { i++; continue; }
        if (ch === '%') { while (i < s.length && s[i] !== '\n' && s[i] !== '\r') i++; continue; }
        if (ch === '(') { const [v, j] = readLiteral(s, i); tokens.push({ type: 'string', value: v }); i = j; continue; }
        if (ch === '<' && s[i + 1] === '<') { tokens.push({ type: '<<' }); i += 2; continue; }
        if (ch === '>' && s[i + 1] === '>') { tokens.push({ type: '>>' }); i += 2; continue; }
        if (ch === '<') { const [v, j] = readHex(s, i); tokens.push({ type: 'string', value: v }); i = j; continue; }
        if (ch === '[' || ch === ']') { tokens.push({ type: ch }); i++; continue; }
        if (ch === '/') { const [v, j] = readRegular(s, i + 1); tokens.push({ type: 'name', value: '/' + v }); i = j; continue; }
        if (!isRegular(ch)) { i++; continue; }   // a stray ')', '>', '{' or '}'
        const [word, j] = readRegular(s, i);
        if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(word)) tokens.push({ type: 'number', value: Number(word) });
        else if (word === 'ID') { i = skipInlineImage(s, j); tokens.push({ type: 'op', value: 'ID' }); continue; }
        else tokens.push({ type: 'op', value: word });
        i = j;
    }
    return tokens;
}

module.exports = { isRegular, readRegular, readLiteral, readHex, skipInlineImage, tokenize };
