// Opening the printable charts in Illustrator.
'use strict';

const { call, whileBusy, on } = require('../app');

const COMMON_CHART = 'Mau chuan 48 mau.pdf', PANTONE_CHART = 'PANTONE 14 TRANG.pdf';

function openedMessage({ pages }) {
    return `Đã mở bảng màu${pages > 1 ? `, ${pages} trang` : ''}. File nằm trên Desktop.`;
}

async function openChart(app, name) {
    const folder = `${app.platform.cep ? app.platform.cep.getSystemPath('extension') : ''}/charts`;
    return openedMessage(await whileBusy(app, () => call(app, 'openChart', folder, name)));
}

function bindCharts(app) {
    on(app, 'open-pantone', 'click', 'palette', () => openChart(app, PANTONE_CHART));
    on(app, 'open-common', 'click', 'chart', () => openChart(app, COMMON_CHART));
}

module.exports = { bindCharts };
