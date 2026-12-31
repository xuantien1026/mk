'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { PALETTE, PALETTE_FAMILIES } = require('../../../src/chart/palette');
const { FAMILY_SAMPLES, familyColors, paletteSections, neighbours, olderCharts } = require('../../../src/panel/state/palette_browser');

const EVERYTHING = { search: '', family: null };

test('every family has a colour that stands for it', () => {
    assert.deepEqual(FAMILY_SAMPLES.map(color => color.family), PALETTE_FAMILIES);
});

test('a family shows all its colours, clear ones first', () => {
    PALETTE_FAMILIES.forEach((name, family) => {
        const sections = paletteSections({ search: '', family }, null);
        assert.equal(sections.flatMap(s => s.colors).length, familyColors(family).length);
        assert.ok(sections.every(s => s.title.startsWith(name)));
    });
    const titles = PALETTE_FAMILIES.flatMap((_, family) => paletteSections({ search: '', family }, null).map(s => s.title)).join();
    assert.match(titles, / trầm \(/);
    assert.match(titles, /Xám, đen pha \(/);
});

test('the overview has a part of each family, titled once, in the palette’s order', () => {
    const sections = paletteSections(EVERYTHING, null);
    assert.deepEqual(sections.filter(s => s.title).map(s => s.title), PALETTE_FAMILIES);
    assert.ok(sections.every(s => s.colors.every((c, i) => !i || c.rank > s.colors[i - 1].rank)));
});

test('for a wanted colour, the nearest ones come first', () => {
    const [near] = paletteSections(EVERYTHING, PALETTE[5].cmyk);
    assert.deepEqual([near.title, near.colors.length, near.colors[0].cmyk], ['Gần màu thiết kế nhất', 24, PALETTE[5].cmyk]);
});

test('a search lists cells by name, or the colours nearest to a mix', () => {
    const search = text => paletteSections({ search: text, family: 3 }, [0, 0, 0, 0]);
    assert.deepEqual(search('P0036').map(s => [s.title, s.cells[0].color.id]), [['1 ô', 'P0036']]);
    assert.equal(search('D')[0].title, '120 ô đầu tiên');
    assert.deepEqual(search('không có mã'), [{ title: 'Không có mã này trên bảng.', cells: [] }]);
    assert.deepEqual(search('90 60 0 0').map(s => [s.title, s.colors.length]), [['Gần 90-60-0-0 nhất', 48]]);
});

test('neighbours: 16, light to dark', () => {
    const colors = neighbours([50, 50, 50, 0]);
    assert.equal(colors.length, 16);
    assert.ok(colors[0].cmyk.reduce((a, b) => a + b) < colors[15].cmyk.reduce((a, b) => a + b));
});

test('olderCharts joins the names of a chart', () => {
    assert.deepEqual(olderCharts({ cells: [{ block: 'Cam', name: 'A1' }, { block: 'Đỏ', name: 'B' }, { block: 'Cam', name: 'A2' }] }), ['Cam A1, A2', 'Đỏ B']);
});
