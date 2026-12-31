// A colour set's backup file, in version 3.5's format, so either version opens the
// other's. One line per item, its values separated by spaces:
//   BUMAU1          the format
//   T name          the set
//   B c m y k       the fitted curve's offset
//   K c m y k + 4   a center of the curve and its weights
//   P c m y k + 4   a pair: design colour, fabric colour
// The curve is written for 3.5 and only checked here: it is fitted again from the pairs.
'use strict';

const { fitCompensation } = require('../compensation/fit');

const FORMAT = 'BUMAU1';
const LINE_END = '\r\n';
const VALUES = Object.freeze({ B: 4, K: 8, P: 8 });

function setFileName(name) {
    return `Bu mau ${name}.txt`;
}

function fixed(values, digits) {
    return values.map(v => v.toFixed(digits));
}

function line(kind, ...values) {
    return [kind, ...values].join(' ');
}

function writeSetFile(name, pairs) {
    const { centers, weights, offset } = fitCompensation(pairs);
    const lines = [
        FORMAT, line('T', name), line('B', ...fixed(offset, 6)),
        ...centers.map((center, i) => line('K', ...center, ...fixed(weights[i], 8))),
        ...pairs.map(([design, fabric]) => line('P', ...design, ...fabric))
    ];
    return lines.map(l => l + LINE_END).join('');
}

// A line as { kind, values }, or null for a kind that is not one of VALUES.
function parseLine(text) {
    const [kind, ...values] = text.split(' ');
    return Object.keys(VALUES).includes(kind) ? { kind, values: values.map(parseFloat) } : null;
}

function isComplete({ kind, values }) {
    return values.length === VALUES[kind] && !values.some(Number.isNaN);
}

function setName(lines) {
    const names = lines.filter(l => l.startsWith('T ')).map(l => l.slice(2));
    return names.length ? names[names.length - 1] : '';
}

// { name, pairs }, or null when the text is not a complete backup file with pairs.
function readSetFile(text) {
    const [format, ...lines] = text.replace(/^\uFEFF/, '').split(/\r\n|\r|\n/);
    const items = lines.map(parseLine).filter(Boolean);
    const has = kind => items.some(item => item.kind === kind);
    if (!format.startsWith(FORMAT) || !items.every(isComplete) || !Object.keys(VALUES).every(has)) return null;
    const pairs = items.filter(item => item.kind === 'P').map(({ values }) => [values.slice(0, 4), values.slice(4)]);
    return { name: setName(lines), pairs };
}

module.exports = { setFileName, writeSetFile, parseLine, readSetFile };
