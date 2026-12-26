'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parseOps } = require('../../src/readers/content_ops');
const { initialState, STATE_OPS, shownBytes, movedLine, drawingEvents } = require('../../src/readers/page_drawing');

const events = (text, names) => drawingEvents(parseOps(text), names);

test('initialState: identity, black, 1 pt lines, no font', () => {
    const s = initialState();
    assert.deepEqual([s.ctm, s.fill, s.stroke, s.lineWidth, s.font, s.hscale], [[1, 0, 0, 1, 0, 0], [0], [0], 1, null, 100]);
});

test('the colour operators keep colours as written; a colour space change forgets them', () => {
    const s = initialState();
    assert.deepEqual(STATE_OPS.rg(s, [1, 0, 0]).fill, [1, 0, 0]);
    assert.deepEqual(STATE_OPS.RG(s, [1, 0, 0]).stroke, [1, 0, 0]);
    assert.deepEqual(STATE_OPS.G(s, [0.5]).stroke, [0.5]);
    assert.equal(STATE_OPS.CS(s, ['/CS0']).stroke, null);
    assert.equal(STATE_OPS.cs(s, ['/CS0']).fill, null);
    assert.deepEqual(STATE_OPS.SC(s, [0, 0, 0, 1]).stroke, [0, 0, 0, 1]);
    assert.deepEqual(STATE_OPS.SCN(s, [0.2, '/P0']).stroke, [0.2]);
    assert.deepEqual(STATE_OPS.sc(s, [0.3]).fill, [0.3]);
    assert.deepEqual(STATE_OPS.scn(s, [0, 0, 0, 1]).fill, [0, 0, 0, 1]);
});

test('shownBytes: a string, or TJ\'s strings without the kerning', () => {
    assert.equal(shownBytes({ op: 'Tj', args: [{ string: 'ab' }] }), 'ab');
    assert.equal(shownBytes({ op: 'TJ', args: [[{ string: 'a' }, -20, { string: 'b' }]] }), 'ab');
    assert.equal(shownBytes({ op: '"', args: [1, 2, { string: 'c' }] }), 'c');
});

test('movedLine: Td and TD move by the offset, T* \' and " by the leading; others do not move', () => {
    assert.deepEqual(movedLine('Td', [2, 3], [1, 0, 0, 1, 10, 10], 0), [1, 0, 0, 1, 12, 13]);
    assert.deepEqual(movedLine('T*', [], [1, 0, 0, 1, 0, 0], 5), [1, 0, 0, 1, 0, -5]);
    assert.equal(movedLine('Tj', [], [1, 0, 0, 1, 0, 0], 5), null);
});

test('paths are reported with their paint operator, colours, width, matrix and layer', () => {
    const ev = events('/OC /MC0 BDC q 2 0 0 2 0 0 cm 3 w 0 0 0 1 K 0 0 m 1 1 l S Q 0 0 1 1 re n f* EMC /P BMC 0.5 g B EMC', { '/MC0': 'SO' });
    assert.deepEqual(ev.map(e => [e.op, e.layer]), [['S', 'SO'], ['f*', 'SO'], ['B', null]]);
    assert.deepEqual([ev[0].ctm, ev[0].lineWidth, ev[0].stroke], [[2, 0, 0, 2, 0, 0], 3, [0, 0, 0, 1]]);
    assert.deepEqual([ev[1].ctm, ev[1].lineWidth], [[1, 0, 0, 1, 0, 0], 1], 'Q restores the state');
    assert.deepEqual(ev[2].fill, [0.5]);
});

test('an unnamed /OC layer reports its tag; the outermost layer owns nested marked content', () => {
    const ev = events('/OC /MC9 BDC /OC /MC0 BDC f EMC EMC /OC /MC0 BDC /Span <</MCID 1>> BDC f EMC EMC', { '/MC0': 'TEN' });
    assert.deepEqual(ev.map(e => e.layer), ['/MC9', 'TEN']);
});

test('shown text: its block, bytes and text-space-to-page matrix, through every text operator', () => {
    const ev = events(`q 1 0 0 1 100 0 cm BT /T1 12 Tf 50 Tz 2 Tr 1 Ts 2 Tc 3 Tw 14 TL
        1 0 0 1 10 20 Tm (a) Tj 5 0 Td [(b) -10 (c)] TJ T* (d) ' 0 -7 TD 4 5 (e) " ET Q BT (f) Tj ET Q`);
    assert.deepEqual(ev.map(e => [e.block, e.bytes, e.matrix[4], e.matrix[5]]), [
        [0, 'a', 110, 20], [0, 'bc', 115, 20], [0, 'd', 115, -8], [0, 'e', 115, -22], [1, 'f', 0, 0]
    ]);
    const a = ev[0];
    assert.deepEqual([a.font, a.size, a.hscale, a.mode, a.rise, a.charSpacing, a.wordSpacing, a.leading], ['/T1', 12, 50, 2, 1, 2, 3, 14]);
    assert.deepEqual([ev[3].leading, ev[3].wordSpacing, ev[3].charSpacing], [7, 4, 5]);
});

test('an unbalanced Q keeps the state', () => {
    assert.deepEqual(events('Q 3 w S')[0].lineWidth, 3);
});
