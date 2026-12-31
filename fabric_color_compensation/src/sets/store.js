// Keeping the library between sessions, in files. Sharing between machines is to be added
// here.
//
// files: { getItem(name), setItem(name, text) }, which throw when they fail; getItem gives
// null for a file that is not there.
'use strict';

const { makeLibrary, currentSet } = require('./library');

const NAME = 'bo-mau';
const PREVIOUS = 'bo-mau.truoc';   // the library before the last change
const DAMAGED = 'bo-mau.hong';     // one that could not be read, put aside
const OLD_KEY = 'bumau4.library';  // where the first betas kept it, in the panel's localStorage
const VERSION = 1;
const CHANGED_ELSEWHERE = 'Bộ màu vừa được đổi ở một cửa sổ Illustrator khác nên chưa lưu. Hãy bấm Tải lại app rồi làm lại.';

function isColorSet(set) {
    return typeof set?.name === 'string' && typeof set.entries === 'object' && set.entries !== null;
}

function isLibrary(data) {
    return data?.version === VERSION && Array.isArray(data.sets) && data.sets.every(isColorSet) && Boolean(currentSet(data));
}

// The library written in text, or null; also for no text.
function parseLibrary(text) {
    try {
        const data = JSON.parse(text);
        return isLibrary(data) ? { current: data.current, sets: data.sets } : null;
    } catch {
        return null;
    }
}

function writeLibrary(library) {
    return JSON.stringify({ version: VERSION, ...library }, null, 2);
}

// The library to use when the file has none: the previous one, that of an early beta, or a
// new one. condition: 'recovered' or 'lost' when there was a file.
function replacementLibrary(files, old, wasThere) {
    const previous = parseLibrary(files.getItem(PREVIOUS));
    if (previous) return { library: previous, condition: 'recovered' };
    return { library: parseLibrary(old.getItem(OLD_KEY)) || makeLibrary(), condition: wasThere ? 'lost' : 'fine' };
}

// { library, condition }, for a file with this text.
function loadLibrary(files, old, text) {
    const library = parseLibrary(text);
    if (library) return { library, condition: 'fine' };
    if (text !== null) files.setItem(DAMAGED, text);
    return replacementLibrary(files, old, text !== null);
}

// Keeps what the file has as the previous library, unless it is damaged.
function keepPrevious(files, text) {
    if (parseLibrary(text)) files.setItem(PREVIOUS, text);
}

// Opens the library: { library, condition, save(library) }. The file is there from the
// start, so a folder that cannot be written is known before there are colours to lose.
function openStore(files, old) {
    let known = files.getItem(NAME);   // what the file has, as far as this panel knows
    const { library, condition } = loadLibrary(files, old, known);
    const save = changed => {
        const saved = files.getItem(NAME), text = writeLibrary(changed);
        if (saved !== known) throw new Error(CHANGED_ELSEWHERE);
        keepPrevious(files, saved);
        files.setItem(NAME, text);
        known = text;
    };
    if (!parseLibrary(known)) save(library);
    return { library, condition, save };
}

module.exports = { NAME, PREVIOUS, DAMAGED, OLD_KEY, CHANGED_ELSEWHERE, parseLibrary, writeLibrary, openStore };
