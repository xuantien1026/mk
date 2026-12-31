// Small pieces of HTML shared by the views. Views are pure: state in, text out.
'use strict';

const { cssColor } = require('../../color/display_rgb');

function escapeHtml(text) {
    return text.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
}

// A block of colour; without one, an empty block.
function swatch(cmyk) {
    return cmyk ? `<i style="background:${cssColor(cmyk)}"></i>` : '<i></i>';
}

// A button that looks like a link. data: { action: 'lock' } becomes data-action="lock".
function linkButton(text, data) {
    const attributes = Object.entries(data).map(([name, value]) => ` data-${name}="${escapeHtml(String(value))}"`).join('');
    return `<button type="button" class="link"${attributes}>${escapeHtml(text)}</button>`;
}

const twoDigits = n => String(n).padStart(2, '0');

// "31/12 09:05"
function shortTime(time) {
    const d = new Date(time);
    return `${twoDigits(d.getDate())}/${twoDigits(d.getMonth() + 1)} ${twoDigits(d.getHours())}:${twoDigits(d.getMinutes())}`;
}

module.exports = { escapeHtml, swatch, linkButton, shortTime };
