// The design tab: a row per colour found, and the summary under them.
'use strict';

const { INKS, cmykKey, describeChange } = require('../../color/cmyk');
const { entryOf } = require('../../sets/color_set');
const { isBlank, boxProblem } = require('../state/boxes');
const { rowColor, isRowLocked, isSaved, rowChanges, unsavedRows, hasUnfinished } = require('../state/design_colors');
const { escapeHtml, swatch, linkButton, shortTime } = require('./html');

const PEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 21l1.5-4.5L14 7l3 3-9.5 9.5L3 21zM12.5 5.5l6 6M15 6l2.2-2.2a2.1 2.1 0 013 3L18 9"/></svg>';
const PROBLEMS = { code: 'Không có mã này trên bảng.', number: 'Mỗi ô từ 0 đến 100.' };

function setBarHtml(set) {
    return `<b>${escapeHtml(set.name)}</b> ${linkButton('Đổi bộ', { action: 'sets' })}`;
}

function boxHtml(ink, i, key) {
    return `<label><span>${ink}</span><input data-box="${i}" aria-label="${ink} mới cho màu ${key}" autocomplete="off" spellcheck="false" maxlength="8"></label>`;
}

// The part of a row that stays while it is edited; rowView has the rest.
function rowHtml(row, i) {
    return `<div class="row" data-row="${i}"><div class="pair">${swatch(row.cmyk)}<i class="new"></i></div>`
        + `<div><b>${row.key}</b> <small class="status"></small><div class="actions"></div>`
        + `<div class="boxes">${INKS.map((ink, n) => boxHtml(ink, n, row.key)).join('')}`
        + `<button type="button" class="pen" tabindex="-1" title="Hút màu trong file" aria-label="Hút màu trong file cho ${row.key}">${PEN}</button></div></div></div>`;
}

function rowsHtml(rows) {
    return rows.map(rowHtml).join('');
}

function colorStatus(row, color) {
    return cmykKey(color) === row.key ? 'Giữ nguyên' : `Đổi: ${describeChange(row.cmyk, color)}`;
}

function rowStatusHtml(row, problem) {
    if (row.earlier && isBlank(row.boxes)) return `Có thể đã bù rồi. ${linkButton(`Vẫn dùng ${cmykKey(row.earlier)}`, { action: 'earlier' })}`;
    if (problem) return PROBLEMS[problem];
    const color = rowColor(row);
    return color ? colorStatus(row, color) : `${row.items} hình`;
}

function lockedActionsHtml(row) {
    return `<b>Đã khóa.</b> ${linkButton(isBlank(row.boxes) ? 'Dùng màu đã khóa' : 'Không đổi trong file này', { action: 'skip' })} ${linkButton('Mở khóa', { action: 'unlock' })}`;
}

function savedNote(row, set) {
    if (isSaved(row, set)) return `Chọn ${shortTime(entryOf(set, row.key).time)}. `;
    return entryOf(set, row.key).color && rowColor(row) ? 'Chưa lưu. ' : '';
}

function rowActionsHtml(row, set) {
    if (row.done) return '';
    if (isRowLocked(row, set)) return lockedActionsHtml(row);
    const lock = rowColor(row) ? ` ${linkButton('Khóa màu', { action: 'lock' })}` : '';
    return savedNote(row, set) + linkButton('Chọn trong bảng mẫu', { action: 'palette' }) + lock;
}

// The changing part of a row. typing: whether the user is typing in it.
function rowView(row, set, typing) {
    const problem = boxProblem(row.boxes, typing);
    return {
        hasProblem: problem !== null, color: rowColor(row) || row.cmyk, isLocked: isRowLocked(row, set),
        status: rowStatusHtml(row, problem), actions: rowActionsHtml(row, set)
    };
}

function changeSummary(state, set) {
    const count = rowChanges(state.rows).length, unsaved = unsavedRows(state.rows, set).length;
    const note = count && unsaved && !state.preferences.saveOnReplace ? ' Bù màu lần này không lưu.' : '';
    return `Sẽ đổi ${count} / ${state.rows.length} màu. Để trống thì giữ nguyên.${note}`;
}

function summaryText(state, set) {
    if (state.pickNote) return state.pickNote;
    if (state.picking) return 'Đang hút màu: bấm vào màu cần lấy trong file. Bấm lại cây bút để hủy.';
    return hasUnfinished(state.rows) ? 'Có màu chưa nhập đủ 4 ô C M Y K.' : changeSummary(state, set);
}

// The controls under the rows.
function controlsView(state, set) {
    const { rows, leftovers, preferences } = state, unsaved = unsavedRows(rows, set).length;
    const isWaiting = state.busy || Boolean(state.picking) || hasUnfinished(rows);
    const hasWork = rowChanges(rows).length > 0 || leftovers > 0 && preferences.overlay;
    return {
        isShown: rows.length > 0 || leftovers > 0, summary: summaryText(state, set),
        canClear: rows.some(row => !isBlank(row.boxes)), canReplace: hasWork && !isWaiting,
        canSave: unsaved > 0 && !isWaiting, saveLabel: unsaved ? `Lưu ${unsaved} màu` : 'Lưu màu',
        overlayLabel: `Phủ trắng Overlay lên ${leftovers} chi tiết không đổi màu được (ảnh, pattern, symbol…)`
    };
}

module.exports = { setBarHtml, rowsHtml, rowView, controlsView };
