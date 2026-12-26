// The page box for a finished layout: what was used, plus a margin, and the scale
// the page needs to be written at.
'use strict';

const { unionBounds, expandBounds, width, height } = require('../geometry/bounds');
const { elementBounds } = require('../elements/bounds');

// Acrobat and most viewers refuse pages longer than 200 in (14400 pt) per side
// unless the page sets a UserUnit.
const VIEWER_PAGE_LIMIT = 14400;
// What Illustrator writes for its Large Canvas documents (pages over 5.08 m).
const LARGE_PAGE_USER_UNIT = 10;

function usedBox(elements, margin = 0) {
    const used = unionBounds(elements.map(el => elementBounds(el)));
    if (!used) throw new Error('Nothing to crop to: the layout is empty');
    return expandBounds(used, margin);
}

function exceedsViewerLimit(box, limit = VIEWER_PAGE_LIMIT) {
    return width(box) > limit || height(box) > limit;
}

// The UserUnit (points per page unit) for a page `box`: 1 when it fits the viewer
// limit, otherwise Illustrator's 10.
function userUnitFor(box) {
    return exceedsViewerLimit(box) ? LARGE_PAGE_USER_UNIT : 1;
}

module.exports = { VIEWER_PAGE_LIMIT, LARGE_PAGE_USER_UNIT, usedBox, exceedsViewerLimit, userUnitFor };
