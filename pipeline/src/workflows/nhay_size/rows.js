// Which parts each size has and how they sit in rows, as in nhay_size.jsx.
'use strict';

const { PART, POSITION, SO_VECTOR } = require('../../domain/names');
const { row, column } = require('../../layout/stack');
const { SHEET } = require('../../layout/sheet');

// A part of the garment: the design part, the rập position it is cut to, the
// suffix of its instance name, and whether it uses the mirrored shape.
const spec = (part, position, label, mirror = false) => Object.freeze({ part, position, label, mirror });

const SHIRT = Object.freeze([
    spec(PART.THAN_TRUOC, POSITION.FRONT, 'FRONT'),
    spec(PART.THAN_SAU, POSITION.BACK, 'BACK')
]);
const SLEEVES = Object.freeze([
    spec(PART.TAY_TRAI, POSITION.SLEEVE, 'LEFT_SLEEVE'),
    spec(PART.TAY_PHAI, POSITION.SLEEVE, 'RIGHT_SLEEVE', true)
]);
const PANTS_2 = Object.freeze([
    spec(PART.QUAN_TRAI, POSITION.PANT, 'LEFT_PANT'),
    spec(PART.QUAN_PHAI, POSITION.PANT, 'RIGHT_PANT', true)
]);
// The right leg's pieces cross over: mirrored QUAN2 is QUAN_PHAI1, mirrored QUAN1 is QUAN_PHAI2.
const PANTS_4 = Object.freeze([
    spec(PART.QUAN_TRAI1, POSITION.PANT1, 'LEFT_PANT_1'),
    spec(PART.QUAN_TRAI2, POSITION.PANT2, 'LEFT_PANT_2'),
    spec(PART.QUAN_PHAI1, POSITION.PANT2, 'RIGHT_PANT_1', true),
    spec(PART.QUAN_PHAI2, POSITION.PANT1, 'RIGHT_PANT_2', true)
]);

function pantSpecs(garment) {
    if (garment.has4Pant) return PANTS_4;
    return garment.has2Pant ? PANTS_2 : [];
}

// Front, back, then the two sleeves stacked; centred on each other.
function shirtRow(garment, build) {
    const body = SHIRT.map(build);
    const sleeves = garment.hasSleeves ? [column(SLEEVES.map(build), { spacing: SHEET.spacing, align: 'center' })] : [];
    return row([...body, ...sleeves], { spacing: SHEET.spacing, align: 'center' });
}

// The rows of one size. build(spec) makes a part's element.
function sizeRows(garment, build) {
    const rows = [];
    if (garment.hasShirt) rows.push({ element: shirtRow(garment, build), align: 'center' });
    const pants = pantSpecs(garment);
    if (pants.length) {
        rows.push({ element: row(pants.map(build), { spacing: SHEET.spacing, align: 'bottom' }), align: 'center' });
    }
    return rows;
}

// The pre-drawn number sets, unscaled, a row each at the column's left.
function soRows(design) {
    return SO_VECTOR.filter(n => design.has(n)).map(n => ({ element: design.get(n), align: 'left' }));
}

module.exports = { SHIRT, SLEEVES, PANTS_2, PANTS_4, pantSpecs, shirtRow, sizeRows, soRows };
