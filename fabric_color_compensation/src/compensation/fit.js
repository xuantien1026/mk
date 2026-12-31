// A smooth compensation for every colour, from the matched ones. It is a spline: each
// matched colour pulls the colours around it by its weight, plus an offset for all:
//   shift(colour) = offset + sum of weight[i] * -distance(colour, center[i])
//
// Pairs are [design colour, fabric colour].
'use strict';

const { solveLinear } = require('./linear_solve');

// Blank fabric stays blank.
const WHITE_PAIR = Object.freeze([[0, 0, 0, 0], [0, 0, 0, 0]]);
// How freely the curve may miss a matched colour to stay smooth.
const SMOOTHING = 1;

function inkDistance(a, b) {
    return Math.hypot(...a.map((v, i) => v - b[i]));
}

function shiftOf([design, fabric]) {
    return fabric.map((v, i) => v - design[i]);
}

// One equation per center (the curve's shift there is the matched one), and a last one:
// the weights add up to 0.
function coefficients(centers) {
    const rows = centers.map((p, i) => [...centers.map((q, j) => (i === j ? SMOOTHING : 0) - inkDistance(p, q)), 1]);
    return [...rows, [...centers.map(() => 1), 0]];
}

// { centers, weights, offset }
function fitCompensation(pairs) {
    const anchored = [WHITE_PAIR, ...pairs];
    const centers = anchored.map(([design]) => design);
    const solution = solveLinear(coefficients(centers), [...anchored.map(shiftOf), [0, 0, 0, 0]]);
    return { centers, weights: solution.slice(0, -1), offset: solution[centers.length] };
}

module.exports = { inkDistance, shiftOf, coefficients, fitCompensation };
