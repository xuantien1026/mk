'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { USAGE, parseLayout, NEST_ONLY, checkNestOnly, parseArgs } = require('../../../src/workflows/nhap_ten_so/options');

test('parseLayout: one of the three layouts', () => {
    assert.equal(parseLayout('nhanh'), 'nhanh');
    assert.throws(() => parseLayout('fast'), /^Error: --layout là một trong thu-tu, nhanh, toi-uu, không phải "fast"$/);
});

test('checkNestOnly: the nester\'s options only with the nested layout', () => {
    assert.deepEqual(NEST_ONLY, ['--time', '--shirts-first', '--by-size']);
    checkNestOnly({ layout: 'toi-uu' }, ['--time', '--by-size']);
    checkNestOnly({ layout: 'thu-tu' }, ['--form']);
    assert.throws(() => checkNestOnly({ layout: 'nhanh' }, ['--by-size', '--time']), /^Error: --time, --by-size chỉ dùng với --layout toi-uu$/);
});

test('parseArgs: the manifest and the print command, then the flags in any order', () => {
    assert.deepEqual(parseArgs(['m.json', 'l.csv']), { layout: 'toi-uu', shirtsFirst: false, bySize: false, allowMissingSo: false, tiff: false, manifest: 'm.json', orders: 'l.csv' });
    assert.deepEqual(parseArgs(['--by-size', 'm.json', '--time', '30', 'l.csv', '--shirts-first', '--form', 'NU', '--mau', '2',
        '--design', 'd.ai', '--rap', 'r.ai', '--fonts', 'F', '--font', 'f.otf', '--out', 'o.pdf', '--layout', 'toi-uu', '--allow-missing-so']), {
        layout: 'toi-uu', shirtsFirst: true, bySize: true, allowMissingSo: true, tiff: false, timeLimit: 30, form: 'NU', variant: '2', design: 'd.ai', rap: 'r.ai',
        fonts: 'F', font: 'f.otf', out: 'o.pdf', manifest: 'm.json', orders: 'l.csv'
    });
    assert.equal(parseArgs(['m.json', 'l.csv', '--layout', 'thu-tu']).layout, 'thu-tu');
});

test('parseArgs refuses a missing or extra file, an unknown flag, a flag without its value, or a stray nester option', () => {
    assert.throws(() => parseArgs(['m.json']), err => err.message === USAGE);
    assert.throws(() => parseArgs(['a', 'b', 'c']), err => err.message === USAGE);
    assert.throws(() => parseArgs(['m.json', 'l.csv', '--nope']), /Unknown argument "--nope"/);
    assert.throws(() => parseArgs(['m.json', 'l.csv', '--layout']), /--layout needs a value/);
    assert.throws(() => parseArgs(['m.json', 'l.csv', '--layout', 'nhanh', '--shirts-first']), /--shirts-first chỉ dùng với --layout toi-uu/);
});

test('parseArgs: --tiff with an optional --dpi; --dpi alone is refused', () => {
    assert.equal(parseArgs(['m.json', 'l.csv', '--tiff']).tiff, true);
    assert.equal(parseArgs(['m.json', '--dpi', '300', 'l.csv', '--tiff']).dpi, 300);
    assert.throws(() => parseArgs(['m.json', 'l.csv', '--dpi', '300']), /--dpi chỉ dùng cùng --tiff/);
    assert.throws(() => parseArgs(['m.json', 'l.csv', '--tiff', '--dpi', '10']), /--dpi là số nguyên/);
});
