// Which style of each position (TRUOC=TIM, TAY=BO, ...) to use.
'use strict';

const { discoverVariants } = require('../../domain/rap_names');

// The requested style, or the first one found (nhay_size.jsx's dialog default);
// null where the position has no styles.
function chooseStyle(position, styles, wanted) {
    if (wanted === undefined) return styles[0] ?? null;
    if (!styles.includes(wanted)) {
        throw new Error(`Kiểu ${position}=${wanted} không có trong file rập (có: ${styles.join(', ') || 'không có'})`);
    }
    return wanted;
}

// found: position -> styles; requested: position -> style.
function chooseVariants(found, requested) {
    for (const position of Object.keys(requested)) {
        if (!Object.hasOwn(found, position)) {
            throw new Error(`Không có vị trí "${position}" (có: ${Object.keys(found).join(', ')})`);
        }
    }
    return Object.fromEntries(Object.entries(found)
        .map(([position, styles]) => [position, chooseStyle(position, styles, requested[position])]));
}

// From the rập file's shape names. Illustrator's dialog lists styles topmost first,
// and the file lists art bottom to top, hence the reverse.
function variantsOf(shapeNames, requested = {}) {
    return chooseVariants(discoverVariants([...shapeNames].reverse()), requested);
}

module.exports = { chooseStyle, chooseVariants, variantsOf };
