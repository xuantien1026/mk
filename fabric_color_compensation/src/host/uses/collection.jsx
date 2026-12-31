// What reading a design finds.
//
//   uses       one record per place a colour is used, in reading order:
//                { kind: 'path', id, item, area, target, property, cmyk }
//                { kind: 'gradient', id, item, area, target, property, gradient }
//                { kind: 'appearance', id, item, area, property, cmyk }
//                { kind: 'text', id, item, area, property, characters: [{ index, cmyk }], length }
//                { kind: 'textGradient', ..., characters: [{ index, gradient }], length, geometry }
//              id numbers the items; property is 'fillColor' or 'strokeColor'; target is the
//              path that has it. Text is remembered by frame and position: a reference to a
//              character goes stale as soon as the text changes.
//   leftovers  the items whose colours cannot be replaced (images, patterns, symbols...):
//              [{ item, locked }], locked as it was when read
//   covered    how many more there are that have an overlay already
//   notCmyk    colours that are not CMYK
//   unread     items that could not be read

function makeCollection() {
    return { uses: [], leftovers: [], covered: 0, notCmyk: 0, unread: 0, gradients: {} };
}

// An item's adds come one after another, so it is only there already as the last one.
function addLeftover(found, item) {
    var last = found.leftovers[found.leftovers.length - 1];
    if (last && last.item === item) return;
    if (isCovered(item)) found.covered++; else found.leftovers.push({ item: item, locked: isOutOfReach(item) });
}

function countForeignStops(gradient) {
    var count = 0;
    for (var i = 0; i < gradient.stops.length; i++) if (!gradient.stops[i].cmyk) count++;
    return count;
}

// The gradient's data, read once for all the items that share it.
function noteGradient(found, gradient) {
    var read = readGradient(gradient), known = found.gradients[read.signature];
    if (known) return known;
    found.gradients[read.signature] = read;
    found.notCmyk += countForeignStops(read);
    return read;
}

// A fill or stroke colour as { cmyk } or { gradient }, or null when there is nothing to
// replace; what cannot be replaced is noted in `found`.
function readPaint(found, item, property, color) {
    if (!color || color.typename === 'NoColor') return null;
    if (color.typename === 'GradientColor') return { gradient: noteGradient(found, color.gradient) };
    if (color.typename === 'PatternColor') {
        if (property === 'fillColor') addLeftover(found, item);
        return null;
    }
    var cmyk = toCmyk(color);
    if (!cmyk) found.notCmyk++;
    return cmyk && { cmyk: cmyk };
}
