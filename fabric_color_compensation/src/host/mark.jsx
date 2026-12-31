// The mark of a file whose every colour was compensated: a white swatch. Undo removes it
// together with the new colours.

var MARK_NAME = 'DA BU MAU';

function isCompensated(doc) {
    for (var i = 0; i < doc.swatches.length; i++) {
        if (doc.swatches[i].name.indexOf(MARK_NAME) === 0) return true;
    }
    return false;
}

function markCompensated(doc) {
    if (isCompensated(doc)) return;
    var swatch = doc.swatches.add();
    swatch.color = makeCmykColor([0, 0, 0, 0]);
    swatch.name = MARK_NAME;
}
