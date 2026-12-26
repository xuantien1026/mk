'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { IDENTITY } = require('../../src/geometry/matrix');
const { rectPath } = require('../../src/geometry/path');
const { makePaint, makeShape, makeGroup, makeClip } = require('../../src/elements/element');
const { translate } = require('../../src/elements/transform');
const { walkElements, findElements } = require('../../src/elements/walk');

const leaf = name => makeShape(rectPath({ left: 0, bottom: 0, right: 1, top: 1 }), makePaint(), name);

test('walkElements visits parents first, with the matrix above each element', () => {
    const inner = translate(makeClip(rectPath({ left: 0, bottom: 0, right: 1, top: 1 }), [leaf('c')], 'clip'), 2, 0);
    const root = translate(makeGroup([leaf('a'), inner], 'root'), 10, 0);
    const seen = [];
    walkElements(root, (el, outer) => seen.push([el.name, outer[4]]));
    assert.deepEqual(seen, [['root', 0], ['a', 10], ['clip', 10], ['c', 12]]);
});

test('findElements returns the accepted elements with their outer matrices', () => {
    const root = makeGroup([leaf('a'), leaf('b')]);
    const found = findElements(root, el => el.name === 'b');
    assert.equal(found.length, 1);
    assert.equal(found[0].element.name, 'b');
    assert.deepEqual(found[0].outer, IDENTITY);
});
