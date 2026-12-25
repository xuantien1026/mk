// Numbers as PDF content-stream text.
'use strict';

const DECIMALS = 6;

// A finite number, rounded to 6 decimals, without exponent, trailing zeros or "-0".
function num(n) {
    if (!Number.isFinite(n)) throw new Error(`Cannot write ${n} into a PDF`);
    const s = n.toFixed(DECIMALS).replace(/\.?0+$/, '');
    return s === '-0' ? '0' : s;
}

// Numbers followed by an operator: op([1, 2], 'm') -> "1 2 m".
function op(numbers, operator) {
    return [...numbers.map(num), operator].join(' ');
}

module.exports = { num, op };
