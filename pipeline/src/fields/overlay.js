// One order's fields over one part: the values drawn in the fields' own order, TEN
// squeezed to its size's limit (converted to the design's units through the part's
// fit). A warped field comes as one group to be bent once placed (warp_field.js).
'use strict';

const { FIELD } = require('../domain/names');
const { TEN_MAX_WIDTH } = require('../domain/fields');
const { drawField } = require('./draw_field');
const { warpedGroup } = require('./warp_field');

// A field's elements: its shapes, or one group of them carrying the field's warp.
function fieldElements(field, value, font, maxWidth) {
    const shapes = drawField(field, value, font, maxWidth);
    return field.warp && shapes.length ? [warpedGroup(shapes, field.layer, field.warp)] : shapes;
}

// partFields: { TEN, SO } (readFields, for this part's page). values: { TEN, SO }.
// fontOf(postScriptName) -> font. fit: the part's designFit matrix.
function fieldOverlay(partFields, values, fontOf, { size, fit }) {
    const tenLimit = Object.hasOwn(TEN_MAX_WIDTH, size) ? TEN_MAX_WIDTH[size] / Math.abs(fit[0]) : 0;
    return Object.values(partFields)
        .sort((a, b) => a.order - b.order)
        .flatMap(f => fieldElements(f, values[f.layer], fontOf(f.font), f.layer === FIELD.TEN ? tenLimit : 0));
}

// Map part name -> its page's fields ({} when none). design: readDesign's map;
// fieldsByPage: readFields'.
function fieldsOfParts(design, fieldsByPage) {
    return new Map([...design].map(([name, el]) => [name, fieldsByPage.get(el.source.pageIndex) ?? {}]));
}

module.exports = { fieldElements, fieldOverlay, fieldsOfParts };
