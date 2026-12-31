// Keeping the library between sessions, in the panel's localStorage. Sharing between
// machines is to be added here.
'use strict';

const { makeLibrary, currentSet } = require('./library');

const KEY = 'bumau4.library';
// Where data that cannot be read is put aside, so saving does not destroy it.
const DAMAGED_KEY = 'bumau4.library.damaged';
const VERSION = 1;

function isColorSet(set) {
    return typeof set?.name === 'string' && typeof set.entries === 'object' && set.entries !== null;
}

function isLibrary(data) {
    return data?.version === VERSION && Array.isArray(data.sets) && data.sets.every(isColorSet) && Boolean(currentSet(data));
}

// The library written in text, or null.
function parseLibrary(text) {
    try {
        const data = JSON.parse(text);
        return isLibrary(data) ? { current: data.current, sets: data.sets } : null;
    } catch {
        return null;
    }
}

// { library, damaged }: a new library the first time, or when the saved one cannot be read
// (damaged: true).
function loadLibrary(storage) {
    const text = storage.getItem(KEY);
    if (text === null) return { library: makeLibrary(), damaged: false };
    const library = parseLibrary(text);
    if (library) return { library, damaged: false };
    storage.setItem(DAMAGED_KEY, text);
    return { library: makeLibrary(), damaged: true };
}

function saveLibrary(storage, library) {
    storage.setItem(KEY, JSON.stringify({ version: VERSION, ...library }));
}

module.exports = { KEY, DAMAGED_KEY, parseLibrary, loadLibrary, saveLibrary };
