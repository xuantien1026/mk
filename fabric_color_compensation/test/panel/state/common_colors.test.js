'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { TARGETS } = require('../../../src/chart/targets');
const { makeColorSet, setColor } = require('../../../src/sets/color_set');
const { targetKey, shownTargets, currentTarget, stepTarget, matchedCount } = require('../../../src/panel/state/common_colors');

const targets = shownTargets(24), first = targetKey(targets[0]), last = targetKey(targets[23]);

test('stepTarget goes round', () => {
    assert.deepEqual([stepTarget(targets, first, -1), stepTarget(targets, last, 1)], [last, first]);
});

test('currentTarget: the first when the one remembered is not shown', () => {
    assert.equal(currentTarget({ targetCount: 24, target: null }), TARGETS[0]);
    assert.equal(currentTarget({ targetCount: 24, target: targetKey(TARGETS[30]) }), TARGETS[0]);
    assert.equal(currentTarget({ targetCount: 48, target: targetKey(TARGETS[30]) }), TARGETS[30]);
});

test('matchedCount', () => {
    assert.equal(matchedCount(targets, setColor(makeColorSet('A'), first, [1, 1, 1, 1], 1)), 1);
});
