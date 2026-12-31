// The fabric colour for any design colour.
'use strict';

const { cmykKey, totalInk } = require('../color/cmyk');
const { inkDistance, fitCompensation } = require('./fit');
const { printableColor } = require('./ink_limit');

// Fewer matched colours than this say too little about the colours between them.
const LEAST_PAIRS = 12;
const SAME_COLOR = 1;   // %: a design colour this close on every ink is a matched one
const BLANK = 0.01;     // % ink in total

function canCompensateAll(pairs) {
    return pairs.length >= LEAST_PAIRS;
}

// The design colour moved as the fitted curve says.
function curveColor(curve, cmyk) {
    const pulls = curve.centers.map(center => -inkDistance(cmyk, center));
    return printableColor(cmyk.map((v, ink) => pulls.reduce((sum, pull, i) => sum + curve.weights[i][ink] * pull, v + curve.offset[ink])));
}

function isSameColor(a, b) {
    return a.every((v, i) => Math.abs(v - b[i]) <= SAME_COLOR);
}

// The fabric colour somebody matched for this colour, or null.
function matchedColor(pairs, cmyk) {
    const pair = pairs.find(([design]) => isSameColor(design, cmyk));
    return pair ? pair[1] : null;
}

// Blank stays blank, and a matched colour gives exactly what was matched. The others
// follow the curve, or stay as they are when there are too few pairs for one.
function compensate(cmyk, pairs, curve) {
    if (totalInk(cmyk) < BLANK) return [0, 0, 0, 0];
    return matchedColor(pairs, cmyk) || (canCompensateAll(pairs) ? curveColor(curve, cmyk) : cmyk);
}

// What to replace in a design with these colours: [{ from, to }], in whole percents,
// without the colours that stay the same.
function replacementsFor(colors, pairs) {
    const curve = fitCompensation(pairs);
    return colors.map(from => ({ from, to: compensate(from, pairs, curve).map(Math.round) }))
        .filter(({ from, to }) => cmykKey(from) !== cmykKey(to));
}

module.exports = { LEAST_PAIRS, canCompensateAll, curveColor, matchedColor, compensate, replacementsFor };
