'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makeHostEnv } = require('../../helpers/host_env');
const { assertSame } = require('../../helpers/same');
const { pattern } = require('../../helpers/fake_doc');
const { art, tracingEnv } = require('../../helpers/fake_tracing');

const SWAP = [{ from: [0, 100, 100, 0], to: [5, 90, 80, 0] }];

function replace(options) {
    const { doc, globals, layer } = tracingEnv([art('PathItem', { filled: true, fillColor: pattern() })], []);
    doc.documentColorSpace = 'cmyk';
    return { layer, run: () => makeHostEnv(globals).replaceColors(SWAP, { wholeFile: true, ...options }) };
}

test('replaceColors covers what it cannot replace, even when that is all there is', () => {
    const { layer, run } = replace({ overlayOpacity: 60 });
    assertSame(run(), { items: 0, failed: 0, leftovers: 1, overlays: { covered: 1, failed: 0, skipped: 0 }, notCmyk: 0, unread: 0 });
    assert.equal(layer.pageItems[0].opacity, 60);
});

test('without overlays it has nothing to do', () => {
    assert.throws(replace({ overlayOpacity: 0 }).run, /Không tìm thấy màu nào/);
});
