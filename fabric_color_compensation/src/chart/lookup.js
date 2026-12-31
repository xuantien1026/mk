// Finding a chart colour from what a user types: a palette id ("P0036"), a cell name from
// the older charts ("DDTR3"), a numbered chart's code ("D0056") or a mix ("90-60-0-0").
//
// A found cell is { color, name, block, cmyk }: a palette colour, and the cell's name,
// chart block and exact mix. Found by its id, a colour is its own cell, without a block.
'use strict';

const { cmykKey } = require('../color/cmyk');
const { PALETTE } = require('./palette');
const { parseChartCode } = require('./chart_codes');

const MOST_LISTED = 120;

// Text as it is compared: capitals without Vietnamese accents, single spaces.
function searchKey(text) {
    return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()
        .replace(/Đ/g, 'D').replace(/\s+/g, ' ').trim();
}

function cellsOf(color) {
    return color.cells.map(cell => ({ color, ...cell }));
}

const CELLS = PALETTE.flatMap(cellsOf)
    .map(cell => ({ cell, key: searchKey(cell.name), fullKey: searchKey(`${cell.block} ${cell.name}`) }));

// The number in a palette id ("P0036", "p 36"), or null.
function paletteNumber(key) {
    const match = key.match(/^P\s*(\d{1,4})$/);
    return match && Number(match[1]);
}

function cellsById(number) {
    const color = PALETTE[number - 1];
    return color ? [{ color, name: color.id, block: '', cmyk: color.cmyk }] : [];
}

const exactName = text => text.trim().toUpperCase().normalize('NFC');

// Accents are only needed to tell names apart: "do" finds Đỏ, and Đ finds Đ before D.
function cellsByName(text) {
    const key = searchKey(text), name = exactName(text);
    const matches = CELLS.filter(c => c.key === key).map(c => c.cell);
    const exact = matches.filter(cell => exactName(cell.name) === name);
    return exact.length ? exact : matches;
}

// Every cell with exactly this id or name.
function findCells(text) {
    const number = paletteNumber(searchKey(text));
    return number === null ? cellsByName(text) : cellsById(number);
}

// findCells, then the cells whose name starts with the text or whose block and name
// contain it: what a search lists.
function searchCells(text) {
    const key = searchKey(text), found = findCells(text);
    const partial = CELLS.filter(c => c.key.startsWith(key) || c.fullKey.includes(key)).map(c => c.cell);
    return [...found, ...partial.filter(cell => !found.includes(cell))].slice(0, MOST_LISTED);
}

// One cell per mix.
function distinctCells(cells) {
    const keys = cells.map(cell => cmykKey(cell.cmyk));
    return cells.filter((_, i) => keys.indexOf(keys[i]) === i);
}

// "90-60-0-0", "90 60 0 0": four inks up to 100%, or null.
function parseMix(text) {
    const match = text.trim().match(/^(\d{1,3})\D+(\d{1,3})\D+(\d{1,3})\D+(\d{1,3})$/);
    const cmyk = match && match.slice(1).map(Number);
    return cmyk && cmyk.every(v => v <= 100) ? cmyk : null;
}

function parseColor(text) {
    return parseChartCode(text) || parseMix(text);
}

// The one colour the text means, or null when there is none or more than one.
function resolveColor(text) {
    const parsed = parseColor(text);
    if (parsed) return parsed;
    const cells = distinctCells(findCells(text));
    return cells.length === 1 ? cells[0].cmyk : null;
}

// Why resolveColor found nothing.
function unresolvedMessage(text) {
    const cells = distinctCells(findCells(text));
    if (cells.length < 2) return 'Không có mã này trên bảng màu.';
    return `Mã này có ở nhiều khối: ${cells.map(c => `${c.block} là ${c.color.id}`).join(', ')}. Hãy gõ mã P.`;
}

module.exports = { MOST_LISTED, searchKey, findCells, searchCells, distinctCells, parseMix, parseColor, resolveColor, unresolvedMessage };
