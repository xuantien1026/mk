// Which garment a design holds, from the part names it has (as nhay_size.jsx decides).
'use strict';

const { PART } = require('./names');

function garmentOf(partNames) {
    const has = n => partNames.includes(n);
    const hasShirt = has(PART.THAN_TRUOC) && has(PART.THAN_SAU);
    const hasSleeves = hasShirt && has(PART.TAY_TRAI) && has(PART.TAY_PHAI);
    const has4Pant = [PART.QUAN_TRAI1, PART.QUAN_TRAI2, PART.QUAN_PHAI1, PART.QUAN_PHAI2].every(has);
    const has2Pant = !has4Pant && has(PART.QUAN_TRAI) && has(PART.QUAN_PHAI);
    return { hasShirt, hasSleeves, has2Pant, has4Pant };
}

// The garment, or an error when the design has neither a shirt body nor pants.
function requireGarment(partNames) {
    const g = garmentOf(partNames);
    if (!g.hasShirt && !g.has2Pant && !g.has4Pant) {
        throw new Error('File thiết kế không có nhóm thân áo (THAN_TRUOC + THAN_SAU) lẫn nhóm quần '
            + '(QUAN_TRAI + QUAN_PHAI hoặc QUAN_TRAI1 + QUAN_TRAI2 + QUAN_PHAI1 + QUAN_PHAI2).');
    }
    return g;
}

module.exports = { garmentOf, requireGarment };
