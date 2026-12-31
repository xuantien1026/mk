// Illustrator's ExtendScript stops at the JavaScript of 1999, and a file with newer syntax
// only fails there, at run time. This finds it at build time.
'use strict';

const esbuild = require('esbuild');

function print(code, target) {
    return esbuild.transformSync(code, { target, logLevel: 'silent' }).code;
}

// Throws when code needs syntax newer than ES5: either esbuild cannot write it as ES5
// (let, const), or writing it as ES5 changes it (arrow functions, template strings).
function requireLegacySyntax(code, file) {
    let legacy;
    try {
        legacy = print(code, 'es5');
    } catch (e) {
        throw new Error(`${file}: ${e.message}`);
    }
    if (legacy !== print(code, 'esnext')) throw new Error(`${file}: uses syntax ExtendScript does not have`);
}

module.exports = { requireLegacySyntax };
