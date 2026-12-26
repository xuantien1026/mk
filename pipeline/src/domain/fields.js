// The fields' rules from the Illustrator scripts (lib/print_pages.jsx).
'use strict';

const { mm } = require('./units');

// The widest a customer's name (TEN) may print, per size; wider names are squeezed
// horizontally. Sizes without an entry are not limited.
const TEN_MAX_WIDTH = Object.freeze({
    XS: mm(280), S: mm(295), M: mm(310), L: mm(325), XL: mm(340),
    '2XL': mm(355), '3XL': mm(370), '4XL': mm(385), '5XL': mm(400), '6XL': mm(415)
});

// A shirt's number (SO) may print at most the shirt's width (its front's cut outline)
// less this; a wider one is squeezed horizontally and reported. Pant numbers have no
// limit.
const SO_SHIRT_MARGIN = mm(200);

// What a female-form (NỮ) order adds to its parts' SIZE label.
const FEMALE_LABEL_SUFFIX = ' NU';

// A piece's SIZE label: the size, then the order code when Step 1 was given one
// ("S - MK2611-1"), then " NU" for a NỮ order (Step 2 appends it to the label).
function sizeLabelText(size, female = false, orderCode = '') {
    const base = orderCode ? `${size} - ${orderCode}` : size;
    return female ? base + FEMALE_LABEL_SUFFIX : base;
}

// Whether a Số value has anything but the digits 0-9 (a letter, a space, punctuation):
// number fonts and digit sets usually have only the digits. Blank is fine.
function hasNonDigit(number) {
    return /[^0-9]/.test(number);
}

module.exports = { TEN_MAX_WIDTH, SO_SHIRT_MARGIN, FEMALE_LABEL_SUFFIX, sizeLabelText, hasNonDigit };
