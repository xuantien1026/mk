// Text coloured in the Appearance panel: its characters keep their own, hidden colours.
// What it shows is only given as the document's current fill and stroke once selected.

var DEFAULT_PROPERTY = { fillColor: 'defaultFillColor', strokeColor: 'defaultStrokeColor' };
var DEFAULT_SWITCH = { fillColor: 'defaultFilled', strokeColor: 'defaultStroked' };
var CHARACTERS_COMPARED = 40;

// The selected item's fill or stroke, or null.
function shownCmyk(doc, property) {
    try {
        return doc[DEFAULT_SWITCH[property]] ? toCmyk(doc[DEFAULT_PROPERTY[property]]) : null;
    } catch (e) {
        return null;   // a selection with several colours has none to give
    }
}

function characterCmyk(range, property) {
    try { return toCmyk(range.characterAttributes[property]); } catch (e) { return null; }
}

// Whether one of the first characters has this colour.
function someCharacterHas(ranges, property, cmyk) {
    for (var i = 0; i < Math.min(ranges.length, CHARACTERS_COMPARED); i++) {
        var own = characterCmyk(ranges[i], property);
        if (own && sameCmyk(own, cmyk)) return true;
    }
    return false;
}

function isFromAppearance(ranges, property, cmyk) {
    return Boolean(cmyk) && !someCharacterHas(ranges, property, cmyk);
}

// { fillColor, strokeColor } as shown, when either is not from the characters; else null.
function appearancePaint(doc, frame) {
    var ranges = frame.textRanges;
    if (!ranges.length || !selectOnly(doc, frame)) return null;
    var shown = { fillColor: shownCmyk(doc, 'fillColor'), strokeColor: shownCmyk(doc, 'strokeColor') };
    var fromAppearance = isFromAppearance(ranges, 'fillColor', shown.fillColor) || isFromAppearance(ranges, 'strokeColor', shown.strokeColor);
    return fromAppearance ? shown : null;
}

function addAppearanceUse(found, leaf, property, cmyk) {
    if (cmyk) found.uses.push({ kind: 'appearance', id: leaf.id, item: leaf.item, area: 0, property: property, cmyk: cmyk });
}
