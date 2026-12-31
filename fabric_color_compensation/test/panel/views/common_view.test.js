'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { TARGETS } = require('../../../src/chart/targets');
const { makeColorSet } = require('../../../src/sets/color_set');
const { targetKey } = require('../../../src/panel/state/common_colors');
const { codeText, commonView } = require('../../../src/panel/views/common_view');

const TARGET = { cmyk: [0, 100, 100, 0] };

test('codeText: what will be printed, and a warning for a large change', () => {
    assert.equal(codeText(TARGET, ' '), '');
    assert.equal(codeText(TARGET, 'không có'), 'Không có mã này trên bảng màu.');
    assert.match(codeText(TARGET, '0-90-100-0'), /^Sẽ in 0-90-100-0 \(M .10\)\.$/);
    assert.match(codeText(TARGET, '90-0-0-0'), /Lệch khá lớn, hãy kiểm tra lại mã\.$/);
});

test('the target’s cells on the charts: its own, or the nearest', () => {
    const about = target => commonView({ targetCount: 48, target }, makeColorSet('A'), '').about;
    const texts = TARGETS.map(t => about(targetKey(t)));
    assert.match(texts[0], /^Thiết kế 100-0-0-0\. Ô gốc: D0011 \(bảng lớn\), A006 \(bảng nhỏ\)\.$/);
    assert.ok(texts.some(text => text.includes('Ô gần nhất: ')));
});
