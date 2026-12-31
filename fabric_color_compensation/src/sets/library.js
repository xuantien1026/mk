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

function currentSet(library) {
    return library.sets.find(set => set.name === library.current);
}

function setNames(library) {
    return library.sets.map(set => set.name).sort((a, b) => a.localeCompare(b, 'vi'));
}

function selectSet(library, name) {
    return { ...library, current: name };
}

// The clean form of a new name, or an error when it is empty or one of `sets` has it.
function requireNewName(sets, name) {
    const clean = cleanSetName(name);
    if (!clean) throw new Error('Hãy đặt tên bộ màu.');
    if (sets.some(set => set.name.toLowerCase() === clean.toLowerCase())) throw new Error('Đã có bộ màu tên này.');
    return clean;
}

// Adds an empty set and starts using it.
function addSet(library, name) {
    const clean = requireNewName(library.sets, name);
    return { current: clean, sets: [...library.sets, makeColorSet(clean)] };
}

function otherSets(library) {
    return library.sets.filter(set => set.name !== library.current);
}

// Renames the set in use.
function renameSet(library, name) {
    const clean = requireNewName(otherSets(library), name);
    return { current: clean, sets: updateCurrentSet(library, set => ({ ...set, name: clean })).sets };
}

// Deletes the set in use and goes on with the first of the others.
function removeSet(library) {
    const sets = otherSets(library);
    if (!sets.length) throw new Error('Phải còn ít nhất một bộ màu.');
    return { current: setNames({ sets })[0], sets };
}

// The set in use, changed by change(set).
function updateCurrentSet(library, change) {
    return { ...library, sets: library.sets.map(set => (set.name === library.current ? change(set) : set)) };
}

module.exports = { FIRST_SET, makeLibrary, cleanSetName, currentSet, setNames, selectSet, addSet, renameSet, removeSet, updateCurrentSet };
