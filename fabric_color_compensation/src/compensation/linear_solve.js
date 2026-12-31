// Solving linear equations: Gauss-Jordan elimination on rows [...coefficients, ...right
// sides]. Nothing is changed in place.
'use strict';

// The row at or below `step` with the largest coefficient there (the most accurate pivot).
function pivotRow(rows, step) {
    return rows.reduce((best, row, i) => (i > step && Math.abs(row[step]) > Math.abs(rows[best][step]) ? i : best), step);
}

function swapRows(rows, a, b) {
    return rows.map((row, i) => (i === a ? rows[b] : i === b ? rows[a] : row));
}

// Takes away as much of the pivot row as makes the row's coefficient at `step` 0.
function eliminate(row, pivot, step) {
    const factor = row[step] / pivot[step];
    return row.map((v, i) => v - factor * pivot[i]);
}

function solveStep(rows, step) {
    const ordered = swapRows(rows, step, pivotRow(rows, step));
    return ordered.map((row, i) => (i === step ? row : eliminate(row, ordered[step], step)));
}

// x for coefficients * x = rightSides, where each right side is a row of values: one
// solution row per unknown.
function solveLinear(coefficients, rightSides) {
    const size = coefficients.length;
    const start = coefficients.map((row, i) => [...row, ...rightSides[i]]);
    const solved = start.reduce((rows, _, step) => solveStep(rows, step), start);
    return solved.map((row, i) => row.slice(size).map(v => v / row[i]));
}

module.exports = { pivotRow, swapRows, eliminate, solveLinear };
