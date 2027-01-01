// What the panel remembers besides the colour sets.
'use strict';

const KEY = 'bumau4.panel';

const DEFAULTS = Object.freeze({
    drafts: {},             // see drafts.js
    overlay: true,          // cover what cannot be replaced
    opacity: 60,            // of the overlays, %
    saveOnReplace: false,   // save the colours to the set when replacing
    targetCount: 24,        // how many common colours to match: 24 or 48
    target: null,           // the key of the one being matched
    apiToken: null          // for the shared colour profile on printop, see panel/net.js
});

function parsePreferences(text) {
    try { return { ...DEFAULTS, ...JSON.parse(text) }; } catch { return DEFAULTS; }
}

function loadPreferences(storage) {
    return parsePreferences(storage.getItem(KEY));
}

function savePreferences(storage, preferences) {
    storage.setItem(KEY, JSON.stringify(preferences));
}

// An opacity as typed: 1-100, or the usual one.
function parseOpacity(text) {
    return Math.max(1, Math.min(100, Math.round(parseFloat(text)) || DEFAULTS.opacity));
}

module.exports = { KEY, DEFAULTS, loadPreferences, savePreferences, parseOpacity };
