// Matching the common colours, on the sets tab.
'use strict';

const { resolveColor, unresolvedMessage } = require('../../chart/lookup');
const { setColor, removeColor } = require('../../sets/color_set');
const { targetKey, shownTargets, currentTarget, stepTarget } = require('../state/common_colors');
const { setPreferences, update, changeSet, on } = require('../app');

// Every action returns '' for its notice, so an earlier error goes away.
function goTo(app, target) {
    update(app, { code: null });
    setPreferences(app, { target });
    return '';
}

function step(app, by) {
    const { targetCount, target } = app.state.preferences;
    return goTo(app, stepTarget(shownTargets(targetCount), target, by));
}

// Saves the fabric colour for the current target and goes on to the next.
function match(app, color) {
    const key = targetKey(currentTarget(app.state.preferences));
    changeSet(app, set => setColor(set, key, color, app.platform.now()));
    step(app, 1);
    app.page.getElementById('code').focus();
    return '';
}

function onSubmit(app, event) {
    event.preventDefault();
    const code = app.page.getElementById('code').value, color = resolveColor(code);
    if (!color) throw new Error(unresolvedMessage(code));
    return match(app, color);
}

function removeMatch(app) {
    const key = targetKey(currentTarget(app.state.preferences));
    changeSet(app, set => removeColor(set, key, app.platform.now()));
    return '';
}

function onTargetClick(app, { target }) {
    const button = target.closest('[data-target]');
    if (!button) return undefined;
    app.page.getElementById('match').scrollIntoView();
    return goTo(app, button.dataset.target);
}

function bindCommon(app) {
    on(app, 'match', 'submit', 'common', onSubmit);
    on(app, 'code', 'input', 'common', (_, { target }) => { update(app, { code: target.value }); return ''; });
    on(app, 'same', 'click', 'common', () => match(app, currentTarget(app.state.preferences).cmyk));
    on(app, 'previous', 'click', 'common', () => step(app, -1));
    on(app, 'next', 'click', 'common', () => step(app, 1));
    on(app, 'remove-match', 'click', 'common', removeMatch);
    on(app, 'target-count', 'change', 'common', (_, { target }) => setPreferences(app, { targetCount: Number(target.value) }));
    on(app, 'targets', 'click', 'common', onTargetClick);
}

module.exports = { bindCommon };
