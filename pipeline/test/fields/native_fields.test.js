'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { dig, framePoint, storyText, anchorOf, pagePoint, fieldWarp, nativeFields } = require('../../src/fields/native_fields');
const N = require('../helpers/native_doc');

const FRAME = { point: [2100, 600], matrix: [1, 0, 0, 1, 50, -20] };
const tree = (storyOptions = {}, frames = [FRAME]) => N.documentTree({
    fonts: ['JerseyM54', 'UTM-HelvetIns'],
    stories: [N.story({ text: 'ĐẠI PHÚ', font: 1, size: 10, style: { 6: 0.8 }, ...storyOptions })],
    frames
});
const BOARDS = [{ origin: [1000, 500], width: 300, height: 200 }, { origin: [2000, 500], width: 300, height: 200 }];

test('dig follows a path, or names what is missing', () => {
    assert.equal(dig({ a: [{ b: 5 }] }, ['a', 0, 'b'], 'b'), 5);
    assert.throws(() => dig({ a: [] }, ['a', 0, 'b'], 'cỡ chữ'), /^Error: Dữ liệu chữ Illustrator: không tìm thấy cỡ chữ \(file lưu bằng phiên bản Illustrator khác\?\)$/);
});

test('framePoint: the anchor written as a point, or as a box with all four corners on it', () => {
    assert.deepEqual(framePoint({ 0: [5, 6] }, 'TEN'), [5, 6]);
    assert.deepEqual(framePoint({ 1: { 0: [5, 6, 5, 6, 5, 6, 5, 6] } }, 'TEN'), [5, 6]);
});

test('framePoint refuses area text and a frame without an anchor', () => {
    assert.throws(() => framePoint({ 1: { 0: [0, 0, 100, 0, 100, 50, 0, 50] } }, 'TEN'), /^Error: Lớp TEN: chữ trong khung \(Area Type\) chưa được hỗ trợ/);
    assert.throws(() => framePoint({ 1: { 0: [5, 6] } }, 'TEN'), /Area Type/);
    assert.throws(() => framePoint({}, 'TEN'), /không tìm thấy điểm đặt chữ/);
});

test('storyText: text without its paragraph end, font name, size, horizontal scale and frame', () => {
    assert.deepEqual(storyText(tree(), 0, 'TEN'), { text: 'ĐẠI PHÚ', font: 'UTM-HelvetIns', size: 10, hscale: 0.8, frame: FRAME });
    assert.equal(storyText(tree({ style: { 7: 1 } }), 0, 'TEN').hscale, 1, 'no horizontal scale written is 100%');
});

test('storyText refuses text that is not centred or is scaled vertically', () => {
    assert.throws(() => storyText(tree({ justification: 0 }), 0, 'TEN'), /^Error: Lớp TEN: chữ phải căn giữa \(Align Center\)\.$/);
    assert.throws(() => storyText(tree({ style: { 7: 1.2 } }), 0, 'TEN'), /Lớp TEN: chữ bị kéo giãn theo chiều dọc/);
});

test('anchorOf: the frame\'s point moved by its matrix; a rotated frame is refused', () => {
    assert.deepEqual(anchorOf(FRAME, 'TEN'), [2150, 580]);
    assert.throws(() => anchorOf({ point: [0, 0], matrix: [0, 1, -1, 0, 0, 0] }, 'TEN'), /Lớp TEN: chữ bị xoay hoặc nghiêng/);
});

test('pagePoint: the artboard holding the point and the point in its own y-up coordinates', () => {
    assert.deepEqual(pagePoint(BOARDS, [2150, 580], 'TEN'), [1, [150, 120]]);
    assert.deepEqual(pagePoint(BOARDS, [1000, 700], 'TEN'), [0, [0, 0]]);
    assert.throws(() => pagePoint(BOARDS, [5000, 580], 'TEN'), /Lớp TEN: chữ nằm ngoài mọi artboard\./);
    assert.throws(() => pagePoint(BOARDS, [1100, 400], 'TEN'), /ngoài mọi artboard/);
});

