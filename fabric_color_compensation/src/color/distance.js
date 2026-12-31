// How different two colours look.
'use strict';

const { displayRgb } = require('./display_rgb');
const { rgbToLab, chroma } = require('./lab');

// How much the inks count beside the looks: enough to choose between colours that look
// the same on screen.
const INK_WEIGHT = 1 / 50;

// A colour with its Lab value, so it is worked out once per colour, not per comparison.
function measured(cmyk) {
    return { cmyk, lab: rgbToLab(displayRgb(cmyk)) };
}

// The square of the CIE94 difference between Lab colours, seen from the first one.
function cie94Squared(from, to) {
    const c = chroma(from), dL = from[0] - to[0], dC = c - chroma(to);
    const dH2 = Math.max(0, (from[1] - to[1]) ** 2 + (from[2] - to[2]) ** 2 - dC * dC);
    return dL * dL + (dC / (1 + 0.045 * c)) ** 2 + dH2 / (1 + 0.015 * c) ** 2;
}

function inkDifference(a, b) {
    return a.reduce((sum, v, i) => sum + Math.abs(b[i] - v), 0);
}

// Between two measured colours; only good for comparing with other distances.
function lookDistance(from, to) {
    return cie94Squared(from.lab, to.lab) + inkDifference(from.cmyk, to.cmyk) * INK_WEIGHT;
}

module.exports = { measured, cie94Squared, inkDifference, lookDistance };
