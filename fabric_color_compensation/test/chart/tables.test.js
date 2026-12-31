'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { TARGETS } = require('../../src/chart/targets');
const { PALETTE_FAMILIES, PALETTE } = require('../../src/chart/palette');
const { V35, checksum } = require('../helpers/v35');

test('the 48 targets are those of 3.5', () => {
    assert.deepEqual(TARGETS.map(t => [...t.cmyk, t.name]), V35.targets);
});

// The checksum depends on the order of the keys, so they are listed as it was recorded.
function recordedShape({ id, cmyk, family, muted, rank, cells }) {
    return { id, cmyk, family, muted, rank, cells: cells.map(c => ({ block: c.block, name: c.name, cmyk: c.cmyk })) };
}

test('the palette is that of 3.5', () => {
    const palette = PALETTE.map(recordedShape);
    assert.deepEqual(PALETTE_FAMILIES, V35.paletteFamilies);
    assert.deepEqual(palette.slice(0, 5), V35.paletteStart);
    assert.equal(palette.length, V35.paletteSize);
    assert.equal(checksum(palette), V35.paletteChecksum);
});

test('palette ids are their position, which finding by id relies on', () => {
    PALETTE.forEach((c, i) => assert.equal(c.id, 'P' + String(i + 1).padStart(4, '0')));
});
