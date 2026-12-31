// Replacing the colours of gradients. The original is never changed, because artwork
// outside the selection may share it: the items get a copy.

function newStopColor(map, stop) {
    var cmyk = (stop.cmyk && newColor(map, stop.cmyk)) || stop.exact;
    return cmyk ? makeCmykColor(cmyk) : stop.color;
}

// A property some stops refuse; the gradient is still right enough without it.
function setOptional(object, property, value) {
    try { object[property] = value; } catch (e) { logStep('  gradient: ' + property + ' ' + e.message); }
}

// The last stop has no middle point.
function writeStop(target, stop, map, isLast) {
    target.rampPoint = stop.ramp;
    if (!isLast) setOptional(target, 'midPoint', stop.middle);
    setOptional(target, 'opacity', stop.opacity);
    target.color = newStopColor(map, stop);
}

function makeGradientCopy(doc, map, gradient) {
    var copy = doc.gradients.add(), count = gradient.stops.length;
    copy.type = gradient.type;
    while (copy.gradientStops.length < count) copy.gradientStops.add();
    for (var i = 0; i < count; i++) writeStop(copy.gradientStops[i], gradient.stops[i], map, i === count - 1);
    return copy;
}

// The gradient's copy with the new colours, made once.
function gradientCopy(context, gradient) {
    var copies = context.copies, signature = gradient.signature;
    if (!copies[signature]) copies[signature] = makeGradientCopy(context.doc, context.map, gradient);
    return copies[signature];
}

// Changes the gradient and keeps how it lies on the item.
function swapGradient(owner, property, copy) {
    var color = owner[property];
    color.gradient = copy;
    owner[property] = color;
}

function applyGradient(context, change) {
    swapGradient(change.use.target, change.use.property, gradientCopy(context, change.use.gradient));
}

function makeGradientColor(copy, geometry) {
    var color = new GradientColor();
    for (var i = 0; i < GEOMETRY.length; i++) {
        if (geometry[GEOMETRY[i]] !== undefined) setOptional(color, GEOMETRY[i], geometry[GEOMETRY[i]]);
    }
    color.gradient = copy;
    return color;
}

function hasGradient(owner, property, copy) {
    try {
        var color = owner[property];
        return color.typename === 'GradientColor' && color.gradient.name === copy.name;
    } catch (e) {
        return false;
    }
}

// Three ways to give a whole text frame a gradient, because each fails on some text.

// As by hand: select it and change the current fill or stroke.
function gradientThroughSelection(context, use, copy) {
    var doc = context.doc, property = DEFAULT_PROPERTY[use.property];
    if (!selectOnly(doc, use.item)) return false;
    if (doc[property].typename === 'GradientColor') swapGradient(doc, property, copy);
    else doc[property] = makeGradientColor(copy, use.geometry);
    return hasGradient(doc, property, copy);
}

function gradientOnCharacters(context, use, copy) {
    swapGradient(use.item.textRange.characterAttributes, use.property, copy);
    return hasGradient(use.item.textRange.characterAttributes, use.property, copy);
}

function newGradientOnCharacters(context, use, copy) {
    use.item.textRange.characterAttributes[use.property] = makeGradientColor(copy, use.geometry);
    return hasGradient(use.item.textRange.characterAttributes, use.property, copy);
}

function works(way, context, use, copy) {
    try {
        return way(context, use, copy);
    } catch (e) {
        logStep('  chu mau chuyen: ' + e.message);
        return false;
    }
}

function applyWholeTextGradient(context, use, copy) {
    unlockWithParents(use.item, context.unlocked);
    var ways = [gradientThroughSelection, gradientOnCharacters, newGradientOnCharacters];
    for (var i = 0; i < ways.length; i++) if (works(ways[i], context, use, copy)) return;
    throw new Error('chu mau chuyen khong doi');
}

function allSameGradient(characters) {
    for (var i = 1; i < characters.length; i++) {
        if (characters[i].gradient !== characters[0].gradient) return false;
    }
    return true;
}

function applyTextGradient(context, change) {
    var use = change.use, characters = change.characters;
    if (characters.length === use.length && allSameGradient(characters)) {
        applyWholeTextGradient(context, use, gradientCopy(context, characters[0].gradient));
        return;
    }
    for (var i = characters.length - 1; i >= 0; i--) {
        swapGradient(use.item.textRanges[characters[i].index].characterAttributes, use.property, gradientCopy(context, characters[i].gradient));
    }
}
