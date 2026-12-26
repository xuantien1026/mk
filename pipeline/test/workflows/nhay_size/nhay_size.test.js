'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mm } = require('../../../src/domain/units');
const { pathBounds } = require('../../../src/geometry/path');
const { elementBounds } = require('../../../src/elements/bounds');
const { findElements } = require('../../../src/elements/walk');
const { SHEET } = require('../../../src/layout/sheet');
const { partBuilder, nhaySize } = require('../../../src/workflows/nhay_size/nhay_size');
const { SLEEVES } = require('../../../src/workflows/nhay_size/rows');
const { blockFont } = require('../../helpers/fonts');
const { rapShape, rapShapes, designParts } = require('../../helpers/garment');

const { font } = blockFont();
const SHIRT_PARTS = ['THAN_TRUOC', 'THAN_SAU', 'TAY_TRAI', 'TAY_PHAI'];
const SHIRT_SHAPES = [['TRUOC', 'TIM'], ['TRUOC', 'TRON'], ['SAU', null], ['TAY', 'BO']];
const parts = tree => findElements(tree, el => el.info !== undefined).map(f => ({ ...f.element.info, name: f.element.name, box: elementBounds(f.element, f.outer) }));

test('partBuilder builds a size\'s part on the chosen style, mirrored for right-hand parts', () => {
    const shapes = rapShapes(['S'], [['TAY', 'BO']]);
    const context = { design: designParts(SHIRT_PARTS), shapes, variants: { TAY: 'BO' }, font, rapName: 'r.ai' };
    const [left, right] = SLEEVES.map(partBuilder(context, 'S'));
    assert.equal(left.name, 'S_LEFT_SLEEVE');
    assert.deepEqual(right.info, { size: 'S', part: 'TAY_PHAI', shape: 'S_TAY_BO' });
    const mask = el => el.children[0].mask;
    assert.deepEqual(pathBounds(mask(right)), pathBounds(mask(left)));
    assert.notDeepEqual(mask(right).subpaths[0].start, mask(left).subpaths[0].start);
});

test('partBuilder puts the order code on the SIZE label after the size', () => {
    const shapes = rapShapes(['S'], [['TAY', 'BO']]);
    const context = { design: designParts(SHIRT_PARTS), shapes, variants: { TAY: 'BO' }, font, rapName: 'r.ai' };
    const label = part => elementBounds(part.children[0].children.at(-1));
    const plain = label(partBuilder(context, 'S')(SLEEVES[0]));
    const coded = label(partBuilder({ ...context, orderCode: 'MLX' }, 'S')(SLEEVES[0]));
    assert.ok(coded.right - coded.left > 3 * (plain.right - plain.left), '"S - MLX" is much wider than "S"');
});

test('nhaySize: every size\'s parts, in order, on the variants chosen', () => {
    const shapes = rapShapes(['S', 'M'], SHIRT_SHAPES);
    const { tree, variants } = nhaySize({ design: designParts(SHIRT_PARTS), shapes, sizes: ['S', 'M'], requested: { TRUOC: 'TIM' }, font });
    assert.equal(variants.TRUOC, 'TIM');
    assert.equal(variants.TAY, 'BO');
    assert.deepEqual(parts(tree).map(p => `${p.name}=${p.shape}`), [
        'S_FRONT=S_TRUOC_TIM', 'S_BACK=S_SAU', 'S_LEFT_SLEEVE=S_TAY_BO', 'S_RIGHT_SLEEVE=S_TAY_BO',
        'M_FRONT=M_TRUOC_TIM', 'M_BACK=M_SAU', 'M_LEFT_SLEEVE=M_TAY_BO', 'M_RIGHT_SLEEVE=M_TAY_BO'
    ]);
});

test('nhaySize lays the sizes out down the sheet and crops to them plus the margin', () => {
    const shapes = rapShapes(['S', 'M'], SHIRT_SHAPES);
    const { tree, box, userUnit } = nhaySize({ design: designParts([...SHIRT_PARTS, 'SO_AO']), shapes, sizes: ['S', 'M'], font });
    const p = parts(tree);
    const sTop = Math.max(...p.slice(0, 4).map(x => x.box.top));
    const sBottom = Math.min(...p.slice(0, 4).map(x => x.box.bottom));
    assert.equal(sTop, SHEET.top - SHEET.padding);
    assert.ok(Math.max(...p.slice(4).map(x => x.box.top)) < sBottom);   // M under S
    const used = elementBounds(tree);
    assert.deepEqual(box, { left: used.left - mm(10), bottom: used.bottom - mm(10), right: used.right + mm(10), top: used.top + mm(10) });
    assert.equal(userUnit, 1);
    const so = findElements(tree, el => el.name === 'SO_AO');
    assert.equal(elementBounds(so[0].element, so[0].outer).left, SHEET.padding);
});

test('nhaySize asks for UserUnit 10 when the page is over 14400 pt', () => {
    const big = new Map(['S_SAU', 'S_TRUOC'].map(n => [n, rapShape(n, 200, mm(5200))]));   // 5.2 m tall
    const { userUnit } = nhaySize({ design: designParts(['THAN_TRUOC', 'THAN_SAU']), shapes: big, sizes: ['S'], font });
    assert.equal(userUnit, 10);
});

test('nhaySize stops on a design without a garment or a missing shape', () => {
    assert.throws(() => nhaySize({ design: designParts(['TAY_TRAI']), shapes: new Map(), sizes: ['S'], font }), /File thiết kế không có nhóm thân áo/);
    const shapes = rapShapes(['S'], SHIRT_SHAPES);
    assert.throws(() => nhaySize({ design: designParts(SHIRT_PARTS), shapes, sizes: ['S', 'L'], font, rapName: 'r.ai' }),
        /Không tìm thấy "L_TRUOC_TRON" trong file rập r\.ai/);
    assert.throws(() => nhaySize({ design: designParts(SHIRT_PARTS), shapes, sizes: ['L'], font }), /trong file rập $/);
});
