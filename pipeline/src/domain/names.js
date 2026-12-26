// Names shared with the Illustrator scripts (lib/config.jsx, lib/names.jsx, nhay_size.jsx).
'use strict';

const SIZES = Object.freeze([
    '1 KID', '3 KID', '5 KID', '7 KID', '9 KID', '11 KID', '13 KID', '15 KID',
    'XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL', '6XL'
]);

// Design parts: one artboard + one top-level layer each, named exactly like this.
const PART = Object.freeze({
    THAN_TRUOC: 'THAN_TRUOC', THAN_SAU: 'THAN_SAU',
    TAY_TRAI: 'TAY_TRAI', TAY_PHAI: 'TAY_PHAI',
    QUAN_TRAI: 'QUAN_TRAI', QUAN_PHAI: 'QUAN_PHAI',
    QUAN_TRAI1: 'QUAN_TRAI1', QUAN_TRAI2: 'QUAN_TRAI2',
    QUAN_PHAI1: 'QUAN_PHAI1', QUAN_PHAI2: 'QUAN_PHAI2'
});

// Pre-drawn number sets carried over unscaled.
const SO_VECTOR = Object.freeze(['SO_AO', 'SO_QUAN']);

// Personalisation fields: top-level layers drawn over a part (the name and the number).
const FIELD = Object.freeze({ TEN: 'TEN', SO: 'SO' });

// Positions in the outline (rập) file's shape names: {size}_{position}[_{style}].
const POSITION = Object.freeze({
    BACK: 'SAU', FRONT: 'TRUOC', SLEEVE: 'TAY', PANT: 'QUAN', PANT1: 'QUAN1', PANT2: 'QUAN2'
});

module.exports = { SIZES, PART, SO_VECTOR, FIELD, POSITION };
