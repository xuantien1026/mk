// The four boxes a colour is typed in, as text: ['0', '86', '56', '0'].
'use strict';

const NUMBER = /^\d{1,3}([.,]\d+)?$/;
const NUMBER_SO_FAR = /^\d{1,3}([.,]\d*)?$/;

function toNumber(text) {
    return parseFloat(text.replace(',', '.'));
}

function isInk(text, pattern = NUMBER) {
    return pattern.test(text.trim()) && toNumber(text) <= 100;
}

function isBlank(boxes) {
    return boxes.every(text => !text.trim());
}

// A chart code ("DDTR3") can be typed in any of the boxes.
function isCode(text) {
    return /^[A-ZĐ]/i.test(text.trim());
}

// The colour in whole percents, or null while the boxes do not have one.
function readBoxes(boxes) {
    return boxes.every(text => isInk(text)) ? boxes.map(text => Math.round(toNumber(text))) : null;
}

function writeBoxes(cmyk) {
    return cmyk ? cmyk.map(String) : ['', '', '', ''];
}

// Boxes left with some empty: the empty ones are 0. null when there is something else.
function completeBoxes(boxes) {
    return readBoxes(boxes.map(text => (text.trim() ? text : '0')));
}

// What is wrong with the boxes: 'code', 'number' or null. typing: whether the user is still
// typing in them, when a code cannot be judged yet.
function boxProblem(boxes, typing) {
    const isFine = text => !text.trim() || isInk(text, NUMBER_SO_FAR) || typing && isCode(text);
    if (boxes.every(isFine)) return null;
    return boxes.some(isCode) ? 'code' : 'number';
}

module.exports = { isBlank, isCode, readBoxes, writeBoxes, completeBoxes, boxProblem };
