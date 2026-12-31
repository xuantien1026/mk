// CMYK values [c, m, y, k] in percent, read from and written as Illustrator colours.

// A spot colour's process mix at its tint, or null.
function spotCmyk(color) {
    if (color.spot.colorType === ColorModel.REGISTRATION) return null;
    var full = toCmyk(color.spot.color), tint = color.tint / 100;
    return full && [full[0] * tint, full[1] * tint, full[2] * tint, full[3] * tint];
}

// The values of a solid colour, or null when it has none (RGB, a pattern, no colour).
function toCmyk(color) {
    if (!color) return null;
    if (color.typename === 'CMYKColor') return [color.cyan, color.magenta, color.yellow, color.black];
    if (color.typename === 'GrayColor') return [0, 0, 0, color.gray];
    if (color.typename === 'SpotColor') return spotCmyk(color);
    return null;
}

function makeCmykColor(cmyk) {
    var color = new CMYKColor();
    color.cyan = cmyk[0];
    color.magenta = cmyk[1];
    color.yellow = cmyk[2];
    color.black = cmyk[3];
    return color;
}

// How the panel names a colour: whole percents, "0-86-56-0".
function colorKey(cmyk) {
    return [Math.round(cmyk[0]), Math.round(cmyk[1]), Math.round(cmyk[2]), Math.round(cmyk[3])].join('-');
}

// Equal but for the rounding Illustrator does.
function sameCmyk(a, b) {
    for (var i = 0; i < 4; i++) if (Math.abs(a[i] - b[i]) >= 0.6) return false;
    return true;
}
