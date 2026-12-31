// Replacing solid colours. context: { doc, map, unlocked, copies }.

function applyPath(context, change) {
    change.use.target[change.use.property] = makeCmykColor(change.to);
}

// As by hand: select the text and change the current fill or stroke. Illustrator can
// ignore that without an error, so it is checked.
function applyAppearance(context, change) {
    var doc = context.doc, property = DEFAULT_PROPERTY[change.use.property];
    if (!selectOnly(doc, change.use.item)) throw new Error('khong chon duoc');
    doc[property] = makeCmykColor(change.to);
    var shown = toCmyk(doc[property]);
    if (!shown || !sameCmyk(shown, change.to)) throw new Error('mau khong doi');
}

function allSameTarget(characters) {
    for (var i = 1; i < characters.length; i++) {
        if (colorKey(characters[i].to) !== colorKey(characters[0].to)) return false;
    }
    return true;
}

// Text that becomes one colour is changed in one go, otherwise character by character
// from the last, so the positions before it stay right.
function applyText(context, change) {
    var use = change.use, characters = change.characters;
    if (characters.length === use.length && allSameTarget(characters)) {
        use.item.textRange.characterAttributes[use.property] = makeCmykColor(characters[0].to);
        return;
    }
    for (var i = characters.length - 1; i >= 0; i--) {
        use.item.textRanges[characters[i].index].characterAttributes[use.property] = makeCmykColor(characters[i].to);
    }
}
