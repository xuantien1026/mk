// Starts the panel: puts the tabs to work and loads the Illustrator side.
'use strict';

const { HOST_FILES } = require('../host/files');
const { loadHost } = require('./bridge');
const { makeApp, update, call, attempt, whileBusy } = require('./app');
const { render } = require('./screens/screen');
const { bindTabs } = require('./controllers/tabs');
const { bindDesign } = require('./controllers/design');
const { bindPalette } = require('./controllers/palette');
const { bindSets } = require('./controllers/sets');
const { bindCommon } = require('./controllers/common');
const { bindCharts } = require('./controllers/charts');

const CONTROLLERS = [bindTabs, bindDesign, bindPalette, bindSets, bindCommon, bindCharts];
const HOW_TO_START = 'Trong Illustrator, dùng Selection (phím V) quét chọn thiết kế, rồi bấm nút trên.';

function browserPlatform(window) {
    return {
        cep: window.__adobe_cep__, storage: window.localStorage, now: () => Date.now(),
        wait: ms => new Promise(resolve => { window.setTimeout(resolve, ms); }),
        reload: () => window.location.reload()
    };
}

async function connect(app) {
    const { cep } = app.platform;
    await loadHost(cep, HOST_FILES);
    await call(app, 'setLogFolder', cep.getSystemPath('extension'));
    update(app, { version: (await call(app, 'hostInfo')).message });
    return HOW_TO_START;
}

async function start(page, platform) {
    const app = makeApp(page, platform, render);
    CONTROLLERS.forEach(bind => bind(app));
    await attempt(app, 'scan', () => whileBusy(app, () => connect(app)));
    return app;
}

module.exports = { HOW_TO_START, browserPlatform, start };
