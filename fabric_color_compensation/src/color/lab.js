// CIE L*a*b* (D65): a colour space where distances are close to what the eye sees.
'use strict';

// An sRGB channel (0-255) as an amount of light (0-1).
function linearLight(channel) {
    const v = channel / 255;
    return v > 0.04045 ? Math.pow((v + 0.055) / 1.055, 2.4) : v / 12.92;
}

function labCurve(t) {
    return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
}

function rgbToLab(rgb) {
    const [r, g, b] = rgb.map(linearLight);
    const x = labCurve((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505);
    const y = labCurve(0.2126 * r + 0.7152 * g + 0.0722 * b);
    const z = labCurve((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

function chroma([, a, b]) {
    return Math.hypot(a, b);
}

module.exports = { linearLight, labCurve, rgbToLab, chroma };
