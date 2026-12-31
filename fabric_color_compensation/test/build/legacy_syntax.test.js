'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { requireLegacySyntax } = require('../../src/build/legacy_syntax');

test('requireLegacySyntax accepts old syntax', () => {
    for (const code of ['// Đỏ { a }\nfunction f(a) { var o = { a: a, x: [a, 1] }; return o.x; }', 'function f(a) { if (a) { g(a); } }', 'var o = { f: function (a) { return a; } };']) {
        requireLegacySyntax(code, 'a.jsx');
    }
});

test('requireLegacySyntax refuses newer syntax, naming the file', () => {
    for (const code of ['let a = 1;', 'var f = () => 1;', 'var s = `a${1}`;', 'var o = { f() {} };', 'var o = { a: 1, get b() { return 1; } };', 'var o = { a };', 'var o = { b: 1, a };', 'function f(a = 1) {}']) {
        assert.throws(() => requireLegacySyntax(code, 'a.jsx'), /^Error: a\.jsx: /, code);
    }
});
