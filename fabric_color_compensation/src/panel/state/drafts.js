// Colours typed but not saved to the colour set yet, so that they are still there after a
// new scan: { "0-86-56-0": { color, time, set } }, with the set they were meant for.
'use strict';

function addDraft(drafts, key, color, set, time) {
    return { ...drafts, [key]: { color, time, set } };
}

function dropDrafts(drafts, keys) {
    return Object.fromEntries(Object.entries(drafts).filter(([key]) => !keys.includes(key)));
}

// The draft for a colour in this set when it is newer than `time`, or null.
function draftColor(drafts, key, set, time) {
    const draft = drafts[key];
    return draft && draft.set === set && draft.time > time ? draft.color : null;
}

function renameDraftSet(drafts, from, to) {
    return Object.fromEntries(Object.entries(drafts).map(([key, d]) => [key, d.set === from ? { ...d, set: to } : d]));
}

module.exports = { addDraft, dropDrafts, draftColor, renameDraftSet };
