// The sets tab: choosing a set, its colours, and compensating a whole file with it.
'use strict';

const { cmykKey, parseKey } = require('../../color/cmyk');
const { searchKey } = require('../../chart/lookup');
const { LEAST_PAIRS, canCompensateAll } = require('../../compensation/compensate');
const { entryOf, colorOf, isLocked, updatedByOf, chosenKeys, pairsOf, previousColors } = require('../../sets/color_set');
const { setNames } = require('../../sets/library');
const { escapeHtml, swatch, linkButton, shortTime } = require('./html');

const MOST_ROWS = 200;
const CONFIRM = 'Bấm lần nữa để xóa';

function setOptionsHtml(library) {
    return setNames(library).map(name => `<option${name === library.current ? ' selected' : ''}>${escapeHtml(name)}</option>`).join('');
}

function deleteSetLabel(set, isConfirming) {
    return isConfirming ? `${CONFIRM} "${set.name}" (${chosenKeys(set).length} màu)` : 'Xóa bộ này';
}

// Enough of the token to tell it from another, never the token itself.
function tokenHint(token) {
    return `Đã lưu mã truy cập ••••${token.slice(-4)}`;
}

function removeTokenLabel(isConfirming) {
    return isConfirming ? 'Bấm lần nữa để xóa mã' : 'Xóa mã';
}

function countText(set) {
    const keys = chosenKeys(set);
    return `Màu trong bộ (${keys.length}, ${keys.filter(key => isLocked(set, key)).length} đã khóa)`;
}

// "khóa" finds the locked ones.
function matchesFilter(set, key, filter) {
    const text = `${key} ${cmykKey(colorOf(set, key))}${isLocked(set, key) ? ' khoa' : ''}`;
    return searchKey(text).includes(searchKey(filter));
}

// The set's colours that match, newest first.
function listedKeys(set, filter) {
    return chosenKeys(set).filter(key => matchesFilter(set, key, filter)).sort((a, b) => entryOf(set, b).time - entryOf(set, a).time);
}

function historyHtml(set, key) {
    const links = previousColors(set, key).map(({ color }) => linkButton(cmykKey(color), { action: 'restore', key, color: cmykKey(color) }));
    return links.length ? `<br>Lần trước: ${links.join(' ')}` : '';
}

function openActionsHtml(set, key, isConfirming) {
    const remove = linkButton(isConfirming ? CONFIRM : 'Xóa', { action: 'remove', key });
    return `${linkButton('Khóa màu', { action: 'lock', key })} ${remove}${historyHtml(set, key)}`;
}

// "(bộ chung, bởi Lan)" when the shared profile, not this machine, last set it.
function sharedByHtml(set, key) {
    const updatedBy = updatedByOf(set, key);
    return updatedBy ? ` (bộ chung, bởi ${escapeHtml(updatedBy)})` : '';
}

function colorRowHtml(set, key, confirming) {
    const color = colorOf(set, key), locked = isLocked(set, key);
    const actions = locked ? linkButton('Mở khóa', { action: 'unlock', key }) : openActionsHtml(set, key, confirming === key);
    return `<div class="row"><div class="pair">${swatch(parseKey(key))}${swatch(color)}</div>`
        + `<div>${key} thành <b>${cmykKey(color)}</b><br><small>${locked ? '<b>Đã khóa</b> ' : ''}`
        + `${shortTime(entryOf(set, key).time)}${sharedByHtml(set, key)}. ${actions}</small></div></div>`;
}

function colorListHtml(set, filter, confirming) {
    const rows = listedKeys(set, filter).slice(0, MOST_ROWS).map(key => colorRowHtml(set, key, confirming));
    if (rows.length) return rows.join('');
    return `<p>${filter.trim() ? 'Không tìm thấy.' : 'Chưa có màu nào. Chọn màu ở tab Màu thiết kế rồi bấm Lưu màu hoặc Khóa màu.'}</p>`;
}

function readinessText(set) {
    const { length } = pairsOf(set);
    return canCompensateAll(pairsOf(set)) ? `Đã so ${length} màu, dùng được.`
        : `Cần so ít nhất ${LEAST_PAIRS} màu ở mục So màu chung bên dưới (đang có ${length}). Thiết kế ít màu thì dùng tab Màu thiết kế.`;
}

module.exports = { setOptionsHtml, deleteSetLabel, tokenHint, removeTokenLabel, countText, listedKeys, colorListHtml, readinessText };
