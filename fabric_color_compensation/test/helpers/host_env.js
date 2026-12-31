// Runs the ExtendScript files as Illustrator would: together, in one global scope, and
// without the built-ins ExtendScript lacks. So a host file that calls [].map or ''.trim
// fails its tests instead of failing in Illustrator.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { pathToFileURL } = require('node:url');
const { HOST_FILES } = require('../../src/host/files');
const { hostSource } = require('../../src/build/build');

const ROOT = path.join(__dirname, '..', '..');

// What JavaScript had in 1999 (ES3), for the built-ins that have grown since.
const ES3_MEMBERS = {
    'Array.prototype': 'constructor length concat join pop push reverse shift slice sort splice toString toLocaleString unshift',
    'String.prototype': 'constructor length charAt charCodeAt concat indexOf lastIndexOf localeCompare match replace search slice split substr substring toLocaleLowerCase toLocaleUpperCase toLowerCase toUpperCase toString valueOf',
    'Function.prototype': 'constructor length name apply call toString',
    Array: 'length name prototype',
    Object: 'length name prototype',
    Number: 'length name prototype MAX_VALUE MIN_VALUE NaN NEGATIVE_INFINITY POSITIVE_INFINITY',
    Math: 'E LN10 LN2 LOG10E LOG2E PI SQRT1_2 SQRT2 abs acos asin atan atan2 ceil cos exp floor log max min pow random round sin sqrt tan',
    Date: 'length name prototype parse UTC'
};
const NEWER_GLOBALS = ['JSON', 'Map', 'Set', 'WeakMap', 'WeakSet', 'Promise', 'Symbol', 'Reflect', 'Proxy'];

function removeNewerBuiltIns(context) {
    for (const [name, members] of Object.entries(ES3_MEMBERS)) {
        const object = vm.runInContext(name, context);
        const keep = members.split(' ');
        for (const key of Object.getOwnPropertyNames(object)) {
            if (!keep.includes(key)) Reflect.deleteProperty(object, key);   // a few constants cannot be deleted
        }
    }
    for (const name of NEWER_GLOBALS) vm.runInContext(`delete globalThis.${name}`, context);
}

// The file:// name is what makes Node count the file in the coverage report.
function runHostFile(context, name) {
    const file = hostSource(ROOT, name);
    new vm.Script(fs.readFileSync(file, 'utf8'), { filename: pathToFileURL(file).href }).runInContext(context);
}

// A global scope with every host file loaded. globals: Illustrator's objects (app, ...).
function makeHostEnv(globals = {}) {
    const context = vm.createContext({ ...globals });
    removeNewerBuiltIns(context);
    for (const name of HOST_FILES) runHostFile(context, name);
    return context;
}

module.exports = { ROOT, makeHostEnv };
