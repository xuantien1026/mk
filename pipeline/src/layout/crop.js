// The page box for a finished layout: what was used, plus a margin.
'use strict';

const { unionBounds, expandBounds, width, height } = require('../geometry/bounds');
const { elementBounds } = require('../elements/bounds');

// Acrobat and most viewers refuse pages longer than 200 in (14400 pt) per side
// unless the page sets a UserUnit.
const VIEWER_PAGE_LIMIT = 14400;

function usedBox(elements, margin = 0) {
    const used = unionBounds(elements.map(el => elementBounds(el)));
    if (!used) throw new Error('Nothing to crop to: the layout is empty');
    return expandBounds(used, margin);
}

function exceedsViewerLimit(box, limit = VIEWER_PAGE_LIMIT) {
    return width(box) > limit || height(box) > limit;
}

module.exports = { VIEWER_PAGE_LIMIT, usedBox, exceedsViewerLimit };
