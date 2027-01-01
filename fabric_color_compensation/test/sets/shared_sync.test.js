'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { syncPayload, applySyncResult } = require('../../src/sets/shared_sync');
const { makeColorSet, setColor, lockColor, colorOf, isLocked, updatedByOf } = require('../../src/sets/color_set');

const KEY = '0-100-100-0', OTHER = '50-0-0-0';
const A = [5, 100, 90, 0], B = [6, 100, 90, 0];

test('syncPayload lists every chosen colour with whether it is locked', () => {
    const withBoth = setColor(setColor(makeColorSet('Thun lạnh'), KEY, A, 1), OTHER, B, 2);
    const set = lockColor(withBoth, KEY, A, 3);

    assert.deepEqual(syncPayload(set), [
        { design_key: KEY, fabric_key: '5-100-90-0', locked: true },
        { design_key: OTHER, fabric_key: '6-100-90-0', locked: false }
    ]);
});

test('applySyncResult applies every returned entry onto the local set', () => {
    const response = { entries: [{ design_key: KEY, fabric_key: '5-100-90-0', locked: true, updated_by: 'Lan' }] };

    const set = applySyncResult(makeColorSet('Thun lạnh'), response, 1);

    assert.deepEqual([colorOf(set, KEY), isLocked(set, KEY), updatedByOf(set, KEY)], [A, true, 'Lan']);
});

test('applySyncResult never overwrites a locally locked entry', () => {
    const local = lockColor(setColor(makeColorSet('Thun lạnh'), KEY, A, 1), KEY, A, 2);
    const response = { entries: [{ design_key: KEY, fabric_key: '6-100-90-0', locked: false, updated_by: 'Lan' }] };

    assert.equal(applySyncResult(local, response, 3), local);
});
