// The palette tab.
'use strict';

const { PALETTE, PALETTE_FAMILIES } = require('../../chart/palette');
const { cmykKey } = require('../../color/cmyk');
const { cssColor } = require('../../color/display_rgb');
const { FAMILY_SAMPLES, familyColors, paletteSections, neighbours, olderCharts } = require('../state/palette_browser');
const { escapeHtml, swatch, linkButton } = require('./html');

const MOST_CHARTS = 5;

function chipHtml(name, family, isOn, sample) {
    return `<button type="button" data-family="${family}" aria-pressed="${isOn}">${sample ? swatch(sample.cmyk) : ''}${name}</button>`;
}

// The buttons that choose a family. -1 stands for all of them.
function chipsHtml({ search, family }) {
    const isOn = i => !search.trim() && family === i;
    return chipHtml('Tất cả', -1, isOn(null)) + PALETTE_FAMILIES.map((name, i) => chipHtml(name, i, isOn(i), FAMILY_SAMPLES[i])).join('');
}

function colorHtml(color) {
    const mix = cmykKey(color.cmyk);
    return `<button type="button" data-color="${color.id}" title="${color.id}  ${mix}" aria-label="${color.id}, ${color.family}, ${mix}" style="background:${cssColor(color.cmyk)}"></button>`;
}

function colorsHtml(colors, size) {
    return `<div class="colors ${size}">${colors.map(colorHtml).join('')}</div>`;
}

function cellHtml(cell, i) {
    return `<button type="button" data-cell="${i}">${swatch(cell.cmyk)}<span><b>${escapeHtml(cell.name)}</b><br>${escapeHtml(cell.block || cell.color.family)}</span></button>`;
}

function titleHtml({ title, family }) {
    if (!title) return '';
    const all = family === undefined ? '' : ` ${linkButton(`Xem đủ ${familyColors(family).length} màu`, { family })}`;
    return `<h3>${escapeHtml(title)}${all}</h3>`;
}

function sectionHtml(section) {
    const body = section.cells ? `<div class="cells">${section.cells.map(cellHtml).join('')}</div>` : colorsHtml(section.colors, section.size);
    return titleHtml(section) + body;
}

function gridHtml(palette, wanted) {
    return paletteSections(palette, wanted).map(sectionHtml).join('');
}

function wantedHtml(row) {
    return `${swatch(row.cmyk)}<div><b>Chọn màu vải cho ${row.key}</b><br>${linkButton('Thôi, quay lại', { action: 'cancel' })}</div>`;
}

function chartsText(color) {
    const charts = olderCharts(color), more = charts.length - MOST_CHARTS;
    return charts.slice(0, MOST_CHARTS).join('; ') + (more > 0 ? ` và ${more} khối khác` : '');
}

// selected: { color, cmyk, name }, name being an older chart's cell or ''.
function selectedText({ color, cmyk, name }) {
    const [c, m, y, k] = cmyk, newCode = name && name !== color.id ? `Mã mới ${color.id}. ` : '';
    return `<b>${escapeHtml(name || color.id)}</b>  C ${c}  M ${m}  Y ${y}  K ${k}<br>${newCode}Trên bảng cũ: ${escapeHtml(chartsText(color))}`;
}

// The selected colour, beside the wanted one and among the colours close to it.
function selectedHtml(selected, wanted) {
    return `<div class="compare">${wanted ? swatch(wanted) : ''}${swatch(selected.cmyk)}</div><p>${selectedText(selected)}</p>${colorsHtml(neighbours(selected.cmyk), 'small')}`;
}

function colorById(id) {
    return PALETTE.find(color => color.id === id);
}

module.exports = { chipsHtml, gridHtml, wantedHtml, selectedHtml, colorById };
