// What nhap_ten_so.jsx asked or warned about, as a command: a design with no number
// (SO) on a garment the order numbers stops the run before building, unless the
// person says it is intended; numbers squeezed to fit, or with characters other than
// 0-9, are listed after the run for staff to check, every one by sheet and part.
'use strict';

const { FIELD } = require('../../domain/names');
const { SO_SHIRT_MARGIN } = require('../../domain/fields');
const { toMm } = require('../../domain/units');
const { sheetName } = require('../../sheets/pages');
const { SHIRT, SLEEVES, pantSpecs } = require('../nhay_size/rows');

const KIND_LABEL = Object.freeze({ SHIRT: 'Áo', PANT: 'Quần' });

// The design parts of each kind the garment has: { SHIRT: [...], PANT: [...] }.
function partsByKind(garment) {
    const shirt = garment.hasShirt ? [...SHIRT, ...(garment.hasSleeves ? SLEEVES : [])] : [];
    return { SHIRT: shirt.map(s => s.part), PANT: pantSpecs(garment).map(s => s.part) };
}

// The garments whose numbers have nowhere to go: a kind with parts but no SO field on
// any of them, in the sizes that have numbered rows. fields: part name -> { TEN, SO };
// groups: size -> rows. Returns [{ kind, sizes }].
function missingNumbers(garment, fields, groups) {
    const sizes = [...groups].filter(([, rows]) => rows.some(r => r.number !== '')).map(([size]) => size);
    if (!sizes.length) return [];
    return Object.entries(partsByKind(garment))
        .filter(([, parts]) => parts.length && !parts.some(p => Object.hasOwn(fields.get(p) ?? {}, FIELD.SO)))
        .map(([kind]) => ({ kind, sizes }));
}

// An error naming the garments without a number, unless allowed (--allow-missing-so).
function checkNumbers(missing, allow) {
    if (!missing.length || allow) return;
    const list = missing.map(m => `${KIND_LABEL[m.kind]} (size ${m.sizes.join(', ')})`).join(', ');
    throw new Error(`Thiết kế thiếu yếu tố số (SO): lệnh in có số nhưng ${list} không có lớp ${FIELD.SO}, nên số sẽ không được in. `
        + `Nếu thiết kế bị thiếu, thêm chữ số vào lớp ${FIELD.SO} rồi chạy lại; nếu đúng ý muốn, chạy lại với --allow-missing-so.`);
}

// The placed parts carrying a note (squeezed / nonDigit), in sheet order:
// [{ sheet (its name), name ({size}_{n}_{side}), number }].
function notedParts(layout, note) {
    return layout.placements
        .filter(p => p.item.element.notes?.[note])
        .sort((a, b) => a.sheet - b.sheet)
        .map(({ sheet, item }) => ({ sheet: sheetName(sheet + 1, layout.sheets), name: `${item.size}_${item.n}_${item.side}`, number: item.order.number }));
}

// A warning listing every part, one per line; null when there is none.
function partsWarning(title, message, parts) {
    if (!parts.length) return null;
    return [`${title}: ${message}`, ...parts.map(p => `- Tấm ${p.sheet}: ${p.name} — số ${p.number}`)].join('\n');
}

// The warnings of a run, as text to print after it.
function runWarnings(layout) {
    const squeezed = notedParts(layout, 'squeezed'), nonDigit = notedParts(layout, 'nonDigit');
    return [
        partsWarning('Cảnh báo: số áo bị co ngang',
            `có ${squeezed.length} chi tiết có số áo rộng hơn chiều rộng áo trừ ${Math.round(toMm(SO_SHIRT_MARGIN) / 10)}cm, đã được co ngang cho vừa. Hãy kiểm tra lại:`, squeezed),
        partsWarning('Cảnh báo: số có ký tự không phải chữ số',
            `có ${nonDigit.length} chi tiết có SỐ chứa chữ cái hoặc ký tự khác ngoài 0–9, có thể bị sai font. Hãy kiểm tra và chỉnh lại thủ công:`, nonDigit)
    ].filter(Boolean);
}

module.exports = { KIND_LABEL, partsByKind, missingNumbers, checkNumbers, notedParts, partsWarning, runWarnings };
