// The panel runs in the browser inside Illustrator, which can be years old. esbuild
// rewrites newer syntax for it but not calls to newer built-ins, so those are refused.
'use strict';

// Methods newer than Chrome 74 that are easy to reach for.
const NEWER_METHODS = Object.freeze([
    'at', 'findLast', 'findLastIndex', 'replaceAll', 'matchAll', 'toSorted', 'toReversed', 'toSpliced',
    'hasOwn', 'groupBy', 'allSettled', 'any', 'replaceChildren', 'randomUUID'
]);

function newerCalls(code) {
    return code.match(new RegExp(`\\.(${NEWER_METHODS.join('|')})\\(|\\bstructuredClone\\(`, 'g')) || [];
}

function requireOldBuiltIns(code) {
    const calls = newerCalls(code);
    if (calls.length) throw new Error(`panel.js calls what older versions of Illustrator do not have: ${[...new Set(calls)].join(' ')}`);
}

module.exports = { newerCalls, requireOldBuiltIns };
