// Placing elements side by side (a row) or one under another (a column). Each returns
// a group whose top-left corner is at (0, 0); move it into place with moveTo.
'use strict';

const { width, height } = require('../geometry/bounds');
const { elementBounds } = require('../elements/bounds');
const { makeGroup } = require('../elements/element');
const { translate } = require('../elements/transform');
const { alignOffset } = require('./align');

// Bounds of an element that is about to be laid out; an empty one has none.
function layoutBounds(el) {
    const b = elementBounds(el);
    if (!b) throw new Error(`Cannot lay out an empty element${el.name ? ` "${el.name}"` : ''}`);
    return b;
}

function requireSome(elements, what) {
    if (elements.length === 0) throw new Error(`A ${what} needs at least one element`);
}

// Left to right, `spacing` apart; `align` (top, center, bottom) lines them up
// against the tallest.
function row(elements, { spacing = 0, align = 'top', name } = {}) {
    requireSome(elements, 'row');
    const boxes = elements.map(layoutBounds);
    const tallest = Math.max(...boxes.map(height));
    let x = 0;
    const children = elements.map((el, i) => {
        const b = boxes[i];
        const top = -alignOffset(height(b), tallest, align);
        const moved = translate(el, x - b.left, top - b.top);
        x += width(b) + spacing;
        return moved;
    });
    return makeGroup(children, name);
}

// Top to bottom, `spacing` apart; `align` (left, center, right) lines them up
// against the widest.
function column(elements, { spacing = 0, align = 'left', name } = {}) {
    requireSome(elements, 'column');
    const boxes = elements.map(layoutBounds);
    const widest = Math.max(...boxes.map(width));
    let y = 0;
    const children = elements.map((el, i) => {
        const b = boxes[i];
        const left = alignOffset(width(b), widest, align);
        const moved = translate(el, left - b.left, y - b.top);
        y -= height(b) + spacing;
        return moved;
    });
    return makeGroup(children, name);
}

module.exports = { layoutBounds, row, column };
