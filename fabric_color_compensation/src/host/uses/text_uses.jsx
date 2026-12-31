// The colours of text.

var READ_TRIES = 5;

// A character's colour. Reading it touches the gradient too, which is what may fail.
function characterColor(range, property) {
    var color = range.characterAttributes[property];
    if (color && color.typename === 'GradientColor') String(color.gradient.gradientStops[0].color.typename);
    return color;
}

// Illustrator sometimes fails to give a gradient on text, and gives it a moment later.
function readCharacterColor(ranges, index, property) {
    for (var tries = 1; ; tries++) {
        try {
            return characterColor(ranges[index], property);
        } catch (e) {
            if (tries >= READ_TRIES) throw e;
            $.sleep(60);
        }
    }
}

function makeTextUse(kind, leaf, property, length) {
    return { kind: kind, id: leaf.id, item: leaf.item, area: 0, property: property, characters: [], length: length };
}

// The fill or the stroke of a whole frame: one use for its solid colours, and one for its
// gradients with the first one's geometry.
function addTextUse(found, leaf, ranges, property) {
    var solid = makeTextUse('text', leaf, property, ranges.length);
    var gradients = makeTextUse('textGradient', leaf, property, ranges.length);
    for (var i = 0; i < ranges.length; i++) {
        var color = readCharacterColor(ranges, i, property), paint = readPaint(found, leaf.item, property, color);
        if (!paint) continue;
        if (paint.cmyk) solid.characters.push({ index: i, cmyk: paint.cmyk });
        else gradients.characters.push({ index: i, gradient: paint.gradient });
        if (paint.gradient && !gradients.geometry) gradients.geometry = gradientGeometry(color);
    }
    if (solid.characters.length) found.uses.push(solid);
    if (gradients.characters.length) found.uses.push(gradients);
}

function addTextFrame(found, leaf, doc) {
    var shown = appearancePaint(doc, leaf.item);
    if (shown) {
        addAppearanceUse(found, leaf, 'fillColor', shown.fillColor);
        addAppearanceUse(found, leaf, 'strokeColor', shown.strokeColor);
        return;
    }
    addTextUse(found, leaf, leaf.item.textRanges, 'fillColor');
    addTextUse(found, leaf, leaf.item.textRanges, 'strokeColor');
}
