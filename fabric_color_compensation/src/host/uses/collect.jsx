// Reading every colour use of a design: what both scanning and replacing start from.

// Calls visit(item) for everything that is not a group, inside groups too, except the
// panel's own overlays.
function eachLeaf(items, visit) {
    for (var i = 0; i < items.length; i++) {
        if (items[i].name === OVERLAY_NAME) continue;
        if (items[i].typename === 'GroupItem') eachLeaf(items[i].pageItems, visit); else visit(items[i]);
    }
}

function addLeftoverLeaf(found, leaf) {
    addLeftover(found, leaf.item);
}

// How each type of item is read; other types have no colours the panel knows.
function leafReader(typename) {
    switch (typename) {
        case 'PathItem': return addPathItem;
        case 'CompoundPathItem': return addCompoundPath;
        case 'TextFrame': return addTextFrame;
        case 'RasterItem': case 'PlacedItem': case 'SymbolItem': case 'MeshItem': case 'PluginItem': return addLeftoverLeaf;
        default: return null;
    }
}

function readLeaf(found, leaf, doc) {
    var read = leafReader(leaf.item.typename);
    try {
        if (read) read(found, leaf, doc);
    } catch (e) {
        found.unread++;
        logStep('khong doc duoc ' + leaf.item.typename + ': ' + e.message);
    }
}

// beforeText(frame) is called before a text frame is read. Reading text changes the
// selection: the caller restores it.
function collectColorUses(doc, items, beforeText) {
    var found = makeCollection(), id = 0;
    eachLeaf(items, function (item) {
        if (item.typename === 'TextFrame' && beforeText) beforeText(item);
        readLeaf(found, { id: ++id, item: item }, doc);
    });
    return found;
}
