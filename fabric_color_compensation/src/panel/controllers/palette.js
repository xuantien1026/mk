// The palette tab: finding a colour, and using it for a row of the design.
'use strict';

const { searchCells } = require('../../chart/lookup');
const { colorById } = require('../views/palette_view');
const { update, on } = require('../app');
const { scrollToTop, openTab } = require('./tabs');
const { rowBoxes, setRowColor } = require('./rows');

const ALL_FAMILIES = -1;

function openFamily(app, family) {
    update(app, { palette: { search: '', family: family === ALL_FAMILIES ? null : family } });
    app.page.getElementById('search').value = '';
}

function selectColor(app, color) {
    update(app, { selected: { color, cmyk: color.cmyk, name: '' } });
}

function selectCell(app, { color, cmyk, name, block }) {
    update(app, { selected: { color, cmyk, name: block ? `${block} ${name}` : name } });
}

// A click on a family, a colour or a found cell.
function onPaletteClick(app, { target, currentTarget }) {
    const button = target.closest('button');
    if (!button) return;
    const { family, color, cell } = button.dataset;
    if (color) selectColor(app, colorById(color));
    else if (cell) selectCell(app, searchCells(app.state.palette.search)[Number(cell)]);
    else openFamily(app, Number(family));
    if (family && currentTarget.id === 'grid') scrollToTop(app.page);
}

// Gives the selected colour to the row it was chosen for.
function applySelected(app) {
    const { wanted, selected } = app.state;
    if (wanted === null || !selected) return;
    openTab(app, 'design');
    setRowColor(app, wanted, selected.cmyk);
    const box = rowBoxes(app, wanted)[0];
    box.scrollIntoView({ block: 'center' });
    box.focus();
}

function onDoubleClick(app, { target }) {
    if (target.closest('.colors, .cells')) applySelected(app);
}

function bindPalette(app) {
    on(app, 'search', 'input', 'palette', (_, { target }) => update(app, { palette: { ...app.state.palette, search: target.value } }));
    for (const id of ['families', 'grid', 'selected-color']) on(app, id, 'click', 'palette', onPaletteClick);
    for (const id of ['grid', 'selected-color']) on(app, id, 'dblclick', 'palette', onDoubleClick);
    on(app, 'use', 'click', 'palette', applySelected);
    on(app, 'wanted', 'click', 'palette', (_, { target }) => { if (target.closest('[data-action]')) openTab(app, 'design'); });
}

module.exports = { bindPalette };
