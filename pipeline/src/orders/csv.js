// CSV text -> rows of cells (RFC 4180: quoted fields, "" inside quotes, commas and
// line breaks inside quotes, \r\n or \n line ends). A leading BOM is dropped.
'use strict';

const BOM = '﻿';

function parseCsv(text) {
    const s = text.startsWith(BOM) ? text.slice(1) : text;
    const rows = [];
    let row = [], field = '', quoted = false;
    for (let i = 0; i < s.length; i++) {
        const ch = s[i];
        if (quoted) {
            if (ch !== '"') field += ch;
            else if (s[i + 1] === '"') { field += '"'; i++; }
            else quoted = false;
        } else if (ch === '"') {
            quoted = true;
        } else if (ch === ',') {
            row.push(field); field = '';
        } else if (ch === '\n') {
            row.push(field); rows.push(row); row = []; field = '';
        } else if (ch !== '\r') {
            field += ch;
        }
    }
    row.push(field);
    rows.push(row);
    return rows;
}

module.exports = { parseCsv };
