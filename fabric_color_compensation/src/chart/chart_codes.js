// The colours of the six numbered charts, A-F, in the order they are numbered: cell
// "A001" is CHART_CODES.A[0]. The charts are regular grids and ramps, so they are built
// from their levels instead of being listed.
'use strict';

const { INKS } = require('../color/cmyk');

const NO_INK = Object.freeze([0, 0, 0, 0]);
const MOST_INK = 300;   // %, all four inks together

function range(from, to, step) {
    return Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);
}

// A colour with the inks named in `inks` ("CM") set to value.
function withInks(cmyk, inks, value) {
    return cmyk.map((v, i) => (inks.includes(INKS[i]) ? value : v));
}

// Every mix of the levels ({ C: [0, 50], ... }); `order` has the slowest ink first.
function grid(order, levels) {
    return [...order].reduce((colors, ink) => colors.flatMap(c => levels[ink].map(v => withInks(c, ink, v))), [NO_INK]);
}

function ramp(inks, values) {
    return values.map(v => withInks(NO_INK, inks, v));
}

function totalInk(cmyk) {
    return cmyk.reduce((sum, v) => sum + v, 0);
}

const RAMPS = ['C', 'M', 'Y', 'K', 'CM', 'MY', 'CY', 'CMY'];
const BY_10 = range(0, 100, 10), BY_20 = range(0, 100, 20), BY_50 = range(0, 100, 50);
const BETWEEN_10 = range(5, 95, 10);
// Chart F's black ramp leaves out the levels chart E already has.
const BLACKS_OF_F = range(5, 95, 5).filter(v => ![20, 40, 60].includes(v));

const BLACKS = [[0, 0, 0, 100], [30, 0, 0, 100], [0, 30, 0, 100], [40, 30, 30, 100], [60, 40, 40, 100], [50, 50, 50, 80]];
const DARKS = [[70, 60, 60, 80], [100, 0, 0, 75], [0, 100, 0, 75], [0, 0, 100, 75], [100, 100, 0, 75], [0, 100, 100, 75], [100, 0, 100, 75], [75, 68, 67, 90]];

const CHART_CODES = Object.freeze({
    A: grid('MYC', { C: BY_20, M: BY_20, Y: BY_20 }),
    B: [
        ...grid('KYMC', { C: BY_50, M: BY_50, Y: BY_50, K: [25, 50] }),
        ...BLACKS, [60, 60, 60, 60], ...DARKS, [100, 70, 0, 60], [100, 90, 20, 40], [20, 100, 80, 30]
    ],
    C: RAMPS.flatMap(inks => ramp(inks, [5, 10, 15, 25, 30, 50, 70, 75, 90])),
    D: grid('YMC', { C: BY_10, M: BY_10, Y: BY_10 }),
    E: grid('KYMC', { C: BY_20, M: BY_20, Y: BY_20, K: [20, 40, 60] }).filter(c => totalInk(c) <= MOST_INK),
    F: [
        ...RAMPS.flatMap(inks => ramp(inks, inks === 'K' ? BLACKS_OF_F : BETWEEN_10)),
        ...BLACKS, ...DARKS, [100, 70, 0, 65], [100, 90, 20, 45], [20, 100, 80, 30]
    ]
});

// "A006", "D0011": the small charts (A-C) are numbered with 3 digits, the others with 4.
function chartCode(letter, index) {
    return letter + String(index + 1).padStart(letter > 'C' ? 4 : 3, '0');
}

// The colour a user typed as a code ("D0056", "d 56"), or null.
function parseChartCode(text) {
    const match = text.trim().toUpperCase().match(/^([A-F])\s*0*(\d{1,4})$/);
    return match && CHART_CODES[match[1]][match[2] - 1] || null;
}

module.exports = { CHART_CODES, range, withInks, grid, ramp, totalInk, chartCode, parseChartCode };
