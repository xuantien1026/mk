// Shows the sets tab.
'use strict';

const { currentSet } = require('../../sets/library');
const { chosenKeys, colorOf, pairsOf } = require('../../sets/color_set');
const { canCompensateAll } = require('../../compensation/compensate');
const { cmykKey } = require('../../color/cmyk');
const { currentTarget, targetKey } = require('../state/common_colors');
const { setOptionsHtml, deleteSetLabel, tokenHint, removeTokenLabel, countText, colorListHtml, readinessText } = require('../views/sets_view');
const { commonView } = require('../views/common_view');
const { setHtml, setValue } = require('../dom');

const WHOLE_SET = 'set';   // state.confirming for deleting the set; otherwise a colour's key
const TOKEN = 'token';     // or this, for removing the access token

function showSetControls(page, { library, confirming }, set) {
    setHtml(page.getElementById('sets'), setOptionsHtml(library));
    page.getElementById('delete-set').textContent = deleteSetLabel(set, confirming === WHOLE_SET);
    page.getElementById('delete-set').disabled = library.sets.length === 1;
}

function showColors(page, { filter, confirming }, set) {
    page.getElementById('count').textContent = countText(set);
    setHtml(page.getElementById('colors'), colorListHtml(set, filter, confirming));
}

function showWholeFile(page, { folder }, set) {
    page.getElementById('readiness').textContent = readinessText(set);
    page.getElementById('compensate').disabled = !canCompensateAll(pairsOf(set));
    page.getElementById('folder').textContent = folder ? `App tự lưu các bộ màu trong thư mục ${folder}` : '';
    page.getElementById('save-backup').disabled = !chosenKeys(set).length;
    page.getElementById('sync-set').disabled = !chosenKeys(set).length;
}

// A saved token is never put back on the page, where it could be copied.
function showApiToken(page, { preferences: { apiToken }, changingToken, confirming }) {
    page.getElementById('saved-token').hidden = !apiToken || changingToken;
    page.getElementById('token-form').hidden = Boolean(apiToken) && !changingToken;
    page.getElementById('keep-token').hidden = !changingToken;
    page.getElementById('token-hint').textContent = apiToken ? tokenHint(apiToken) : '';
    page.getElementById('remove-token').textContent = removeTokenLabel(confirming === TOKEN);
}

// What is in the code box: what the user typed, or else the colour chosen before.
function shownCode({ code, preferences }, set) {
    const color = colorOf(set, targetKey(currentTarget(preferences)));
    return code === null ? color ? cmykKey(color) : '' : code;
}

function showCommon(page, state, set) {
    const code = shownCode(state, set), view = commonView(state.preferences, set, code), at = id => page.getElementById(id);
    setValue(at('code'), code);
    setValue(at('target-count'), String(state.preferences.targetCount));
    for (const [id, text] of [['progress', view.progress], ['target-name', view.title], ['target-about', view.about], ['code-message', view.message]]) at(id).textContent = text;
    setHtml(at('target-colors'), view.compare);
    setHtml(at('targets'), view.list);
    at('remove-match').disabled = !view.isMatched;
}

function showSets(page, state) {
    const set = currentSet(state.library);
    showSetControls(page, state, set);
    showColors(page, state, set);
    showWholeFile(page, state, set);
    showApiToken(page, state);
    showCommon(page, state, set);
}

module.exports = { WHOLE_SET, TOKEN, showSets };
