// Shape names in outline (rập) files: {size}_{position}[_{style}], e.g. "XL_TAY_BO".
//
// A size is written with its spaces as underscores, so kid sizes read "1_KID_SAU",
// "11_KID_QUAN1_THUONG". That is the only accepted spelling: names like "1_SAU" are
// not shapes and must be renamed in the rập file.
'use strict';

const { SIZES, POSITION } = require('./names');

const POSITIONS = Object.values(POSITION);

// How a size is written in shape names: "1 KID" -> "1_KID", "XL" -> "XL".
function sizePrefix(size) {
    return size.replaceAll(' ', '_');
}

// The rest of a name after "{prefix}_", split into position and style, or null.
function splitRest(rest) {
    const [position, ...style] = rest.split('_');
    if (!POSITIONS.includes(position)) return null;
    return { position, style: style.length ? style.join('_') : null };
}

// { size, position, style } for a shape name, or null if it is not one.
function parseShapeName(name) {
    for (const size of SIZES) {
        const prefix = sizePrefix(size) + '_';
        const parsed = name.startsWith(prefix) && splitRest(name.slice(prefix.length));
        if (parsed) return { size, ...parsed };
    }
    return null;
}

// The styles found per position, in the order the names are given. Names without a
// style ("L_SAU") add nothing, as in nhay_size.jsx's recordVariant.
function discoverVariants(names) {
    const variants = Object.fromEntries(POSITIONS.map(p => [p, []]));
    for (const parsed of names.map(parseShapeName)) {
        if (!parsed || parsed.style === null) continue;
        const list = variants[parsed.position];
        if (!list.includes(parsed.style)) list.push(parsed.style);
    }
    return variants;
}

// The name of a size's shape at a position, with or without a style.
function shapeName(size, position, style) {
    const tail = style ? `_${position}_${style}` : `_${position}`;
    return sizePrefix(size) + tail;
}

module.exports = { sizePrefix, parseShapeName, discoverVariants, shapeName };
