// Replacing colours in a design. It is one call, so that one Ctrl+Z undoes all of it.

var SELECTION_LOST = 'Vùng chọn đã mất. Hãy quét chọn lại thiết kế.';
var NOTHING_TO_REPLACE = 'Không tìm thấy màu nào trong danh sách để đổi.';

function replaceInItems(context, items, mark) {
    var found = collectColorUses(context.doc, items, function (frame) { unlockWithParents(frame, context.unlocked); });
    var changes = planChanges(context.map, found.uses);
    logStep('doc xong, can doi ' + changes.length + ' cho');
    if (!changes.length) throw new Error(NOTHING_TO_REPLACE);
    var applied = applyChanges(context, changes);
    if (mark) markCompensated(context.doc);
    return { items: applied.items, failed: applied.failed, leftovers: found.leftovers.length, notCmyk: found.notCmyk, unread: found.unread };
}

// replacements: [{ from, to }]. options: { wholeFile, mark }, mark for a file whose every
// colour is replaced. { items, failed, leftovers, notCmyk, unread }
function replaceColors(replacements, options) {
    var doc = requireCmykDocument(), held = selectedItems(doc);
    var context = { doc: doc, map: replacementMap(replacements), unlocked: [], copies: {} };
    startLog('nhat-ky-doi.txt', 'DOI MAU ' + (options.wholeFile ? 'ca file' : 'vung chon'));
    try {
        return replaceInItems(context, itemsToRead(doc, options.wholeFile, SELECTION_LOST), options.mark);
    } finally {
        restoreSelection(doc, held);
        relock(context.unlocked);
        logStep('KET THUC');
    }
}
