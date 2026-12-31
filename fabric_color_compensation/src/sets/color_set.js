// A colour set: the fabric colours chosen for design colours, for one fabric, printer and
// temperature. A plain, immutable object; every change returns a new set.
//
//   { name, entries: { "0-100-100-0": { color, time, locked, history: [{ color, time }] } } }
//
// Entries are keyed by design colour. color is null once removed: the entry stays for its
// history, the colours chosen before, newest first. Times are in ms, as from Date.now().
'use strict';

const { cmykKey, parseKey } = require('../color/cmyk');

const LOCKED = 'Màu này đã khóa, không đổi được.';
const MOST_HISTORY = 5;
const HISTORY_SHOWN = 3;

function makeColorSet(name) {
    return { name, entries: {} };
}

const NO_ENTRY = Object.freeze({ color: null, time: 0, locked: false, history: Object.freeze([]) });

function entryOf(set, key) {
    return set.entries[key] || NO_ENTRY;
}

// The chosen fabric colour, or null.
function colorOf(set, key) {
    return entryOf(set, key).color;
}

function isLocked(set, key) {
    return entryOf(set, key).locked;
}

function withEntry(set, key, entry) {
    return { ...set, entries: { ...set.entries, [key]: entry } };
}

function sameColor(a, b) {
    return a === b || Boolean(a && b) && cmykKey(a) === cmykKey(b);
}

// The history once `entry` gets another colour: the one it had goes on top.
function nextHistory({ color, time, history }, next) {
    if (color === null || sameColor(color, next)) return history;
    return [{ color, time }, ...history].slice(0, MOST_HISTORY);
}

function changeEntry(set, key, color, locked, time) {
    const entry = entryOf(set, key);
    if (entry.locked) throw new Error(LOCKED);
    return withEntry(set, key, { color, time, locked, history: nextHistory(entry, color) });
}

// Chooses a fabric colour. Choosing the same one again changes nothing.
function setColor(set, key, color, time) {
    if (!isLocked(set, key) && sameColor(colorOf(set, key), color)) return set;
    return changeEntry(set, key, color, false, time);
}

function removeColor(set, key, time) {
    return setColor(set, key, null, time);
}

// Chooses a fabric colour and protects it from changes: it printed right.
function lockColor(set, key, color, time) {
    return changeEntry(set, key, color, true, time);
}

function unlockColor(set, key) {
    return withEntry(set, key, { ...entryOf(set, key), locked: false });
}

// Pairs are [design colour, fabric colour]. Locked colours stay: { set, kept } says how many.
function addPairs(set, pairs, time) {
    const changes = pairs.map(([design, fabric]) => [cmykKey(design), fabric]);
    const open = changes.filter(([key]) => !isLocked(set, key));
    return {
        set: open.reduce((next, [key, fabric]) => setColor(next, key, fabric, time), set),
        kept: changes.length - open.length
    };
}

// The design colours that have a fabric colour.
function chosenKeys(set) {
    return Object.keys(set.entries).filter(key => colorOf(set, key) !== null);
}

function pairsOf(set) {
    return chosenKeys(set).map(key => [parseKey(key), colorOf(set, key)]);
}

// The last few different colours chosen before the current one: [{ color, time }].
function previousColors(set, key) {
    const { color, history } = entryOf(set, key);
    const isNew = (h, i) => !sameColor(h.color, color) && history.findIndex(o => sameColor(o.color, h.color)) === i;
    return history.filter(isNew).slice(0, HISTORY_SHOWN);
}

module.exports = {
    LOCKED, makeColorSet, entryOf, colorOf, isLocked, setColor, removeColor, lockColor, unlockColor,
    addPairs, chosenKeys, pairsOf, previousColors
};