test('fieldWarp: a visible horizontal Arc bending up; none (or hidden) is null', () => {
    const arc = { visible: true, bend: 0.34, horizontal: 0, vertical: 0, style: 1, rotate: 0 };
    assert.deepEqual(fieldWarp(arc, 'TEN'), { style: 'arc', bend: 0.34 });
    assert.equal(fieldWarp(null, 'TEN'), null);
    assert.equal(fieldWarp({ ...arc, visible: false }, 'TEN'), null);
});

test('fieldWarp refuses every other warp', () => {
    const arc = { visible: true, bend: 0.34, horizontal: 0, vertical: 0, style: 1, rotate: 0 };
    for (const other of [{ style: 2 }, { rotate: 1 }, { horizontal: 0.1 }, { vertical: -0.2 }, { bend: -0.3 }]) {
        assert.throws(() => fieldWarp({ ...arc, ...other }, 'TEN'), /^Error: Lớp TEN: hiệu ứng Warp chưa được hỗ trợ/);
    }
});

const native = (layers, frames = [FRAME]) => N.nativeText(
    N.artboardLines([{ left: 1000, top: 500, width: 300, height: 200 }, { left: 2000, top: 500, width: 300, height: 200 }]),
    N.styleLines('Bent', { bend: 0.34 }),
    N.textDocumentLines(N.documentTree({
        fonts: ['JerseyM54', 'UTM-HelvetIns'],
        stories: [N.story({ text: 'ĐẠI PHÚ', font: 1, size: 10, style: { 6: 0.8 } }), N.story({ text: '3', frame: 1, justification: 0 })],
        frames
    })),
    layers);

test('nativeFields: the named layers\' texts, by page, anchored at their centre', () => {
    const fields = nativeFields(native([N.layerLines('SO', N.textLines(1)), N.layerLines('TEN', N.textLines(0, 'Bent'))], [FRAME, FRAME]), ['TEN']);
    assert.deepEqual([...fields.keys()], [1]);
    assert.deepEqual(fields.get(1).TEN, {
        layer: 'TEN', font: 'UTM-HelvetIns', placeholder: '', text: 'ĐẠI PHÚ',
        matrix: [8, 0, 0, 10, 150, 120], warp: { style: 'arc', bend: 0.34 }
    });
});

test('nativeFields reads only the layers named: an unread layer\'s problems do not matter', () => {
    const second = { point: [1100, 600], matrix: [1, 0, 0, 1, 0, 0] };
    const layers = [N.layerLines('TEN', N.textLines(0, 'Bent')), N.layerLines('SO', N.textLines(1))];
    assert.deepEqual([...nativeFields(native(layers, [FRAME, second]), ['TEN']).keys()], [1]);
    assert.throws(() => nativeFields(native(layers, [FRAME, second]), ['SO']), /Lớp SO: chữ phải căn giữa/);
});

test('nativeFields: nothing to read without the named layers; two texts of a layer on one page is an error', () => {
    assert.equal(nativeFields(N.nativeText(['%_no document here']), ['TEN']).size, 0);
    const twice = native([N.layerLines('TEN', [...N.textLines(0, 'Bent'), ...N.textLines(0, 'Bent')])]);
    assert.throws(() => nativeFields(twice, ['TEN']), /^Error: Lớp TEN: có nhiều hơn một chữ trên trang 2\.$/);
});

test('nativeFields: a plain text keeps warp null', () => {
    const plain = N.nativeText(
        N.artboardLines([{ left: 2000, top: 500, width: 300, height: 200 }]),
        N.textDocumentLines(tree()),
        N.layerLines('TEN', N.textLines(0)));
    assert.equal(nativeFields(plain, ['TEN']).get(0).TEN.warp, null);
});
