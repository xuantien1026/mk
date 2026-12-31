// Which colours a design has.

var NOTHING_SELECTED = 'Hãy dùng công cụ Selection (phím V) quét chọn thiết kế trước.';

// The CMYK values in a gradient; none when it was counted before.
function newGradientColors(gradient, seen) {
    var colors = [];
    if (seen[gradient.signature]) return colors;
    seen[gradient.signature] = true;
    for (var i = 0; i < gradient.stops.length; i++) if (gradient.stops[i].cmyk) colors.push(gradient.stops[i].cmyk);
    return colors;
}

function characterColors(characters, seen) {
    var colors = [];
    for (var i = 0; i < characters.length; i++) {
        var c = characters[i];
        colors = colors.concat(c.cmyk ? [c.cmyk] : newGradientColors(c.gradient, seen));
    }
    return colors;
}

function colorsOfUse(use, seen) {
    if (use.characters) return characterColors(use.characters, seen);
    return use.gradient ? newGradientColors(use.gradient, seen) : [use.cmyk];
}

// Counts a colour once per item, however often the item has it.
function countColor(counts, key, use) {
    var count = counts[key];
    if (!count) count = counts[key] = { key: key, items: 0, area: 0, lastItem: 0 };
    if (count.lastItem !== use.id) count.items++;
    count.lastItem = use.id;
    count.area += use.area;
}

function valuesOf(object) {
    var values = [];
    for (var key in object) values.push(object[key]);
    return values;
}

// Largest area first, then most items.
function byImportance(a, b) {
    return b.area - a.area || b.items - a.items;
}

// [{ key, items }], the most important colour first.
function summarizeColors(uses) {
    var counts = {}, seen = {}, summary = [];
    for (var i = 0; i < uses.length; i++) {
        var colors = colorsOfUse(uses[i], seen);
        for (var j = 0; j < colors.length; j++) countColor(counts, colorKey(colors[j]), uses[i]);
    }
    var sorted = valuesOf(counts).sort(byImportance);
    for (var k = 0; k < sorted.length; k++) summary.push({ key: sorted[k].key, items: sorted[k].items });
    return summary;
}

// { compensated, colors, leftovers, covered, notCmyk, unread }
function scanColors(wholeFile) {
    var doc = requireCmykDocument(), held = selectedItems(doc);
    startLog('nhat-ky-quet.txt', 'QUET ' + (wholeFile ? 'ca file' : 'vung chon'));
    try {
        var found = collectColorUses(doc, itemsToRead(doc, wholeFile, NOTHING_SELECTED));
        logStep('quet xong, ' + found.uses.length + ' cho');
        return {
            compensated: isCompensated(doc), colors: summarizeColors(found.uses), leftovers: found.leftovers.length,
            covered: found.covered, notCmyk: found.notCmyk, unread: found.unread
        };
    } finally {
        restoreSelection(doc, held);
    }
}
