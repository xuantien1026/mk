'use strict';
// Reads a whole real rập file when it is present (file_rap/ is not in git).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { assertClose } = require('../helpers/approx');
const { pathBounds } = require('../../src/geometry/path');
const { loadPdf } = require('../../src/readers/pdf');
const { readNativeText } = require('../../src/readers/ai_private');
const { readRapShapes } = require('../../src/readers/rap');
const { parseShapeName } = require('../../src/domain/rap_names');

const expected = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'rap-bong-da-nam.expected.json'), 'utf8'));
const file = path.join(__dirname, '..', '..', '..', 'file_rap', expected.file);
const present = fs.existsSync(file);

test('a whole real rập file: every shape, bounds as Illustrator shows them', { skip: !present && 'file_rap file not present' }, async () => {
    const shapes = readRapShapes(readNativeText(await loadPdf(fs.readFileSync(file))));
    assert.equal(shapes.size, expected.count);
    for (const [name, e] of Object.entries(expected.shapes)) {
        const s = shapes.get(name);
        assertClose(pathBounds(s.path), e.bounds, 0.01, name);
        assert.equal(s.outline.length, e.outline.length, name);
    }
    // This file still writes kid sizes the old way ("1_SAU"), which is not a shape
    // name until renamed to "1_KID_SAU"; every other name parses.
    for (const name of shapes.keys()) {
        assert.equal(parseShapeName(name) === null, /^\d+_/.test(name), name);
    }
});
