// Deciding what to change, before anything changes: otherwise a new colour could be
// taken for an old one and be replaced again.
//
// map: { "0-86-56-0": [c, m, y, k] }, the new colour for each old one. A change is
// { use, to } or, for text, { use, characters: [{ index, to }] }.

function replacementMap(replacements) {
    var map = {};
    for (var i = 0; i < replacements.length; i++) map[colorKey(replacements[i].from)] = replacements[i].to;
    return map;
}

function newColor(map, cmyk) {
    return map[colorKey(cmyk)];
}

function gradientChanges(map, gradient) {
    for (var i = 0; i < gradient.stops.length; i++) {
        if (gradient.stops[i].cmyk && newColor(map, gradient.stops[i].cmyk)) return true;
    }
    return false;
}

function solidCharacterChanges(map, characters) {
    var changes = [];
    for (var i = 0; i < characters.length; i++) {
        var to = newColor(map, characters[i].cmyk);
        if (to) changes.push({ index: characters[i].index, to: to });
    }
    return changes;
}

function gradientCharacterChanges(map, characters) {
    var changes = [];
    for (var i = 0; i < characters.length; i++) if (gradientChanges(map, characters[i].gradient)) changes.push(characters[i]);
    return changes;
}

function textChange(use, characters) {
    return characters.length ? { use: use, characters: characters } : null;
}

// The change for one use, or null when its colours stay.
function changeFor(map, use) {
    switch (use.kind) {
        case 'text': return textChange(use, solidCharacterChanges(map, use.characters));
        case 'textGradient': return textChange(use, gradientCharacterChanges(map, use.characters));
        case 'gradient': return gradientChanges(map, use.gradient) ? { use: use } : null;
        default:
            var to = newColor(map, use.cmyk);
            return to ? { use: use, to: to } : null;
    }
}

function isGradientUse(use) {
    return use.kind === 'gradient' || use.kind === 'textGradient';
}

// Every change, solid colours before gradients.
function planChanges(map, uses) {
    var solid = [], gradients = [];
    for (var i = 0; i < uses.length; i++) {
        var change = changeFor(map, uses[i]);
        if (change) (isGradientUse(uses[i]) ? gradients : solid).push(change);
    }
    return solid.concat(gradients);
}
