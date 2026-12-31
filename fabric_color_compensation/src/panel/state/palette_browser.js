// What the palette tab shows: sections of colours, by search, by family or as an overview.
//   { title, family, size, colors }  family: its index when the title links to all of it
//   { title, cells }                 cells found by name
// size: 'large', 'medium' or 'small' squares.
'use strict';

const { PALETTE, PALETTE_FAMILIES } = require('../../chart/palette');
const { nearestPaletteColors } = require('../../chart/nearest');
const { searchCells, parseColor, MOST_LISTED } = require('../../chart/lookup');
const { cmykKey } = require('../../color/cmyk');
const { measured } = require('../../color/distance');
const { chroma } = require('../../color/lab');

const GREYS = 'Xám, đen', VERY_LIGHT = 'Rất nhạt';
const MIDDLE_GREY = 45;   // L of Lab

const lightness = color => measured(color.cmyk).lab[0];
const colorfulness = color => chroma(measured(color.cmyk).lab);

function familyColors(index) {
    return PALETTE.filter(color => color.family === PALETTE_FAMILIES[index]);
}

// The colours of the short overview, in its order.
function overviewColors(index) {
    return familyColors(index).filter(color => color.rank > 0).sort((a, b) => a.rank - b.rank);
}

// The first colour that scores highest.
function highest(colors, score) {
    return colors.map(color => ({ color, score: score(color) })).reduce((a, b) => (b.score > a.score ? b : a)).color;
}

// The colour that stands for a family: the strongest one, or a middle grey.
function familySample(index) {
    const colors = familyColors(index).filter(color => color.rank > 0), family = PALETTE_FAMILIES[index];
    if (family === VERY_LIGHT) return colors[0];
    return highest(colors, family === GREYS ? color => -Math.abs(lightness(color) - MIDDLE_GREY) : colorfulness);
}

const FAMILY_SAMPLES = PALETTE_FAMILIES.map((_, i) => familySample(i));

// The clear colours and the muted ones apart; empty halves are left out.
function byMuted(colors) {
    return [false, true].map(muted => ({ muted, colors: colors.filter(color => color.muted === muted) })).filter(half => half.colors.length);
}

function mutedName(family) {
    return family === GREYS ? ' pha' : ' trầm';
}

function familySections(index) {
    const family = PALETTE_FAMILIES[index];
    return byMuted(familyColors(index)).map(({ muted, colors }) => ({ title: `${family}${muted ? mutedName(family) : ''} (${colors.length})`, size: 'small', colors }));
}

function overviewFamily(family, index) {
    return byMuted(overviewColors(index)).map(({ colors }, i) => ({ title: i ? '' : family, family: index, size: 'medium', colors }));
}

function nearestSection(title, cmyk, count) {
    return { title, size: 'large', colors: nearestPaletteColors(cmyk, count) };
}

function foundSection(text) {
    const cells = searchCells(text);
    if (!cells.length) return { title: 'Không có mã này trên bảng.', cells };
    return { title: cells.length === MOST_LISTED ? `${MOST_LISTED} ô đầu tiên` : `${cells.length} ô`, cells };
}

function searchSections(text) {
    const cmyk = parseColor(text);
    return [cmyk ? nearestSection(`Gần ${cmykKey(cmyk)} nhất`, cmyk, 48) : foundSection(text)];
}

// wanted: the design colour a fabric colour is being chosen for, or null.
function paletteSections({ search, family }, wanted) {
    if (search.trim()) return searchSections(search);
    const near = wanted ? [nearestSection('Gần màu thiết kế nhất', wanted, 24)] : [];
    return [...near, ...(family === null ? PALETTE_FAMILIES.flatMap(overviewFamily) : familySections(family))];
}

// The colours to compare a selected one with, light to dark.
function neighbours(cmyk) {
    return nearestPaletteColors(cmyk, 16).sort((a, b) => lightness(b) - lightness(a));
}

// Where a colour is on the older charts: ["Cam CHS4", ...].
function olderCharts(color) {
    const names = new Map();
    for (const { block, name } of color.cells) names.set(block, [...(names.get(block) || []), name]);
    return [...names].map(([block, list]) => `${block} ${list.join(', ')}`);
}

module.exports = { FAMILY_SAMPLES, familyColors, paletteSections, neighbours, olderCharts };
