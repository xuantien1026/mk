// The open document and the items a command works on.

function requireCmykDocument() {
    if (!app.documents.length) throw new Error('Hãy mở file thiết kế trước.');
    if (app.activeDocument.documentColorSpace !== DocumentColorSpace.CMYK) {
        throw new Error('File là RGB. Hãy đổi ở File > Document Color Mode > CMYK Color.');
    }
    return app.activeDocument;
}

// Adds the top items of every visible layer and sublayer to `items`, and returns it.
function visibleItems(layers, items) {
    for (var i = 0; i < layers.length; i++) {
        if (!layers[i].visible) continue;
        for (var j = 0; j < layers[i].pageItems.length; j++) items.push(layers[i].pageItems[j]);
        visibleItems(layers[i].layers, items);
    }
    return items;
}

// The whole file's items or the selected ones; an error with `noSelection` without any.
function itemsToRead(doc, wholeFile, noSelection) {
    if (wholeFile) return visibleItems(doc.layers, []);
    var items = selectedItems(doc);
    if (!items.length) throw new Error(noSelection);
    return items;
}
