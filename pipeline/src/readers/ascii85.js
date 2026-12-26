// ASCII85 (Adobe's base-85 text encoding of binary data), as Illustrator writes its
// text document into the native text. Whitespace is ignored, "z" stands for four zero
// bytes, "~>" ends the data.
'use strict';

const groupValue = digits => digits.reduce((v, d) => v * 85 + d, 0);

function groupBytes(value, count) {
    return [value >>> 24, (value >>> 16) & 255, (value >>> 8) & 255, value & 255].slice(0, count);
}

function ascii85Decode(text) {
    const end = text.indexOf('~>');
    const body = (end < 0 ? text : text.slice(0, end)).replace(/\s+/g, '');
    const out = [];
    let digits = [];
    for (const ch of body) {
        if (ch === 'z' && digits.length === 0) { out.push(0, 0, 0, 0); continue; }
        const d = ch.charCodeAt(0) - 33;
        if (d < 0 || d > 84) throw new Error(`ASCII85: ký tự không hợp lệ ${JSON.stringify(ch)}`);
        digits.push(d);
        if (digits.length === 5) { out.push(...groupBytes(groupValue(digits), 4)); digits = []; }
    }
    if (digits.length === 1) throw new Error('ASCII85: dữ liệu bị cắt cụt');
    if (digits.length) {
        const n = digits.length;
        out.push(...groupBytes(groupValue([...digits, 84, 84, 84, 84].slice(0, 5)), n - 1));
    }
    return Buffer.from(out);
}

module.exports = { ascii85Decode };
