// The chart colours closest to a given one.
'use strict';

const { measured, lookDistance } = require('../color/distance');
const { PALETTE } = require('./palette');
const { CHART_CODES, chartCode } = require('./chart_codes');

const MEASURED_PALETTE = PALETTE.map(color => ({ color, look: measured(color.cmyk) }));

// The `count` palette colours that look most like cmyk, closest first.
function nearestPaletteColors(cmyk, count) {
    const look = measured(cmyk);
    return MEASURED_PALETTE
        .map(entry => ({ color: entry.color, distance: lookDistance(look, entry.look) }))
        .sort((a, b) => a.distance - b.distance)
        .slice(0, count)
        .map(entry => entry.color);
}

function squaredInkDistance(a, b) {
    return a.reduce((sum, v, i) => sum + (v - b[i]) ** 2, 0);
}

// The cell with the closest inks on the charts named in `letters` ("ABC"), the first one
// when several are as close: { code, exact }.
function nearestChartCode(cmyk, letters) {
    const cells = [...letters].flatMap(letter => CHART_CODES[letter]
        .map((color, i) => ({ code: chartCode(letter, i), distance: squaredInkDistance(color, cmyk) })));
    const best = cells.reduce((a, b) => (b.distance < a.distance ? b : a));
    return { code: best.code, exact: best.distance === 0 };
}

module.exports = { nearestPaletteColors, squaredInkDistance, nearestChartCode };
