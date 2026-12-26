// The JSON written next to the output: what was made and where each part is.
'use strict';

const { toMm } = require('../../domain/units');
const { width, height } = require('../../geometry/bounds');
const { elementBounds } = require('../../elements/bounds');
const { findElements } = require('../../elements/walk');

const round2 = v => Math.round(v * 100) / 100;

// A box in millimetres, 0.01 mm precision: { left, top, width, height }.
function boxMm(b) {
    return { left: round2(toMm(b.left)), top: round2(toMm(b.top)), width: round2(toMm(width(b))), height: round2(toMm(height(b))) };
}

// Every part (a group carrying `info`) with its outline's box on the sheet.
function partsOf(tree) {
    return findElements(tree, el => el.info !== undefined)
        .map(({ element, outer }) => ({ name: element.name, ...element.info, outlineMm: boxMm(elementBounds(element, outer)) }));
}

// orderCode: the code on the labels ('' when none), which Step 2 prints again.
function manifestOf({ design, rap, sizes, variants, orderCode = '', tree, box, userUnit = 1 }) {
    return { design, rap, sizes, variants, orderCode, pageMm: boxMm(box), userUnit, instances: partsOf(tree) };
}

module.exports = { boxMm, partsOf, manifestOf };
