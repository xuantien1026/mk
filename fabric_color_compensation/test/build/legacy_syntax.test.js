'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { requireLegacySyntax } = require('../../src/build/legacy_syntax');

test('requireLegacySyntax accepts old syntax', () => {
    requireLegacySyntax('// Đỏ\nfunction f(a) { var o = { x: [a, 1] }; return o.x; }', 'a.jsx');
});

test('requireLegacySyntax refuses newer syntax, naming the file', () => {
    for (const code of ['let a = 1;', 'var f = () => 1;', 'var s = `a${1}`;', 'var o = { f() {} };', 'function f(a = 1) {}']) {
        assert.throws(() => requireLegacySyntax(code, 'a.jsx'), /^Error: a\.jsx: /, code);
    }
});
