// Shows the whole panel: the tabs, the notices and the open tab.
'use strict';

const { showDesign } = require('./design_screen');
const { showPalette } = require('./palette_screen');
const { showSets } = require('./sets_screen');

const TABS = Object.freeze({ design: showDesign, palette: showPalette, sets: showSets });

function showTab(page, name, isOpen) {
    const tab = page.querySelector(`[data-tab=${name}]`);
    page.getElementById(tab.getAttribute('aria-controls')).hidden = !isOpen;
    tab.setAttribute('aria-selected', String(isOpen));
}

function showNotices(page, notices) {
    page.querySelectorAll('[data-notice]').forEach(element => {
        element.textContent = notices[element.dataset.notice] || '';
        element.hidden = !element.textContent;
    });
}

function render({ page, state }) {
    Object.keys(TABS).forEach(name => showTab(page, name, name === state.tab));
    page.body.classList.toggle('busy', state.busy);
    page.getElementById('version').textContent = state.version;
    showNotices(page, state.notices);
    TABS[state.tab](page, state);
}

module.exports = { TABS, render };
