// elements/element paint -> colour, width and painting operators.
'use strict';

const { op } = require('./format');

// The colour and width settings, written before the path.
function paintSetupOps(paint) {
    return [
        ...(paint.fill ? [op(paint.fill, 'k')] : []),
        ...(paint.stroke ? [op(paint.stroke, 'K'), op([paint.strokeWidth], 'w')] : [])
    ];
}

// The painting operator, written after the path: fill f, stroke S, both B, none n;
// "*" for even-odd filling.
function paintOperator(paint) {
    const star = paint.evenOdd ? '*' : '';
    if (paint.fill && paint.stroke) return 'B' + star;
    if (paint.fill) return 'f' + star;
    return paint.stroke ? 'S' : 'n';
}

module.exports = { paintSetupOps, paintOperator };
