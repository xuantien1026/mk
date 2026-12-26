// A digit set as Illustrator saves one: a PDF page whose SO_AO layer draws ten digits
// (digit d a 10 x 30 box at x = 20d, and a white stripe inside), and the native text
// naming each digit's group, on an artboard whose art box puts the page at
// (ART_LEFT, ART_BOTTOM).
'use strict';
const { designPdf } = require('./pdf_fixtures');
const N = require('./native_doc');
const { rectPath } = require('../../src/geometry/path');
const { makePaint, makeShape, makeGroup } = require('../../src/elements/element');

const BOARD = { left: 1000, top: 500, width: 200, height: 30 };   // artboardLines' art box: left - 100, 50 - top - height
const ART_LEFT = BOARD.left - 100, ART_BOTTOM = 50 - BOARD.top - BOARD.height;
const DIGITS = [...'0123456789'];

const digitBox = d => ({ left: 20 * Number(d), bottom: 0, right: 20 * Number(d) + 10, top: 30 });
const toArt = b => ({ left: b.left + ART_LEFT, bottom: b.bottom + ART_BOTTOM, right: b.right + ART_LEFT, top: b.top + ART_BOTTOM });

// The PDF content of the set: each digit's box in navy, a white stripe inside.
function setContent(digits = DIGITS) {
    return digits.map(d => `1 0.5 0 0.4 k ${20 * Number(d)} 0 10 30 re f 0 0 0 0 k ${20 * Number(d) + 4} 5 2 20 re f`).join('\n');
}

// The native text of the set: the layer with one named group per digit, and the board.
function setNative(names = DIGITS, extra = []) {
    const items = names.map(n => N.groupLines(n, N.rectLines(toArt(digitBox(n === 'x' ? '0' : n)))));
    return N.nativeText(N.layerLines('SO_AO', [...N.nameLines('SO_AO'), ...items, ...extra]), N.artboardLines([BOARD]));
}

async function setPdf(content = setContent()) {
    return designPdf([{ size: [BOARD.width, BOARD.height], layers: [['SO_AO', content]] }]);
}

// A digit set as elements, for tests that need one without reading a file: digit d a
// w x 30 box (w = 10, or 20 for "1"), filled.
function digitElements() {
    const fill = makePaint({ fill: [1, 0.5, 0, 0.4] });
    return new Map(DIGITS.map(d => [d, makeGroup([makeShape(rectPath({ left: 0, bottom: 0, right: d === '1' ? 20 : 10, top: 30 }), fill)], d)]));
}

module.exports = { BOARD, ART_LEFT, ART_BOTTOM, DIGITS, digitBox, toArt, setContent, setNative, setPdf, digitElements };
