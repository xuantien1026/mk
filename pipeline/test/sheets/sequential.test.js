'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mm } = require('../../src/domain/units');
const { SHEET_SPEC } = require('../../src/sheets/spec');
const { emptyLayout, addSheet, put, layoutSequential } = require('../../src/sheets/sequential');

const CM = mm(10), G = SHEET_SPEC.gap, W = SHEET_SPEC.width, H = SHEET_SPEC.height;
const part = (wCm, hCm, id) => ({ w: wCm * CM, h: hCm * CM, label: id, item: id });
const at = (layout, id) => layout.placements.find(p => p.item === id);
const near = (a, b) => Math.abs(a - b) < 1e-6;

// Every part inside its sheet, any two parts on a sheet at least a gap apart.
function assertValid(layout, parts) {
    const size = Object.fromEntries(parts.map(p => [p.item, p]));
    const ps = layout.placements, eps = 1e-6;
    for (const p of ps) {
        const s = size[p.item];
        assert.ok(p.x >= -eps && p.y >= -eps && p.x + s.w <= W + eps && p.y + s.h <= H + eps, `${p.item} inside the sheet`);
    }
    for (let i = 0; i < ps.length; i++) {
        for (let j = i + 1; j < ps.length; j++) {
            const a = ps[i], b = ps[j];
            if (a.sheet !== b.sheet) continue;
            const sa = size[a.item], sb = size[b.item], g = G - eps;
            assert.ok(a.x + sa.w + g <= b.x || b.x + sb.w + g <= a.x || a.y + sa.h + g <= b.y || b.y + sb.h + g <= a.y,
                `${a.item} and ${b.item} are a gap apart`);
        }
    }
}

test('the layout pieces: a sheet\'s free space is the grown sheet; put records and occupies', () => {
    const layout = emptyLayout();
    assert.equal(addSheet(layout, SHEET_SPEC), 0);
    put(layout, 0, 0, 0, part(10, 10, 'a'), SHEET_SPEC);
    assert.deepEqual(layout.placements, [{ sheet: 0, x: 0, y: 0, rot: 0, item: 'a' }]);
    assert.equal(layout.free[0].length, 2);
});

test('main parts go left to right in order, wrapping onto a shelf below the tallest', () => {
    const layout = layoutSequential([part(70, 80, 'F'), part(70, 90, 'B'), part(40, 100, 'P')], []);
    assert.equal(layout.sheets, 1);
    assert.deepEqual([at(layout, 'F').x, at(layout, 'F').y], [0, 0]);
    assert.ok(near(at(layout, 'B').x, 70 * CM + G) && at(layout, 'B').y === 0);
    assert.equal(at(layout, 'P').x, 0);
    assert.ok(near(at(layout, 'P').y, 90 * CM + G));
});

test('a part filling the rest of a row or sheet exactly still fits', () => {
    const parts = [part(100, 200, 'a'), { w: W - 100 * CM - G, h: 200 * CM, label: 'b', item: 'b' },
        { w: 10 * CM, h: H - 200 * CM - G, label: 'c', item: 'c' }];
    const layout = layoutSequential(parts, []);
    assert.equal(layout.sheets, 1);
    assert.equal(at(layout, 'b').y, 0);
    assert.ok(near(at(layout, 'c').y, 200 * CM + G));
});

test('a shelf that does not fit the sheet starts a new sheet', () => {
    const layout = layoutSequential([part(150, 300, 'a'), part(150, 250, 'b')], []);
    assert.equal(layout.sheets, 2);
    assert.deepEqual([at(layout, 'b').sheet, at(layout, 'b').x, at(layout, 'b').y], [1, 0, 0]);
});

test('sleeves fill the gap under a shorter part, one after another', () => {
    const parts = [part(60, 100, 'tall'), part(90, 40, 'short'), part(150, 300, 'next')];
    const sleeves = [part(30, 50, 'L'), part(30, 50, 'R')];
    const layout = layoutSequential(parts, sleeves);
    assertValid(layout, [...parts, ...sleeves]);
    assert.equal(layout.sheets, 1);
    const L = at(layout, 'L'), R = at(layout, 'R');
    assert.ok(near(L.x, 60 * CM + G) && near(L.y, 40 * CM + G));
    assert.ok(near(R.x, L.x + 30 * CM + G) && R.y === L.y);
});

test('sleeves stack down a narrow gap', () => {
    const parts = [part(120, 200, 'wide'), part(150, 290, 'next')];
    const sleeves = [part(30, 80, 'L'), part(30, 80, 'R')];
    const layout = layoutSequential(parts, sleeves);
    assertValid(layout, [...parts, ...sleeves]);
    const L = at(layout, 'L'), R = at(layout, 'R');
    assert.ok(near(L.x, 120 * CM + G) && L.y === 0);
    assert.ok(R.x === L.x && near(R.y, 80 * CM + G));
});

test('sleeves go to the earliest sheet with room, and to a new sheet when none has', () => {
    const full = { w: W, h: H, label: 'full', item: 'full' };
    const sleeves = [part(40, 60, 'L1'), part(40, 60, 'R1')];
    let layout = layoutSequential([full, part(150, 100, 'half')], sleeves);
    assert.equal(layout.sheets, 2);
    assert.equal(at(layout, 'L1').sheet, 1);
    layout = layoutSequential([full], sleeves);
    assert.equal(layout.sheets, 2);
    assert.deepEqual([at(layout, 'L1').sheet, at(layout, 'L1').x, at(layout, 'L1').y], [1, 0, 0]);
    assert.equal(at(layout, 'R1').sheet, 1);
});

test('sleeves alone still get a sheet; nothing at all gives no sheet', () => {
    const layout = layoutSequential([], [part(40, 60, 'L'), part(40, 60, 'R')]);
    assert.equal(layout.sheets, 1);
    assert.equal(layout.placements.length, 2);
    assert.deepEqual(layoutSequential([], []), { sheets: 0, placements: [] });
});

test('an oversized part or sleeve is an error naming it', () => {
    assert.throws(() => layoutSequential([part(160, 10, 'Áo size M (FRONT)')], []), /Áo size M \(FRONT\)/);
    assert.throws(() => layoutSequential([], [part(10, 501, 'Áo size M (LEFT_SLEEVE)')]), /LEFT_SLEEVE/);
});

test('a realistic order mix never overlaps or leaves the sheet', () => {
    const parts = [], sleeves = [];
    let seed = 42;
    const rnd = (lo, hi) => { seed = (seed * 1103515245 + 12345) % 2147483648; return lo + (hi - lo) * seed / 2147483648; };
    for (let n = 0; n < 40; n++) {
        parts.push(part(rnd(50, 75), rnd(65, 85), `F${n}`), part(rnd(50, 75), rnd(65, 85), `B${n}`));
        for (let k = 0; k < 4; k++) parts.push(part(rnd(25, 35), rnd(90, 110), `P${n}_${k}`));
        sleeves.push(part(rnd(35, 45), rnd(45, 60), `L${n}`), part(rnd(35, 45), rnd(45, 60), `R${n}`));
    }
    const layout = layoutSequential(parts, sleeves);
    assertValid(layout, [...parts, ...sleeves]);
    assert.equal(layout.placements.length, parts.length + sleeves.length);
});
