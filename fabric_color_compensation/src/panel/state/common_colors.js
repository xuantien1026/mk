// Matching the common colours one after another.
'use strict';

const { TARGETS } = require('../../chart/targets');
const { cmykKey } = require('../../color/cmyk');
const { colorOf } = require('../../sets/color_set');

const targetKey = target => cmykKey(target.cmyk);

function shownTargets(count) {
    return TARGETS.slice(0, count);
}

// The index of the target with this key, or the first.
function targetIndex(targets, key) {
    return Math.max(0, targets.findIndex(target => targetKey(target) === key));
}

function currentTarget({ targetCount, target }) {
    const targets = shownTargets(targetCount);
    return targets[targetIndex(targets, target)];
}

// The key of the target `by` places on, going round.
function stepTarget(targets, key, by) {
    return targetKey(targets[(targetIndex(targets, key) + by + targets.length) % targets.length]);
}

function matchedCount(targets, set) {
    return targets.filter(target => colorOf(set, targetKey(target))).length;
}

module.exports = { targetKey, shownTargets, targetIndex, currentTarget, stepTarget, matchedCount };
