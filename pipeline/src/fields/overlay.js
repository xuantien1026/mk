// One order's fields over one part: the values drawn in the fields' own order, TEN
// squeezed to its size's limit and a shirt's SO to its own (both converted to the
// design's units through the part's fit). A warped field comes as one group to be bent
// once placed (warp_field.js).
'use strict';

const { FIELD } = require('../domain/names');
const { TEN_MAX_WIDTH } = require('../domain/fields');
const { drawField, isSqueezed } = require('./draw_field');
const { warpedGroup } = require('./warp_field');

// A field's elements: its shapes, or one group of them carrying the field's warp.
function fieldElements(field, value, font, maxWidth) {
    const shapes = drawField(field, value, font, maxWidth);
    return field.warp && shapes.length ? [warpedGroup(shapes, field.layer, field.warp)] : shapes;
}

// Each field's width limit in the design's units (0: none). soLimit: the number's, in
// print units (0 for a pant part).
function fieldLimits({ size, fit, soLimit = 0 }) {
    const toDesign = w => w / Math.abs(fit[0]);
    return {
        [FIELD.TEN]: Object.hasOwn(TEN_MAX_WIDTH, size) ? toDesign(TEN_MAX_WIDTH[size]) : 0,
        [FIELD.SO]: soLimit > 0 ? toDesign(soLimit) : 0
    };
}

// partFields: { TEN, SO } (readFields, for this part's page). values: { TEN, SO }.
// fontOf(postScriptName) -> font. limits: fieldLimits' options ({ size, fit (the part's
// designFit matrix), soLimit }). drawn: { layer: elements } drawn instead of a field's
// text (a number from a digit set), in the field's place in the drawing order.
function fieldOverlay(partFields, values, fontOf, limits, drawn = {}) {
    const max = fieldLimits(limits);
    return Object.values(partFields)
        .sort((a, b) => a.order - b.order)
        .flatMap(f => drawn[f.layer] ?? fieldElements(f, values[f.layer], fontOf(f.font), max[f.layer]));
}

// Whether the part's number is squeezed to its limit (to be reported).
function numberSqueezed(partFields, values, fontOf, limits) {
    const so = partFields[FIELD.SO], value = values[FIELD.SO];
    return Boolean(so && value) && isSqueezed(so, fontOf(so.font), String(value), fieldLimits(limits)[FIELD.SO]);
}

// Map part name -> its page's fields ({} when none). design: readDesign's map;
// fieldsByPage: readFields'.
function fieldsOfParts(design, fieldsByPage) {
    return new Map([...design].map(([name, el]) => [name, fieldsByPage.get(el.source.pageIndex) ?? {}]));
}

module.exports = { fieldElements, fieldLimits, fieldOverlay, numberSqueezed, fieldsOfParts };
