// Units. The pipeline works in PDF points; people (and the Illustrator scripts) think
// in millimetres.
'use strict';

const PT_PER_MM = 2.83465;   // as lib/config.jsx

function mm(n) {
    return n * PT_PER_MM;
}

function toMm(points) {
    return points / PT_PER_MM;
}

module.exports = { PT_PER_MM, mm, toMm };
