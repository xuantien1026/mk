'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { searchKey, findCells, searchCells, distinctCells, parseMix, parseColor, resolveColor, unresolvedMessage } = require('../../src/chart/lookup');
const { V35 } = require('../helpers/v35');

const recorded = cells => cells.map(c => [c.color.id, c.name, c.block, c.cmyk]);

test('searchKey drops accents, case and extra spaces', () => {
    assert.equal(searchKey('  Đỏ   đô '), 'DO DO');
});

test('distinctCells keeps the first cell of each mix', () => {
    const cells = [{ n: 1, cmyk: [0, 0, 0, 1] }, { n: 2, cmyk: [0, 0, 0, 1] }, { n: 3, cmyk: [0, 0, 0, 2] }];
    assert.deepEqual(distinctCells(cells).map(c => c.n), [1, 3]);
});

test('parseMix reads four inks up to 100', () => {
    assert.deepEqual(parseMix(' 90, 60, 0, 100 '), [90, 60, 0, 100]);
    for (const text of ['101-0-0-0', '1-2-3', '']) assert.equal(parseMix(text), null, text);
});

for (const { search, code, found, listed, color, message } of V35.searches) {
    test(`"${search}" finds what 3.5 finds`, () => {
        assert.deepEqual(parseColor(search), code);
        assert.deepEqual(recorded(findCells(search)), found);
        assert.deepEqual(recorded(searchCells(search)), listed);
        assert.deepEqual(resolveColor(search), color);
        assert.equal(unresolvedMessage(search), message);
    });
}
