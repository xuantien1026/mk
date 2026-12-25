'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makePaint } = require('../../src/elements/element');
const { paintSetupOps, paintOperator } = require('../../src/writer/paint_ops');

const BLACK = [0, 0, 0, 1], CYAN = [1, 0, 0, 0];

test('paintSetupOps sets fill, stroke colour and stroke width', () => {
    assert.deepEqual(paintSetupOps(makePaint({ fill: BLACK, stroke: CYAN, strokeWidth: 0.5 })), ['0 0 0 1 k', '1 0 0 0 K', '0.5 w']);
});

test('paintSetupOps sets nothing for an unpainted shape', () => {
    assert.deepEqual(paintSetupOps(makePaint()), []);
});

test('paintOperator for every combination', () => {
    const cases = [
        [{ fill: BLACK, stroke: CYAN }, 'B'], [{ fill: BLACK, stroke: CYAN, evenOdd: true }, 'B*'],
        [{ fill: BLACK }, 'f'], [{ fill: BLACK, evenOdd: true }, 'f*'],
        [{ stroke: CYAN }, 'S'], [{ stroke: CYAN, evenOdd: true }, 'S'],
        [{}, 'n']
    ];
    for (const [p, expected] of cases) assert.equal(paintOperator(makePaint(p)), expected, JSON.stringify(p));
});
