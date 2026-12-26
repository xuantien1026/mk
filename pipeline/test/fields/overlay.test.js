'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makeFont } = require('../helpers/fonts');
const { makePaint, makePlaced } = require('../../src/elements/element');
const { pathBounds } = require('../../src/geometry/path');
const { TEN_MAX_WIDTH } = require('../../src/domain/fields');
const { fieldLimits, fieldOverlay, numberSqueezed, fieldsOfParts } = require('../../src/fields/overlay');

const { font } = makeFont({ A: { advance: 1000, box: [0, 0, 1000, 700] }, 1: { advance: 500, box: [0, 0, 500, 700] } });
const paint = makePaint({ fill: [0, 0, 0, 1] });
const field = (layer, order, placeholder) => ({ layer, order, font: 'F', placeholder, matrix: [100, 0, 0, 100, 0, 0], appearance: [paint] });

test('fieldOverlay draws the values in the fields\' drawing order, with each field\'s font', () => {
    const asked = [];
    const shapes = fieldOverlay({ SO: field('SO', 2, '1'), TEN: field('TEN', 1, 'A') }, { SO: '1', TEN: 'A' },
        name => { asked.push(name); return font; }, { size: '1 KID', fit: [1, 0, 0, 1, 0, 0] });
    assert.deepEqual(shapes.map(s => s.name), ['TEN', 'SO']);
    assert.deepEqual(asked, ['F', 'F']);
});

test('TEN is squeezed to its size\'s limit, in the design\'s units through the fit; SO never is', () => {
    const long = 'A'.repeat(100);   // 100 em x 100 = 10000 pt
    const fit = [2, 0, 0, 1, 0, 0];   // the design is stretched 2x across
    const [ten] = fieldOverlay({ TEN: field('TEN', 0, 'A') }, { TEN: long }, () => font, { size: 'M', fit });
    const b = pathBounds(ten.path);
    assert.ok(Math.abs((b.right - b.left) - TEN_MAX_WIDTH.M / 2) < 1e-6);
    const [so] = fieldOverlay({ SO: field('SO', 0, '1') }, { SO: '1'.repeat(100) }, () => font, { size: 'M', fit });
    assert.ok(pathBounds(so.path).right - pathBounds(so.path).left > 4000);
});

test('fieldsOfParts gives each part its page\'s fields, or none', () => {
    const design = new Map([['THAN_SAU', makePlaced({ doc: 1, pageIndex: 0 }, 1, 1)], ['THAN_TRUOC', makePlaced({ doc: 1, pageIndex: 1 }, 1, 1)]]);
    const byPage = new Map([[0, { SO: 'so' }]]);
    assert.deepEqual([...fieldsOfParts(design, byPage)], [['THAN_SAU', { SO: 'so' }], ['THAN_TRUOC', {}]]);
});

test('a warped field comes as one group carrying its warp; an empty value as nothing', () => {
    const warp = { style: 'arc', bend: 0.3 };
    const [ten] = fieldOverlay({ TEN: { ...field('TEN', 0, ''), warp } }, { TEN: 'A' }, () => font, { size: 'M', fit: [1, 0, 0, 1, 0, 0] });
    assert.deepEqual([ten.kind, ten.name, ten.warp, ten.children.length], ['group', 'TEN', warp, 1]);
    assert.deepEqual(fieldOverlay({ TEN: { ...field('TEN', 0, ''), warp } }, { TEN: '' }, () => font, { size: 'M', fit: [1, 0, 0, 1, 0, 0] }), []);
});

test('fieldLimits: TEN\'s by size and the number\'s own, both in the design\'s units through the fit', () => {
    const fit = [-2, 0, 0, 1, 0, 0];   // mirrored and stretched 2x
    assert.deepEqual(fieldLimits({ size: 'M', fit, soLimit: 300 }), { TEN: TEN_MAX_WIDTH.M / 2, SO: 150 });
    assert.deepEqual(fieldLimits({ size: '1 KID', fit }), { TEN: 0, SO: 0 }, 'no limits');
});

test('a shirt\'s number is squeezed to its limit, and reported as squeezed', () => {
    const fit = [1, 0, 0, 1, 0, 0], so = { SO: field('SO', 0, '1') };
    const [squeezed] = fieldOverlay(so, { SO: '1111' }, () => font, { size: 'M', fit, soLimit: 100 });   // 4 x 50 pt
    const b = pathBounds(squeezed.path);
    assert.ok(Math.abs((b.right - b.left) - 100) < 1e-6);
    assert.equal(numberSqueezed(so, { SO: '1111' }, () => font, { size: 'M', fit, soLimit: 100 }), true);
    assert.equal(numberSqueezed(so, { SO: '11' }, () => font, { size: 'M', fit, soLimit: 100 }), false, 'fits');
    assert.equal(numberSqueezed(so, { SO: '1111' }, () => font, { size: 'M', fit }), false, 'no limit (a pant)');
    assert.equal(numberSqueezed(so, { SO: '' }, () => font, { size: 'M', fit, soLimit: 1 }), false, 'no number');
    assert.equal(numberSqueezed({}, { SO: '1111' }, () => font, { size: 'M', fit, soLimit: 1 }), false, 'no SO field');
});

test('fieldOverlay draws a field given as elements instead of its text, in its place', () => {
    const drawn = [makePlaced({}, 1, 1, 'VECTOR')];
    const out = fieldOverlay({ SO: field('SO', 2, '1'), TEN: field('TEN', 1, 'A') }, { SO: '1', TEN: 'A' },
        () => font, { size: 'M', fit: [1, 0, 0, 1, 0, 0] }, { SO: drawn });
    assert.deepEqual(out.map(s => s.name), ['TEN', 'VECTOR']);
    assert.equal(out[1], drawn[0]);
});
