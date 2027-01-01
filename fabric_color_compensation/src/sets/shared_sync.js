// Turns a colour set into the shape the shared-profile API expects (see panel/net.js), and
// applies what it answers back onto a local set, through color_set.js's receiveColor — the
// one place that decides a locally locked entry never loses to an incoming one. See
// docs/fabric-color-shared-profile-plan.md (Phase 1) in the repo root.
'use strict';

const { cmykKey, parseKey } = require('../color/cmyk');
const { chosenKeys, colorOf, isLocked, receiveColor } = require('./color_set');

// What to push: every chosen colour, with whether it is locked.
function syncPayload(set) {
    return chosenKeys(set).map(key => (
        { design_key: key, fabric_key: cmykKey(colorOf(set, key)), locked: isLocked(set, key) }
    ));
}

// Applies the API's response — every entry the shared set has afterward, not just the ones
// this push touched — onto a local set.
function applySyncResult(set, response, time) {
    return response.entries.reduce((next, entry) => (
        receiveColor(next, entry.design_key, parseKey(entry.fabric_key), entry.locked, entry.updated_by, time)
    ), set);
}

module.exports = { syncPayload, applySyncResult };
