// The shape of any artwork as vector pieces, by Illustrator's Image Trace. Traced twice:
// on black for its light parts and on white for its dark ones, so neither is lost in the
// background.

var ON_WHITE = [0, 0, 0, 0], ON_BLACK = [0, 0, 0, 100];

function setOptions(object, options) {
    for (var name in options) object[name] = options[name];
}

// The two thresholds make the light and dark parts overlap a little, so no gap shows.
function setTracingOptions(options, dark) {
    setOptions(options, {
        tracingMode: TracingModeType.TRACINGMODEBLACKANDWHITE, threshold: dark ? 170 : 90,
        fills: true, strokes: false, ignoreWhite: false
    });
    try {
        setOptions(options, { pathFidelity: 90, cornerFidelity: 75, noiseFidelity: 4 });
    } catch (e) {
        logStep('  trace: ' + e.message);   // older versions have no fidelities
    }
}

// The tracing as paths. Illustrator may first have to draw it.
function expandTracing(tracing) {
    try {
        return tracing.expandTracing(false);
    } catch (e) {
        logStep('  trace can redraw: ' + e.message);
        app.redraw();
        return tracing.expandTracing(false);
    }
}

function tracedCmyk(color) {
    if (color.typename === 'RGBColor') return color.red > 127 ? ON_WHITE : ON_BLACK;
    return toCmyk(color);
}

// The path that has a piece's colour, or undefined.
function colorPath(piece) {
    return piece.typename === 'CompoundPathItem' ? piece.pathItems[0] : piece;
}

function isTone(piece, dark) {
    var path = colorPath(piece), cmyk = path && path.filled ? tracedCmyk(path.fillColor) : null;
    return Boolean(cmyk) && (cmyk[0] + cmyk[1] + cmyk[2] + cmyk[3] >= 50) === dark;
}

function isInside(inner, outer) {
    return inner[0] >= outer[0] && inner[1] <= outer[1] && inner[2] <= outer[2] && inner[3] >= outer[3];
}

// Adds the traced pieces that are the artwork to `pieces`: of the right tone, and not the
// picture's border.
function collectPieces(traced, dark, box, pieces) {
    if (traced.typename === 'GroupItem') {
        for (var i = 0; i < traced.pageItems.length; i++) collectPieces(traced.pageItems[i], dark, box, pieces);
    } else if (isTone(traced, dark) && isInside(traced.geometricBounds, box)) {
        pieces.push(traced);
    }
    return pieces;
}

function paintWhite(path) {
    path.filled = true;
    path.fillColor = makeCmykColor(ON_WHITE);
    path.stroked = false;
}

// Moves the pieces into `group`, white.
function movePieces(pieces, group) {
    for (var i = 0; i < pieces.length; i++) {
        paintWhite(colorPath(pieces[i]));
        pieces[i].move(group, ElementPlacement.PLACEATEND);
    }
}

function removeIfThere(item) {
    try { item.remove(); } catch (e) { logStep('  da mat: ' + e.message); }   // an emptied group goes by itself
}

// Traces the item's light or dark parts into `group`, and returns how many pieces.
function traceTone(doc, item, layer, dark, group) {
    var shot = pictureOnBackdrop(doc, item, layer, dark ? ON_WHITE : ON_BLACK), plugin = shot.picture.trace();
    setTracingOptions(plugin.tracing.tracingOptions, dark);
    var traced = expandTracing(plugin.tracing), pieces = collectPieces(traced, dark, growBox(shot.box, shot.margin / 2), []);
    movePieces(pieces, group);
    removeIfThere(traced);
    return pieces.length;
}
