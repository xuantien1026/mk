#!/usr/bin/env node
// node tools/record_v35.js: saves what version 3.5 (com.bumau.panel/) computes to
// test/fixtures/v35.json, which the rewrite must match. It runs the original source, so it
// goes away with it in phase 7; the fixture stays.
'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const V35 = path.join(__dirname, '..', 'com.bumau.panel');
const OUT = path.join(__dirname, '..', 'test', 'fixtures', 'v35.json');

const read = name => fs.readFileSync(path.join(V35, name), 'utf8').replaceAll('\r\n', '\n');

function between(text, start, end) {
    const from = text.indexOf(start), to = text.indexOf(end, from);
    if (from < 0 || to < 0) throw new Error(`Not found in panel.js: ${from < 0 ? start : end}`);
    return text.slice(from, to);
}

// 3.5's functions. Its panel.js is one closure: the part before its screens only defines
// functions, so it is run on its own, with the backup file's writer added.
function loadV35() {
    const context = vm.createContext({ window: {}, document: {}, localStorage: { getItem: () => null }, Sync: null });
    for (const name of ['core.js', 'data.js', 'pantone.js']) vm.runInContext(read(name), context);
    const panel = read('panel.js');
    const head = between(panel, '(() => {', 'let want = -1');
    const search = between(panel, 'hits = find(s);', 'h = hits.length');
    const writer = between(panel, 'const text = () =>', 'const go = ');
    return vm.runInContext(`${head}
        const backup = (name, P) => {
            Sync = { info: () => ({ set: name }), keys: () => P.map(p => id(p[0])), get: k => ({ q: P.find(p => id(p[0]) === k)[1] }) };
            T = fitTable(P);
            ${writer}
            return text();
        };
        const cells = L => L.map(x => [x.o.id, x.n, x.b, x.p]);
        const searchCells = s => { const k = plain(s); let hits; ${search} return cells(hits); };
        return { TARGETS, CODE, PAL, PAL_F, PAL_B, cmykRgb, lab, near, nearCode, parseCode, fitTable, bmFix, bmRead,
            diff, backup, codeOf, codeMsg, searchCells, find: s => cells(find(s)) };
    })()`, context);
}

// Repeatable "random" CMYK colours (a linear congruential generator).
function sampleColors(count, seed) {
    let n = seed;
    const next = () => { n = (n * 1103515245 + 12345) % 2147483648; return n / 2147483648; };
    return Array.from({ length: count }, () => [0, 1, 2, 3].map(j => Math.round(next() * (j === 3 ? 60 : 100))));
}

// What a workshop's matched colours look like: each target, a little off.
function matchedPairs(v35, count) {
    const shift = sampleColors(count, 7);
    return v35.TARGETS.slice(0, count).map((t, i) => {
        const design = t.slice(0, 4);
        return [design, design.map((v, j) => Math.max(0, Math.min(100, v + Math.round(shift[i][j] / 5) - 8)))];
    });
}

const EDGE_COLORS = [[0, 0, 0, 0], [0, 0, 0, 100], [100, 100, 100, 100], [100, 100, 0, 0], [0.4, 0, 0, 0], [99.5, 0, 0, 0.5], [90, 90, 90, 60]];
const SEARCHES = ['P0001', 'p 36', 'P9999', 'DDTR3', 'ddtr3', 'Đỏ', 'do', 'Đỏ đô', 'CHS4', '07', 'D0056', 'A1', 'F103', 'F104', '90-60-0-0', '90 60 0 0', '101-0-0-0', 'xyz', 'hong sen hs', 'DDT'];

function recordFit(v35, count, colors) {
    const pairs = matchedPairs(v35, count), table = v35.fitTable(pairs);
    return {
        pairs, table,
        applied: colors.map(c => v35.bmFix(c, table)),
        appliedWithPairs: colors.map(c => v35.bmFix(c, { ...table, pairs }))
    };
}

function recordBackup(v35) {
    const text = v35.backup('Thun lạnh, máy 1', matchedPairs(v35, 3));
    return { text, parsed: v35.bmRead(text), refused: ['', 'hello', 'BUMAU1\nP 1 2 3', 'BUMAU1\nP a b c d e f g h'].map(t => [t, v35.bmRead(t)]) };
}

// The big tables are recorded as a checksum of their JSON.
const checksum = value => crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
const plainPalette = v35 => v35.PAL.map(o => ({ id: o.id, cmyk: o.p, family: v35.PAL_F[o.f], muted: o.t === 1, rank: o.m, cells: o.c.map(c => ({ block: c.b, name: c.n, cmyk: c.p })) }));

function record(v35) {
    const colors = [...EDGE_COLORS, ...v35.TARGETS.map(t => t.slice(0, 4)), ...sampleColors(60, 1)];
    return {
        colors,
        targets: v35.TARGETS,
        paletteFamilies: v35.PAL_F,
        paletteSize: v35.PAL.length,
        paletteChecksum: checksum(plainPalette(v35)),
        paletteStart: plainPalette(v35).slice(0, 5),
        chartCodeChecksums: Object.fromEntries(Object.entries(v35.CODE).map(([letter, list]) => [letter, checksum(list)])),
        rgb: colors.map(c => v35.cmykRgb(c)),
        lab: colors.map(c => v35.lab(c)),
        nearest: colors.map(c => v35.near(c, 16).map(o => o.id)),
        nearestCode: v35.TARGETS.map(t => [v35.nearCode(t, 'ABC'), v35.nearCode(t, 'DEF')]),
        differences: colors.slice(1).map((c, i) => v35.diff(colors[i], c)),
        searches: SEARCHES.map(s => ({ search: s, code: v35.parseCode(s), found: v35.find(s), listed: v35.searchCells(s), color: v35.codeOf(s), message: v35.codeMsg(s) })),
        fits: [1, 12, 24, 48].map(n => recordFit(v35, n, colors)),
        backup: recordBackup(v35)
    };
}

const isPlain = value => value === null || typeof value !== 'object';

const LONGEST_LIST_LINE = 100;

// A list of plain values on one line, or null when it holds more than that or is too long.
function shortList(value) {
    if (!Array.isArray(value) || !value.every(isPlain)) return null;
    const line = `[${value.map(v => JSON.stringify(v)).join(', ')}]`;
    return line.length <= LONGEST_LIST_LINE ? line : null;
}

// JSON indented by two spaces, except that a short list (a colour) stays on one line
// instead of taking a line per number.
function format(value, indent = '') {
    if (isPlain(value)) return JSON.stringify(value);
    const short = shortList(value);
    if (short !== null) return short;
    const isList = Array.isArray(value), inner = indent + '  ';
    const lines = Object.entries(value).map(([k, v]) => inner + (isList ? '' : JSON.stringify(k) + ': ') + format(v, inner));
    return `${isList ? '[' : '{'}\n${lines.join(',\n')}\n${indent}${isList ? ']' : '}'}`;
}

fs.writeFileSync(OUT, format(JSON.parse(JSON.stringify(record(loadV35())))) + '\n');
console.log('Recorded ' + OUT);
