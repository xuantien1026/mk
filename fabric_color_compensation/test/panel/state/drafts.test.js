'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { addDraft, dropDrafts, draftColor, renameDraftSet } = require('../../../src/panel/state/drafts');

const DRAFTS = addDraft(addDraft({}, 'a', [1, 0, 0, 0], 'A', 10), 'b', [2, 0, 0, 0], 'B', 10);

test('a draft counts for its own set, while nothing newer was chosen', () => {
    assert.deepEqual(draftColor(DRAFTS, 'a', 'A', 9), [1, 0, 0, 0]);
    assert.deepEqual([draftColor(DRAFTS, 'a', 'A', 10), draftColor(DRAFTS, 'a', 'B', 0), draftColor(DRAFTS, 'x', 'A', 0)], [null, null, null]);
});

test('dropDrafts, renameDraftSet', () => {
    assert.deepEqual(Object.keys(dropDrafts(DRAFTS, ['a', 'x'])), ['b']);
    assert.deepEqual(Object.values(renameDraftSet(DRAFTS, 'A', 'C')).map(d => d.set), ['C', 'B']);
});
