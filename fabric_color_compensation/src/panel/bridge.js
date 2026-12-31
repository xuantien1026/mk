// Calls from the panel to the ExtendScript commands in src/host/. `cep` is the object
// Adobe puts on the panel's window (window.__adobe_cep__).
'use strict';

const NOT_IN_ILLUSTRATOR = 'Hãy mở app này trong Illustrator.';
const HOST_FAILED = 'Illustrator báo lỗi khi chạy.';
const CEP_ERROR = 'EvalScript error.';   // what evalScript answers when a script throws

// Loads one file. A top-level statement: inside a function, its functions could end up
// local instead of global.
function loadScript(file) {
    return `$.evalFile(new File(decodeURIComponent("${encodeURIComponent(file)}")));"OK"`;
}

function commandScript(command, args) {
    return `runCommand(${command},"${encodeURIComponent(JSON.stringify(args))}")`;
}

// A command's value from its encoded reply, or an error with a message for the user.
function parseReply(raw) {
    if (!raw || raw === CEP_ERROR) throw new Error(HOST_FAILED);
    const reply = JSON.parse(decodeURIComponent(raw));
    if (!reply.ok) throw new Error(reply.error);
    return reply.value;
}

function evalScript(cep, script) {
    return new Promise(resolve => { cep.evalScript(script, resolve); });
}

// Loads the host files, one at a time so an error can name its file.
async function loadHost(cep, files) {
    if (!cep) throw new Error(NOT_IN_ILLUSTRATOR);
    const folder = cep.getSystemPath('extension') + '/host/';
    for (const file of files) {
        if (await evalScript(cep, loadScript(folder + file)) !== 'OK') throw new Error(`${HOST_FAILED} (${file})`);
    }
}

async function callHost(cep, command, ...args) {
    if (!cep) throw new Error(NOT_IN_ILLUSTRATOR);
    return parseReply(await evalScript(cep, commandScript(command, args)));
}

module.exports = { NOT_IN_ILLUSTRATOR, HOST_FAILED, loadScript, commandScript, parseReply, loadHost, callHost };
