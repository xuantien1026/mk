'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mm } = require('../../../src/domain/units');
const { rectPath } = require('../../../src/geometry/path');
const { makePaint, makeShape, makeGroup } = require('../../../src/elements/element');
const { translate } = require('../../../src/elements/transform');
const { boxMm, partsOf, manifestOf } = require('../../../src/workflows/nhay_size/manifest');

const part = (name, info) => ({ ...makeGroup([makeShape(rectPath({ left: 0, bottom: 0, right: mm(100), top: mm(50) }), makePaint())], name), info });
const tree = makeGroup([translate(makeGroup([part('S_BACK', { size: 'S', part: 'THAN_SAU', shape: 'S_SAU' })]), mm(10), mm(20))]);

test('boxMm gives left, top, width and height in mm, to 0.01 mm', () => {
    assert.deepEqual(boxMm({ left: mm(1.234), bottom: 0, right: mm(11.234), top: mm(5.5) }), { left: 1.23, top: 5.5, width: 10, height: 5.5 });
});

test('partsOf lists every part with its box on the sheet', () => {
    assert.deepEqual(partsOf(tree), [{
        name: 'S_BACK', size: 'S', part: 'THAN_SAU', shape: 'S_SAU',
        outlineMm: { left: 10, top: 70, width: 100, height: 50 }
    }]);
});

test('manifestOf records the inputs, the page and the parts', () => {
    const m = manifestOf({ design: 'd.ai', rap: 'r.ai', sizes: ['S'], variants: { SAU: null }, tree, box: { left: 0, bottom: 0, right: mm(200), top: mm(100) } });
    assert.deepEqual(Object.keys(m), ['design', 'rap', 'sizes', 'variants', 'orderCode', 'pageMm', 'userUnit', 'instances']);
    assert.equal(m.orderCode, '', 'none given');
    assert.deepEqual(m.pageMm, { left: 0, top: 100, width: 200, height: 100 });
    assert.equal(m.userUnit, 1);
    assert.equal(m.instances.length, 1);
    assert.equal(manifestOf({ tree, box: { left: 0, bottom: 0, right: 1, top: 1 }, userUnit: 10 }).userUnit, 10);
    assert.equal(manifestOf({ tree, box: { left: 0, bottom: 0, right: 1, top: 1 }, orderCode: 'MK1' }).orderCode, 'MK1');
});
