'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { textDocument, topLevelLayers, layerTexts, styleLines: readStyleLines, styleWarp, artboards } = require('../../src/readers/native_doc');
const N = require('../helpers/native_doc');

test('textDocument: the tree from the ASCII85 lines after its key', () => {
    const native = N.nativeText(['%_junk'], N.textDocumentLines({ 0: { 1: 'ĐẠI' }, 1: [1, 2] }));
    assert.deepEqual(textDocument(native), { 0: { 1: 'ĐẠI' }, 1: [1, 2] });
});

test('textDocument: no document, or one without its end, is an error', () => {
    assert.throws(() => textDocument(N.nativeText(['%_x'])), /^Error: Dữ liệu Illustrator: không có dữ liệu chữ \(AI11TextDocument\) \(file lưu bằng phiên bản Illustrator khác\?\)$/);
    assert.throws(() => textDocument(N.nativeText(['%AI11_BeginTextDocument', '%_x'])), /không có dữ liệu chữ/);
    assert.throws(() => textDocument(N.nativeText(['%AI11_BeginTextDocument', '/AI11TextDocument : /ASCII85Decode ,', '%9jqo^'])), /không có điểm kết thúc/);
});

test('topLevelLayers: names and lines; sublayers stay inside, art outside layers is skipped', () => {
    const native = N.nativeText(['outside'], N.layerLines('THAN_SAU', ['a', ...N.layerLines('SUB', ['b'])]), N.layerLines('TEN', ['c']));
    const layers = topLevelLayers(native);
    assert.deepEqual(layers.map(l => l.name), ['THAN_SAU', 'TEN']);
    assert.ok(layers[0].lines.includes('(SUB) Ln') && layers[0].lines.includes('b'));
    assert.ok(!layers[0].lines.includes('(THAN_SAU) Ln'));
    assert.ok(layers[1].lines.includes('c'));
});

test('layerTexts: each text\'s story, frame and the art style set after it', () => {
    const lines = [...N.textLines(2, 'Anon A'), ...N.textLines(0)];
    assert.deepEqual(layerTexts(lines), [{ story: 2, frame: 0, style: 'Anon A' }, { story: 0, frame: 0, style: null }]);
});

test('layerTexts: a text without a story index is an error', () => {
    assert.throws(() => layerTexts(['%_/AI11Text :', '%_0 /FrameIndex ,', '%_;']), /chữ không có StoryIndex/);
});

test('styleWarp: the Warp effect\'s settings, or null for a style without one', () => {
    const native = N.nativeText(N.styleLines('Plain'), N.styleLines('Bent', { bend: 0.34 }), N.styleLines('Off', { bend: 0.5, visible: false, rotate: 1 }));
    assert.equal(styleWarp(native, 'Plain'), null);
    assert.deepEqual(styleWarp(native, 'Bent'), { visible: true, bend: 0.34, vertical: 0, horizontal: 0, style: 1, rotate: 0 });
    assert.deepEqual(styleWarp(native, 'Off'), { visible: false, bend: 0.5, vertical: 0, horizontal: 0, style: 1, rotate: 1 });
});

test('styleLines runs to the end when it is the last style; unknown styles and incomplete warps are errors', () => {
    const native = N.nativeText(['%_(Last) /Name ,', '%_x']);
    assert.deepEqual(readStyleLines(native, 'Last'), ['(Last) /Name ,', 'x']);
    assert.throws(() => styleWarp(native, 'Missing'), /không tìm thấy kiểu \(art style\) "Missing"/);
    const broken = N.nativeText(N.styleLines('Bent', { bend: 0.3 }).filter(l => !l.includes('Rotate')));
    assert.throws(() => styleWarp(broken, 'Bent'), /hiệu ứng Warp của kiểu "Bent" thiếu rotate/);
});

test('artboards: origin (top-left, y down) and size, in order', () => {
    const native = N.nativeText(N.artboardLines([{ left: 1000, top: 500, width: 300, height: 200 }, { left: -50, top: 20, width: 10, height: 5 }]));
    assert.deepEqual(artboards(native), [{ origin: [1000, 500], width: 300, height: 200 }, { origin: [-50, 20], width: 10, height: 5 }]);
});

test('artboards: no list, an unreadable point or a missing corner is an error', () => {
    assert.throws(() => artboards(N.nativeText(['%_x'])), /không tìm thấy danh sách artboard/);
    assert.throws(() => artboards(N.nativeText(['%_bad', '%_ (PositionPoint1) ,', '%_; (ArtboardArray) ,'])), /điểm artboard không đọc được/);
    assert.throws(() => artboards(N.nativeText(['%_1 2 /RealPoint', '%_ (PositionPoint2) ,', '%_; (ArtboardArray) ,'])), /artboard thiếu toạ độ/);
});
