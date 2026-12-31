'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { escapeHtml, swatch, linkButton, shortTime } = require('../../../src/panel/views/html');
const { TIME } = require('../../helpers/panel_page');

test('text and attributes are escaped', () => {
    assert.equal(escapeHtml('<a> & "b"'), '&#60;a&#62; &#38; &#34;b&#34;');
    assert.equal(linkButton('<x>', { action: 'a"b', key: 1 }), '<button type="button" class="link" data-action="a&#34;b" data-key="1">&#60;x&#62;</button>');
});

test('swatch, shortTime', () => {
    assert.equal(swatch(null), '<i></i>');
    assert.match(swatch([0, 0, 0, 0]), /^<i style="background:.+"><\/i>$/);
    assert.equal(shortTime(TIME), '31/12 09:05');
});
