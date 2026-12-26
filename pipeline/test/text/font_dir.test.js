'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { blockFont } = require('../helpers/fonts');
const { FONT_FILE, DEFAULT_FONT_DIR, DIR_IO, fontKey, fontDir, fontsIn, requireFont } = require('../../src/text/font_dir');

test('fontDir: --fonts, then $MK_FONTS, then MK/fonts', () => {
    assert.equal(fontDir({ fonts: 'a' }, { MK_FONTS: 'b' }), 'a');
    assert.equal(fontDir({}, { MK_FONTS: 'b' }), 'b');
    assert.equal(fontDir({}, {}), DEFAULT_FONT_DIR);
    assert.equal(path.basename(DEFAULT_FONT_DIR), 'fonts');
    assert.ok(FONT_FILE.test('a.OTF') && FONT_FILE.test('b.ttf') && !FONT_FILE.test('c.txt'));
});

test('fontKey ignores spaces, hyphens and case', () => {
    assert.equal(fontKey('UTM-HelvetIns'), fontKey('UTM HelvetIns'));
    assert.equal(fontKey('Jersey M54'), 'jerseym54');
});

test('fontsIn maps PostScript names (as fontKey) to fonts, skipping other files, broken fonts and repeats', () => {
    const files = { 'a.otf': blockFont().bytes, 'b.ttf': Buffer.from('nope'), 'c.txt': Buffer.from('x'), 'd.otf': blockFont().bytes };
    const io = { readdir: () => Object.keys(files), readFile: f => files[path.basename(f)] };
    const fonts = fontsIn('dir', io);
    assert.deepEqual([...fonts.keys()], ['testregular']);
    assert.equal(fontsIn('missing', { readdir: () => { throw new Error('ENOENT'); } }).size, 0);
});

test('requireFont finds a font or names the missing one and the folder', () => {
    const fonts = new Map([['utmhelvetins', 'font']]);
    assert.equal(requireFont(fonts, 'UTM-HelvetIns', 'dir'), 'font');
    assert.throws(() => requireFont(fonts, 'JerseyM54', 'C:/fonts'), /^Error: Không tìm thấy font "JerseyM54" trong thư mục font C:\/fonts \(dùng --fonts hoặc MK_FONTS\)\.$/);
});

test('DIR_IO reads a real folder', () => {
    assert.ok(DIR_IO.readdir(__dirname).includes('font_dir.test.js'));
    assert.ok(DIR_IO.readFile(__filename).length > 0);
});
