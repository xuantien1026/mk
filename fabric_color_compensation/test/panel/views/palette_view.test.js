'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { selectedHtml, colorById } = require('../../../src/panel/views/palette_view');

const color = { id: 'P0001', cells: 'abcdefg'.split('').map(block => ({ block, name: '1' })) };

test('selectedHtml: the name, the mix and where it is on the older charts', () => {
    const html = selectedHtml({ color, cmyk: [1, 2, 3, 4], name: 'a 1' }, null);
    assert.match(html, /<b>a 1<\/b> {2}C 1 {2}M 2 {2}Y 3 {2}K 4<br>Mã mới P0001\. Trên bảng cũ: a 1; b 1; c 1; d 1; e 1 và 2 khối khác/);
    assert.match(selectedHtml({ color, cmyk: [1, 2, 3, 4], name: '' }, null), /<b>P0001<\/b>.*<br>Trên bảng cũ/);
});

test('colorById', () => assert.equal(colorById('P0036').id, 'P0036'));
