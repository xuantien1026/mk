// The fields' rules from the Illustrator scripts (lib/print_pages.jsx).
'use strict';

const { mm } = require('./units');

// The widest a customer's name (TEN) may print, per size; wider names are squeezed
// horizontally. Sizes without an entry are not limited.
const TEN_MAX_WIDTH = Object.freeze({
    XS: mm(280), S: mm(295), M: mm(310), L: mm(325), XL: mm(340),
    '2XL': mm(355), '3XL': mm(370), '4XL': mm(385), '5XL': mm(400), '6XL': mm(415)
});

// What a female-form (NỮ) order adds to its parts' SIZE label.
const FEMALE_LABEL_SUFFIX = ' NU';

function sizeLabelText(size, female) {
    return female ? size + FEMALE_LABEL_SUFFIX : size;
}

module.exports = { TEN_MAX_WIDTH, FEMALE_LABEL_SUFFIX, sizeLabelText };
