'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadPdf } = require('../../../src/readers/pdf');
const { readNativeText } = require('../../../src/readers/ai_private');
const { readRapShapes } = require('../../../src/readers/rap');
const { requireGarment } = require('../../../src/domain/garment');
const { visibleBounds } = require('../../../src/elements/visible_bounds');
const { blockFont } = require('../../helpers/fonts');
const { readStep2Design } = require('../../../src/workflows/xep_don_so_luong/run');
const { sideOf, sizeParts, quantityParts } = require('../../../src/workflows/xep_don_so_luong/pieces');
const { designBytes, rapBytes } = require('./fixtures');

async function context() {
    const design = await readStep2Design(await designBytes());
    const shapes = readRapShapes(readNativeText(await loadPdf(await rapBytes())));
    return { design, garment: requireGarment([...design.keys()]), context: { design, shapes, variants: {}, font: blockFont().font, rapName: 'R.ai' } };
}

test('sideOf drops the size from a part\'s name', () => {
    assert.equal(sideOf({ name: '3 KID_RIGHT_PANT_2' }, '3 KID'), 'RIGHT_PANT_2');
});

test('sizeParts rebuilds a size\'s parts, in print order, each standing alone at the size\'s shape', async () => {
    const { garment, context: ctx } = await context();
    const parts = sizeParts(ctx, garment, 'M');
    assert.deepEqual(parts.map(p => p.side), ['FRONT', 'BACK', 'LEFT_PANT', 'RIGHT_PANT']);
    assert.deepEqual(parts.map(p => p.element.name), ['M_FRONT', 'M_BACK', 'M_LEFT_PANT', 'M_RIGHT_PANT']);
    const b = visibleBounds(parts[0].element);
    assert.ok(Math.abs(b.right - b.left - 201) < 1e-9, 'the 200 pt shape and its 1 pt cut line');
});

test('quantityParts: size by size, every piece\'s shirt parts, then every piece\'s pant parts', () => {
    const el = side => ({ side, element: side });
    const partsBySize = new Map([['S', [el('FRONT'), el('BACK'), el('LEFT_PANT')]], ['M', [el('FRONT'), el('LEFT_PANT')]]]);
    const parts = quantityParts(partsBySize, new Map([['M', 2], ['S', 1]]));
    assert.deepEqual(parts.map(p => p.label), ['M_1_FRONT', 'M_2_FRONT', 'M_1_LEFT_PANT', 'M_2_LEFT_PANT', 'S_1_FRONT', 'S_1_BACK', 'S_1_LEFT_PANT']);
    assert.deepEqual(parts[1], { key: 'M_FRONT', element: 'FRONT', label: 'M_2_FRONT', item: { size: 'M', n: 2, side: 'FRONT', element: 'FRONT' } });
});
