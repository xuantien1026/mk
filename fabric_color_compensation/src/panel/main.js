// Starts the panel: loads the Illustrator side and says which Illustrator answered.
'use strict';

const { HOST_FILES } = require('../host/files');
const { loadHost, callHost } = require('./bridge');

async function connect(cep) {
    await loadHost(cep, HOST_FILES);
    await callHost(cep, 'setLogFolder', cep.getSystemPath('extension'));
    return (await callHost(cep, 'hostInfo')).message;
}

async function start(page, cep) {
    const status = page.getElementById('status');
    try {
        status.textContent = await connect(cep);
    } catch (e) {
        status.textContent = e.message;
    }
}

module.exports = { start };
