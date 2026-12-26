// Visiting every element of a tree, with the matrix that maps its parent's space to
// the root's (so elementBounds(el, outer) is its box in root space).
'use strict';

const { IDENTITY, compose } = require('../geometry/matrix');

// Calls visit(el, outer) for `root` and everything inside it, parents first.
function walkElements(root, visit, outer = IDENTITY) {
    visit(root, outer);
    const inner = compose(outer, root.matrix);
    for (const child of root.children ?? []) walkElements(child, visit, inner);
}

// [{ element, outer }] for every element `test` accepts, in drawing order.
function findElements(root, test) {
    const found = [];
    walkElements(root, (element, outer) => {
        if (test(element)) found.push({ element, outer });
    });
    return found;
}

module.exports = { walkElements, findElements };
