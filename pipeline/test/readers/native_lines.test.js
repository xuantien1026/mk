'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const L = require('../../src/readers/native_lines');

test('splitLines handles CRLF, CR and LF', () => {
    assert.deepEqual(L.splitLines('a\r\nb\rc\nd'), ['a', 'b', 'c', 'd']);
});

test('prefixed lines and their text', () => {
    assert.equal(L.isPrefixed('%_0 0 m'), true);
    assert.equal(L.isPrefixed('0 0 m'), false);
    assert.equal(L.unprefixed('%_0 0 m'), '0 0 m');
    assert.equal(L.unprefixed('0 0 m'), '0 0 m');
});

test('isArtDictionary', () => {
    assert.equal(L.isArtDictionary('%_/ArtDictionary :'), true);
    assert.equal(L.isArtDictionary('%_/Dictionary :'), false);
});

test('uidOf reads the id of a XMLUID line', () => {
    assert.equal(L.uidOf('%_/XMLUID : (S_x5F_SAU) ; (AI10_ArtUID) ,'), 'S_x5F_SAU');
    assert.equal(L.uidOf('%_/XMLUID : (Layer 1) ; (AI10_LayerUID)'), null);
});

test('decodeUid unescapes characters and drops the uniqueness suffix', () => {
    assert.equal(L.decodeUid('S_x5F_SAU'), 'S_SAU');
    assert.equal(L.decodeUid('_x31__x5F_KID_x5F_SAU'), '1_KID_SAU');
    assert.equal(L.decodeUid('S_x5F_SAU_00000049186907888559610190000000846797922471645621_'), 'S_SAU');
    assert.equal(L.decodeUid('B_x1EA0_O'), 'BẠO');
});

test('parseSegment reads every segment operator, in either case', () => {
    assert.deepEqual(L.parseSegment('1 2 m'), { op: 'm', values: [1, 2] });
    assert.deepEqual(L.parseSegment('1 2 L'), { op: 'l', values: [1, 2] });
    assert.deepEqual(L.parseSegment('1 2 3 4 5 6 C'), { op: 'c', values: [1, 2, 3, 4, 5, 6] });
    assert.deepEqual(L.parseSegment('1 2 3 4 v'), { op: 'v', values: [1, 2, 3, 4] });
    assert.deepEqual(L.parseSegment('-1.5 .5 3e2 4 Y'), { op: 'y', values: [-1.5, 0.5, 300, 4] });
});

test('parseSegment rejects other lines', () => {
    assert.equal(L.parseSegment('0 0 0 1 k'), null);       // not a segment operator
    assert.equal(L.parseSegment('1 2 3 m'), null);         // wrong operand count
    assert.equal(L.parseSegment('1 x m'), null);           // not a number
    assert.equal(L.parseSegment(''), null);
});

test('paintOp only accepts the asked prefixing', () => {
    assert.equal(L.paintOp('%_f', true), 'f');
    assert.equal(L.paintOp('%_f', false), null);
    assert.equal(L.paintOp('B', false), 'B');
    assert.equal(L.paintOp('%_fx', true), null);
    assert.equal(L.paintOp('%_k', true), null);
});

test('what each paint operator does', () => {
    assert.equal(L.closesPath('f'), true);
    assert.equal(L.closesPath('F'), false);
    assert.deepEqual(['n', 'f', 's', 'b'].map(L.fills), [false, true, false, true]);
    assert.deepEqual(['N', 'F', 'S', 'B'].map(L.strokes), [false, false, true, true]);
});

test('parseColor reads fill and stroke CMYK', () => {
    assert.deepEqual(L.parseColor('0.746 0.676 0.668 0.898 k'), { target: 'fill', cmyk: [0.746, 0.676, 0.668, 0.898] });
    assert.deepEqual(L.parseColor('0 0 0 1 K'), { target: 'stroke', cmyk: [0, 0, 0, 1] });
});

test('parseColor rejects other lines', () => {
    assert.equal(L.parseColor('0 0 0 k'), null);
    assert.equal(L.parseColor('a b c d k'), null);
    assert.equal(L.parseColor('1 2 3 4 5 6 C'), null);
});

test('parseLineWidth', () => {
    assert.equal(L.parseLineWidth('0.567 w'), 0.567);
    assert.equal(L.parseLineWidth('x w'), null);
    assert.equal(L.parseLineWidth('1 2 m'), null);
});
