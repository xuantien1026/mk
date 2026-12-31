// The user's selection, which reading text has to change for a moment.

// The selected items as a list of our own; empty while text is being edited.
function selectedItems(doc) {
    var selection = doc.selection, items = [];
    if (!selection || selection.typename === 'TextRange') return items;
    for (var i = 0; i < selection.length; i++) {
        if (selection[i].typename !== 'TextRange') items.push(selection[i]);
    }
    return items;
}

function restoreSelection(doc, items) {
    try {
        doc.selection = items.length ? items : null;
    } catch (e) {
        logStep('khong tra lai duoc vung chon: ' + e.message);
    }
}

// Selects just this item; false when it cannot be selected (locked or hidden).
function selectOnly(doc, item) {
    doc.selection = null;
    item.selected = true;
    return Boolean(doc.selection) && doc.selection.length === 1;
}
