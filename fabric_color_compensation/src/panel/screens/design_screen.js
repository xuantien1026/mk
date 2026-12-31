// Shows the design tab.
'use strict';

const { currentSet } = require('../../sets/library');
const { isCode } = require('../state/boxes');
const { setBarHtml, rowsHtml, rowView, controlsView } = require('../views/design_view');
const { setHtml, setValue, setIdleValue, paint } = require('../dom');

function isTypingCode(element) {
    const active = element.ownerDocument.activeElement;
    return element.contains(active) && isCode(active.value || '');
}

function showBoxes(element, row, isLocked) {
    element.querySelectorAll('input').forEach((input, i) => {
        setValue(input, row.boxes[i]);
        input.readOnly = isLocked;
    });
}

// The Tab key goes from box to box, not to the links between them.
function showLinks(element, html) {
    setHtml(element, html);
    element.querySelectorAll('.link').forEach(link => { link.tabIndex = -1; });
}

function showPen(pen, isLocked, isOn) {
    pen.hidden = isLocked;
    pen.classList.toggle('on', isOn);
}

function showRow(element, row, set, isPicking) {
    const view = rowView(row, set, isTypingCode(element));
    element.classList.toggle('problem', view.hasProblem);
    paint(element.querySelector('.new'), view.color);
    showLinks(element.querySelector('.status'), view.status);
    showLinks(element.querySelector('.actions'), view.actions);
    showBoxes(element, row, view.isLocked);
    showPen(element.querySelector('.pen'), view.isLocked, isPicking);
}

function showRows(page, { rows, picking }, set) {
    const list = page.getElementById('rows');
    setHtml(list, rowsHtml(rows));
    rows.forEach((row, i) => showRow(list.children[i], row, set, picking !== null && picking.row === i));
}

function showOverlayControls(page, { leftovers, preferences }, label) {
    page.getElementById('overlay-options').hidden = !leftovers;
    page.getElementById('overlay').checked = preferences.overlay;
    page.getElementById('overlay-label').textContent = label;
    setIdleValue(page.getElementById('opacity'), String(preferences.opacity));
}

function showControls(page, state, set) {
    const view = controlsView(state, set), at = id => page.getElementById(id);
    at('design-controls').hidden = !view.isShown;
    at('summary').textContent = view.summary;
    at('clear').hidden = !view.canClear;
    at('save').disabled = !view.canSave;
    at('save').textContent = view.saveLabel;
    at('save-on-replace').checked = state.preferences.saveOnReplace;
    at('replace-file').disabled = at('replace-selection').disabled = !view.canReplace;
    showOverlayControls(page, state, view.overlayLabel);
}

function showDesign(page, state) {
    const set = currentSet(state.library);
    setHtml(page.getElementById('set-bar'), setBarHtml(set));
    showRows(page, state, set);
    showControls(page, state, set);
}

module.exports = { showDesign };
