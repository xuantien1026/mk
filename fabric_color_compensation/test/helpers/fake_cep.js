// Adobe's panel object, answering from a real host environment: evalScript runs the
// script there, and $.evalFile only records what it was asked to load (makeHostEnv has
// loaded the files already).
'use strict';

const vm = require('node:vm');
const { makeHostEnv } = require('./host_env');

const FOLDER = 'file:///C:/Bù%20màu';

function File(name) {
    return { name };
}

// missing: a host file whose loading fails. globals: more of Illustrator.
function makeFakeCep({ version = '27.0', missing, globals } = {}) {
    const loaded = [];
    const evalFile = file => {
        if (missing && file.name.endsWith(missing)) throw new Error('no such file');
        loaded.push(file.name);
    };
    const env = makeHostEnv({ app: { version }, File, $: { evalFile }, ...globals });
    const run = script => {
        try { return vm.runInContext(script, env); } catch { return 'EvalScript error.'; }
    };
    return { loaded, getSystemPath: () => FOLDER, evalScript: (script, done) => done(run(script)) };
}

module.exports = { FOLDER, makeFakeCep };
