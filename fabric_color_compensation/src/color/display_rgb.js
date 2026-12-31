// CMYK colours as Illustrator shows them on screen, closely enough to compare by eye.
// display_rgb.json holds the RGB for every mix of 0, 25, 50, 75 and 100% ink: a row per
// C, M, Y (Y changing fastest) with a column per K. Colours in between are interpolated.
'use strict';

const TABLE = require('./display_rgb.json');

const STEP = 25;    // % ink between two table entries
const LEVELS = 5;   // entries per ink

function hexToRgb(hex) {
    return [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16));
}

const GRID = TABLE.flat().map(hexToRgb);

function gridRgb(levels) {
    return GRID[levels.reduce((index, level) => index * LEVELS + level, 0)];
}

// The table entry below an ink's value, and how far the value is towards the next one.
function gridPosition(value) {
    const level = Math.min(LEVELS - 2, Math.floor(value / STEP));
    return { level, fraction: value / STEP - level };
}

// One of the 16 table entries around a colour, with its share in the colour. Bit i of
// `corner` says whether ink i is taken from the entry above.
function cornerOf(positions, corner) {
    const above = positions.map((_, i) => corner >> i & 1);
    return {
        weight: positions.reduce((w, { fraction }, i) => w * (above[i] ? fraction : 1 - fraction), 1),
        rgb: gridRgb(positions.map(({ level }, i) => level + above[i]))
    };
}

// [r, g, b], 0-255.
function displayRgb(cmyk) {
    const positions = cmyk.map(gridPosition);
    const corners = Array.from({ length: 16 }, (_, corner) => cornerOf(positions, corner));
    return [0, 1, 2].map(i => Math.round(corners.reduce((sum, { weight, rgb }) => sum + weight * rgb[i], 0)));
}

function cssColor(cmyk) {
    return `rgb(${displayRgb(cmyk)})`;
}

module.exports = { displayRgb, cssColor };
