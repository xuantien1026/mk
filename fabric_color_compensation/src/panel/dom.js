// Writing to the page. Everything is shown again after every change, so these leave alone
// what is the same already: the focus, the cursor and the scrolling stay.
'use strict';

const { cssColor } = require('../color/display_rgb');

const written = new WeakMap();   // element: the HTML it was last given

function setHtml(element, html) {
    if (written.get(element) === html) return;
    written.set(element, html);
    element.innerHTML = html;
}

function setValue(input, value) {
    if (input.value !== value) input.value = value;
}

// Not while the user is typing in it.
function setIdleValue(input, value) {
    if (input !== input.ownerDocument.activeElement) setValue(input, value);
}

function paint(element, cmyk) {
    element.style.background = cssColor(cmyk);
}

module.exports = { setHtml, setValue, setIdleValue, paint };
