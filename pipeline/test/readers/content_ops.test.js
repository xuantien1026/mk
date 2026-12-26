'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readOperand, parseOps } = require('../../src/readers/content_ops');
const { tokenize } = require('../../src/readers/content_lexer');

test('readOperand builds arrays and dictionaries, strings as { string }', () => {
    assert.deepEqual(readOperand(tokenize('[1 (a) [/N]]'), 0), [[1, { string: 'a' }, ['/N']], 7]);
    assert.deepEqual(readOperand(tokenize('<< /A 1 /B [2] >>'), 0)[0], { '/A': 1, '/B': [2] });
});

test('parseOps pairs each operator with the operands before it', () => {
    assert.deepEqual(parseOps('q 1 0 0 1 5 6 cm /OC /MC0 BDC (x) Tj Q'), [
        { op: 'q', args: [] }, { op: 'cm', args: [1, 0, 0, 1, 5, 6] }, { op: 'BDC', args: ['/OC', '/MC0'] },
        { op: 'Tj', args: [{ string: 'x' }] }, { op: 'Q', args: [] }
    ]);
    assert.deepEqual(parseOps('[1 2'), []);
});
