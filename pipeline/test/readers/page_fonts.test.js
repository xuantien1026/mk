'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { fieldPdf, simpleFont, type0Font } = require('../helpers/field_pdf');
const { designPdf } = require('../helpers/pdf_fixtures');
const { postScriptName, pageFonts } = require('../../src/readers/page_fonts');

test('postScriptName drops the subset tag', () => {
    assert.equal(postScriptName('/GUQWZC+JerseyM54'), 'JerseyM54');
    assert.equal(postScriptName('/Myriad-Bold'), 'Myriad-Bold');
});

test('pageFonts: each font\'s name, code width and ToUnicode map', async () => {
    const doc = await fieldPdf('', { fonts: { '/T1': simpleFont('Digits'), '/T2': type0Font('Viet') } });
    const fonts = pageFonts(doc.getPage(0));
    assert.deepEqual(fonts.get('/T1'), { postScriptName: 'Digits', twoByte: false, toUnicode: null });
    const t2 = fonts.get('/T2');
    assert.deepEqual([t2.postScriptName, t2.twoByte, [...t2.toUnicode]], ['Viet', true, [[1, 'Ầ'], [2, 'B']]]);
    assert.equal(pageFonts((await designPdf([{ size: [5, 5] }])).getPage(0)).size, 0);
});
