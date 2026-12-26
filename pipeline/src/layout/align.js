// Where something of a given size sits inside a larger span.
'use strict';

// How far along the free space each alignment puts the item.
const FRACTION = Object.freeze({ left: 0, top: 0, center: 0.5, right: 1, bottom: 1 });

// Distance from the span's start (its left, or its top) to the item's start.
function alignOffset(size, span, align) {
    if (!(align in FRACTION)) throw new Error(`Unknown alignment "${align}"`);
    return (span - size) * FRACTION[align];
}

module.exports = { alignOffset };
