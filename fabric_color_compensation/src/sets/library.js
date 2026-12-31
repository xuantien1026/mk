// The colour sets on this machine and which one is in use: { current, sets }, where
// current is a set's name. Immutable, and never without a set.
'use strict';

const { makeColorSet } = require('./color_set');

const FIRST_SET = 'Mặc định';
const LONGEST_NAME = 60;

function makeLibrary() {
    return { current: FIRST_SET, sets: [makeColorSet(FIRST_SET)] };
}

// A name that can also name the set's backup file on Windows.
function cleanSetName(name) {
    return name.replace(/[\\/:*?"<>|\x00-\x1f]/g, ' ').replace(/\s+/g, ' ').trim()
        .slice(0, LONGEST_NAME).replace(/[. ]+$/, '');
}

function hasSet(library, name) {
    return library.sets.some(set => set.name.toLowerCase() === name.toLowerCase());
}

function currentSet(library) {
    return library.sets.find(set => set.name === library.current);
}

function setNames(library) {
    return library.sets.map(set => set.name).sort((a, b) => a.localeCompare(b, 'vi'));
}

function selectSet(library, name) {
    return { ...library, current: name };
}

// Adds an empty set and starts using it.
function addSet(library, name) {
    const clean = cleanSetName(name);
    if (!clean) throw new Error('Hãy đặt tên bộ màu.');
    if (hasSet(library, clean)) throw new Error('Đã có bộ màu tên này.');
    return { current: clean, sets: [...library.sets, makeColorSet(clean)] };
}

// The set in use, changed by change(set).
function updateCurrentSet(library, change) {
    return { ...library, sets: library.sets.map(set => (set.name === library.current ? change(set) : set)) };
}

module.exports = { FIRST_SET, makeLibrary, cleanSetName, currentSet, setNames, selectSet, addSet, updateCurrentSet };
