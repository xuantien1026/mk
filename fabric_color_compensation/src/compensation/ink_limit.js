// Keeping a computed colour printable.
'use strict';

const { MOST_INK, totalInk } = require('../color/cmyk');

const LEAST_INK = 1;   // %: less than this prints as stray dots

function printableInk(value) {
    return value < LEAST_INK ? 0 : Math.min(100, value);
}

// Lowers C, M and Y together so the total is at most MOST_INK; black stays.
function limitInk(cmyk) {
    const total = totalInk(cmyk), black = cmyk[3];
    if (total <= MOST_INK) return cmyk;
    const factor = (MOST_INK - black) / (total - black);
    return [...cmyk.slice(0, 3).map(v => v * factor), black];
}

function printableColor(cmyk) {
    return limitInk(cmyk.map(printableInk)).map(v => Math.round(v * 10) / 10);
}

module.exports = { printableInk, limitInk, printableColor };
