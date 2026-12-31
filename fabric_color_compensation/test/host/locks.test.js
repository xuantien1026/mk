'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makeHostEnv } = require('../helpers/host_env');
const { path, group, layer, makeDoc, isLocked } = require('../helpers/fake_doc');

const env = makeHostEnv();

test('unlockWithParents unlocks the item and all it is in; relock locks the same ones', () => {
    const a = path({ locked: true }), g = group([a]), l = layer([g], { locked: true });
    makeDoc([l]);
    const unlocked = [];
    assert.equal(env.unlockWithParents(a, unlocked), true);
    assert.equal(isLocked(a), false);
    assert.deepEqual(unlocked, [a, l]);
    env.relock(unlocked);
    assert.deepEqual([a.locked, g.locked, l.locked], [true, false, true]);
});

test('unlockWithParents says when nothing was locked', () => {
    const a = path();
    makeDoc([layer([a])]);
    assert.equal(env.unlockWithParents(a, []), false);
});

test('parents that cannot be asked or locked are passed over', () => {
    const odd = { typename: 'Odd', get locked() { throw new Error('no'); }, set locked(_) { throw new Error('no'); } };
    assert.equal(env.unlockWithParents(odd, []), false);
    env.relock([odd]);
});

test('isOutOfReach: locked or hidden, itself or what it is in', () => {
    const free = path(), hidden = path({ hidden: true }), inLocked = path();
    makeDoc([layer([free, hidden]), layer([group([inLocked])], { locked: true })]);
    assert.deepEqual([free, hidden, inLocked].map(i => env.isOutOfReach(i)), [false, true, true]);
});
