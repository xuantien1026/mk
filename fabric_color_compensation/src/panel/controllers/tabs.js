// Going from tab to tab.
'use strict';

const { update, on } = require('../app');

function scrollToTop(page) {
    page.documentElement.scrollTop = 0;
}

// Going back to the design ends choosing a colour for one of its rows.
function openTab(app, tab) {
    update(app, { tab, confirming: null, wanted: tab === 'design' ? null : app.state.wanted });
    scrollToTop(app.page);
}

function onTabClick(app, event) {
    const button = event.target.closest('[data-tab]');
    if (button) openTab(app, button.dataset.tab);
}

function bindTabs(app) {
    on(app, 'tabs', 'click', 'scan', onTabClick);
    on(app, 'reload', 'click', 'scan', () => app.platform.reload());
}

module.exports = { scrollToTop, openTab, bindTabs };
