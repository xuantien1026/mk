'use strict';
// A hand-written native-text snippet with the same layout as a real rập shape:
// an appearance copy (u ... U, suffixed id) then the real path (unsuffixed id).

const APPEARANCE = [
    'u',
    '*u',                       // a black ring around the square, painted even-odd
    '0 0 0 1 k',
    '-2 -2 m', '12 -2 L', '12 12 L', '-2 12 L', 'f',
    '0 0 m', '10 0 L', '10 10 L', '0 10 L', 'f',
    '*U',
    '1 0 0 0 K',                // a cyan stroke along the bottom edge
    '0.5 w',
    '0 0 m', '10 0 L', 'S',
    '0 0 m', '1 1 L', 'n',      // an unpainted helper path
    'U'
];

// A square path, `side` points, named `uid`.
function realSquare(uid, side = 10) {
    return ['%_0 0 m', `%_${side} 0 L`, `%_${side} ${side} L`, `%_0 ${side} L`, '%_f',
        '%_/ArtDictionary :', `%_/XMLUID : (${uid}) ; (AI10_ArtUID) ,`, '%_;'];
}

// A shape named `uid` (XML-escaped) with the appearance above.
function shapeWithAppearance(uid) {
    return [...APPEARANCE,
        '%_/ArtDictionary :', `%_/XMLUID : (${uid}_000000000000000000000001_) ; (AI10_ArtUID) ,`, '%_;',
        '%_', '0 0 Xd', '6 () XW', '%_76 As', '%_0 D',
        ...realSquare(uid)];
}

module.exports = { APPEARANCE, realSquare, shapeWithAppearance };
