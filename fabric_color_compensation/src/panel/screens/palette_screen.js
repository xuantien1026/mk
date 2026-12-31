// Shows the palette tab.
'use strict';

const { chipsHtml, gridHtml, wantedHtml, selectedHtml } = require('../views/palette_view');
const { setHtml, setIdleValue } = require('../dom');

function showWanted(page, row) {
    const element = page.getElementById('wanted');
    element.hidden = !row;
    setHtml(element, row ? wantedHtml(row) : '');
}

function showSelected(page, selected, wanted) {
    page.getElementById('selected').hidden = !selected;
    page.getElementById('use').hidden = !wanted;
    setHtml(page.getElementById('selected-color'), selected ? selectedHtml(selected, wanted) : '');
}

function markSelected(page, selected) {
    page.querySelectorAll('#palette [data-color]').forEach(button => {
        button.classList.toggle('on', Boolean(selected) && button.dataset.color === selected.color.id);
    });
}

function showPalette(page, { palette, rows, wanted, selected }) {
    const row = wanted === null ? null : rows[wanted], cmyk = row && row.cmyk;
    showWanted(page, row);
    setIdleValue(page.getElementById('search'), palette.search);
    setHtml(page.getElementById('families'), chipsHtml(palette));
    setHtml(page.getElementById('grid'), gridHtml(palette, cmyk));
    showSelected(page, selected, cmyk);
    markSelected(page, selected);
}

module.exports = { showPalette };
