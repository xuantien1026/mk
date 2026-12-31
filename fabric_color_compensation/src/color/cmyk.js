// CMYK colours: arrays [c, m, y, k] in percent (0-100).
'use strict';

const INKS = Object.freeze(['C', 'M', 'Y', 'K']);

// How a colour is written and looked up: "0-86-56-0".
function cmykKey(cmyk) {
    return cmyk.join('-');
}

function inkChange(ink, change) {
    return `${ink} ${change > 0 ? '+' : '−'}${Math.abs(change)}`;
}

// What changes from one colour to another, for people: "C +5, K −10".
function describeChange(from, to) {
    const changes = INKS.map((ink, i) => [ink, Math.round(to[i] - from[i])]).filter(([, change]) => change !== 0);
    return changes.map(([ink, change]) => inkChange(ink, change)).join(', ') || 'không đổi';
}

module.exports = { INKS, cmykKey, describeChange };
