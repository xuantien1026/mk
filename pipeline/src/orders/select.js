// The choices nhap_ten_so.jsx asked in dialogs, given as flags instead: FORM (when the
// orders have NỮ rows) and Mẫu (when they mix several). A choice that is needed but
// missing, or that matches nothing, is an error listing what the orders have.
'use strict';

const { foldAscii } = require('./fold');
const { distinctVariants, filterByVariant, hasFemaleForm, filterByForm } = require('./filters');

const FORMS = Object.freeze({ nam: false, nu: true });   // folded flag -> female

// How a Mẫu value is shown to people: a blank one is "Trống".
function variantLabel(v) {
    return v === '' ? 'Trống' : v;
}

// The orders of the chosen FORM. Without NỮ rows every order is NAM and no choice
// is needed.
function selectForm(orders, form) {
    if (form === undefined) {
        if (hasFemaleForm(orders)) throw new Error('Lệnh in có form NỮ: hãy chọn --form NAM hoặc --form NU.');
        return orders;
    }
    const key = foldAscii(form);
    if (!Object.hasOwn(FORMS, key)) throw new Error(`Form "${form}" không hợp lệ (chọn NAM hoặc NU).`);
    return filterByForm(orders, FORMS[key]);
}

// The orders of the chosen Mẫu. With a single Mẫu (or none) no choice is needed.
// A blank Mẫu is chosen as "" or "Trống".
function selectVariant(orders, variant) {
    const found = distinctVariants(orders);
    if (variant === undefined) {
        if (found.length > 1) throw new Error(`Lệnh in có nhiều mẫu: hãy chọn --mau (có: ${found.map(variantLabel).join(', ')}).`);
        return orders;
    }
    const chosen = found.find(v => v === variant || variantLabel(v) === variant);
    if (chosen === undefined) throw new Error(`Không có mẫu "${variant}" trong lệnh in (có: ${found.map(variantLabel).join(', ')}).`);
    return filterByVariant(orders, chosen);
}

// FORM first, so the Mẫu choice only sees the chosen form's rows (as the jsx did).
// An error when nothing is left.
function selectOrders(orders, { form, variant } = {}) {
    if (orders.length === 0) throw new Error('Không tìm thấy dòng dữ liệu nào trong lệnh in.');
    const ofForm = selectForm(orders, form);
    if (ofForm.length === 0) throw new Error('Không có dòng dữ liệu nào cho form đã chọn.');
    return selectVariant(ofForm, variant);
}

module.exports = { variantLabel, selectForm, selectVariant, selectOrders };
