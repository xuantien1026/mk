'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makeHostEnv } = require('../../helpers/host_env');
const { assertSame } = require('../../helpers/same');
const { cmyk, pattern, readColor } = require('../../helpers/fake_doc');
const { art, piece, tracingEnv } = require('../../helpers/fake_tracing');

const WHITE = cmyk(0, 0, 0, 0), BLACK = cmyk(0, 0, 0, 100);
const { globals } = tracingEnv([], []);
const env = makeHostEnv(globals);

test('setTracingOptions: a threshold per tone, and versions without fidelities', () => {
    const light = {}, dark = { set pathFidelity(_) { throw new Error('no'); } };
    env.setTracingOptions(light, false);
    env.setTracingOptions(dark, true);
    assert.deepEqual([light.threshold, light.pathFidelity, dark.threshold, dark.fills], [90, 90, 170, true]);
});

test('expandTracing tries again once Illustrator has drawn the tracing', () => {
    let drawn = false;
    const tracing = { expandTracing() { if (!drawn) throw new Error('not ready'); return 'art'; } };
    const again = makeHostEnv({ ...globals, app: { redraw() { drawn = true; } } });
    assert.equal(again.expandTracing(tracing), 'art');
    assert.equal(again.expandTracing(tracing), 'art');
});

test('isTone: light or dark, in CMYK or RGB; nothing for pieces without a plain colour', () => {
    const rgb = red => ({ typename: 'RGBColor', red });
    const tones = p => [env.isTone(p, false), env.isTone(p, true)];
    assert.deepEqual([WHITE, BLACK, rgb(255), rgb(0), pattern()].map(c => tones(piece(c))), [[true, false], [false, true], [true, false], [false, true], [false, false]]);
    assert.deepEqual(tones(art('PathItem', { filled: false })), [false, false]);
    assert.deepEqual(tones(art('CompoundPathItem', { pathItems: [piece(BLACK)] })), [false, true]);
    assert.deepEqual(tones(art('CompoundPathItem', { pathItems: [] })), [false, false]);
});

test('collectPieces leaves out the other tone and what reaches the picture’s edge', () => {
    const a = piece(BLACK), b = piece(BLACK), edges = [[-1, 9, 9, 1], [1, 11, 9, 1], [1, 9, 11, 1], [1, 9, 9, -1]].map(box => piece(BLACK, box));
    const traced = art('GroupItem', { pageItems: [a, piece(WHITE), ...edges, art('GroupItem', { pageItems: [b] })] });
    assert.deepEqual([...env.collectPieces(traced, true, [0, 10, 10, 0], [])], [a, b]);
});

test('traceTone moves the pieces into the group, white, and removes the rest', () => {
    for (const [dark, color, backdrop] of [[true, BLACK, [0, 0, 0, 0]], [false, WHITE, [0, 0, 0, 100]]]) {
        const image = art('RasterItem'), hole = art('CompoundPathItem', { pathItems: [piece(color)], geometricBounds: [2, 8, 8, 2] });
        const { doc, globals: g, shots } = tracingEnv([image], [[piece(color), hole]]), layer = doc.layers.add(), group = layer.groupItems.add();
        assert.equal(makeHostEnv(g).traceTone(doc, image, layer, dark, group), 2);
        assertSame([group.pageItems.map(p => p.typename), readColor(group.pageItems[0].fillColor), readColor(hole.pathItems[0].fillColor)], [['PathItem', 'CompoundPathItem'], [0, 0, 0, 0], [0, 0, 0, 0]]);
        assertSame(readColor(shots[0].backdrop), backdrop);
    }
});

test('removeIfThere: a group that went by itself is fine', () => {
    env.removeIfThere({ remove() { throw new Error('gone'); } });
});
