// nhay_size (size grading), composed from the primitives: for each size, every part
// of the design is stretched onto that size's rập shape, clipped, labelled and
// outlined; the parts are laid out in rows down the sheet and the page is cropped.
// No files are read or written here (see run.js).
'use strict';

const { makeGroup } = require('../../elements/element');
const { requireGarment } = require('../../domain/garment');
const { flowRows, SHEET } = require('../../layout/sheet');
const { usedBox, userUnitFor } = require('../../layout/crop');
const { variantsOf } = require('./variants');
const { requireShape, mirrorRapShape } = require('./rap_shapes');
const { sizeLabelText } = require('../../domain/fields');
const { buildPart } = require('./part');
const { sizeRows, soRows } = require('./rows');

// The rập shape a part spec of `size` is cut to, mirrored when the spec says so.
function specShape({ shapes, variants, rapName }, size, spec) {
    const shape = requireShape(shapes, size, spec.position, variants[spec.position], rapName);
    return spec.mirror ? mirrorRapShape(shape) : shape;
}

// The function rows.js calls to make a part of `size`. context.orderCode (optional)
// goes on the SIZE label after the size.
function partBuilder(context, size) {
    return spec => buildPart({
        design: context.design.get(spec.part),
        shape: specShape(context, size, spec),
        size, font: context.font, name: `${size}_${spec.label}`,
        label: sizeLabelText(size, false, context.orderCode)
    });
}

// design: part name -> placed element (readers/design); shapes: name -> rập shape
// (readers/rap); requested: position -> style; orderCode: printed after the size on
// every label, when given. Returns the page { tree, box,
// userUnit } (the used area plus the margin; UserUnit 10 past 14400 pt) and the
// variants used.
function nhaySize({ design, shapes, sizes, requested = {}, font, rapName = '', orderCode = '' }) {
    const garment = requireGarment([...design.keys()]);
    const variants = variantsOf(shapes.keys(), requested);
    const context = { design, shapes, variants, font, rapName, orderCode };
    const rows = [...sizes.flatMap(size => sizeRows(garment, partBuilder(context, size))), ...soRows(design)];
    const placed = flowRows(rows);
    const box = usedBox(placed, SHEET.margin);
    return { tree: makeGroup(placed), box, userUnit: userUnitFor(box), variants };
}

module.exports = { specShape, partBuilder, nhaySize };
