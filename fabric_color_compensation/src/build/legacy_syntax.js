// Illustrator's ExtendScript stops at the JavaScript of 1999, and a file with newer syntax
// only fails there, at run time. This finds it at build time.
'use strict';

const esbuild = require('esbuild');

// esbuild itself shortens { a: a } to { a } when it prints, so object literals are kept out
// of the comparison (object-extensions) and looked at separately.
function print(code, target) {
    return esbuild.transformSync(code, { target, supported: { 'object-extensions': false }, logLevel: 'silent' }).code;
}

const COMMENTS = /\/\*[^]*?\*\/|\/\/.*$/gm;
const SHORT_PROPERTY = /\{\s*[\w$]+\s*[,}]|,\s*[\w$]+\s*\}/;                // { a } or { b: 1, a }
const METHOD = /[{,]\s*(?:(?:get|set)\s+)?[\w$]+\s*\([^()]*\)\s*\{/;        // { f() {} }

function hasNewObjectSyntax(code) {
    const source = code.replace(COMMENTS, '');
    return SHORT_PROPERTY.test(source) || METHOD.test(source.replace(/\b(if|for|while|switch|catch|with|function)\s*\(/g, '$1 ;('));
}

// Whether esbuild cannot write the code as ES5 (let, const) or has to change it to (arrow
// functions, template strings).
function needsNewerThanEs5(code) {
    try {
        return print(code, 'es5') !== print(code, 'esnext');
    } catch {
        return true;
    }
}

function requireLegacySyntax(code, file) {
    if (needsNewerThanEs5(code) || hasNewObjectSyntax(code)) throw new Error(`${file}: uses syntax ExtendScript does not have`);
}

module.exports = { requireLegacySyntax };
