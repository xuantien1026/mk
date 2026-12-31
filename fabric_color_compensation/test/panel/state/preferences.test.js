'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { fakeStorage } = require('../../helpers/panel_page');
const { KEY, DEFAULTS, loadPreferences, savePreferences, parseOpacity } = require('../../../src/panel/state/preferences');

test('preferences are kept; what is missing or damaged is as usual', () => {
    const storage = fakeStorage();
    assert.deepEqual(loadPreferences(storage), DEFAULTS);
    savePreferences(storage, { opacity: 30 });
    assert.deepEqual(loadPreferences(storage), { ...DEFAULTS, opacity: 30 });
    assert.deepEqual(loadPreferences(fakeStorage({ [KEY]: '{' })), DEFAULTS);
});

test('parseOpacity: 1 to 100, or the usual one', () => {
    assert.deepEqual(['45.4', '900', '-3', '', '0'].map(parseOpacity), [45, 100, 1, 60, 60]);
});
