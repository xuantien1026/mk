'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { textDocument, topLevelLayers, layerTexts, styleLines: readStyleLines, styleWarp, artboards, segmentPoints, layerItems } = require('../../src/readers/native_doc');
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
    assert.deepEqual(artboards(native), [
        { origin: [1000, 500], width: 300, height: 200, art: { left: 900, top: -450, right: 1200, bottom: -650 } },
        { origin: [-50, 20], width: 10, height: 5, art: { left: -150, top: 30, right: -140, bottom: 25 } }
    ]);
});

test('artboards: no list, an unreadable point or a missing corner is an error', () => {
    assert.throws(() => artboards(N.nativeText(['%_x'])), /không tìm thấy danh sách artboard/);
    assert.throws(() => artboards(N.nativeText(['%_bad', '%_ (PositionPoint1) ,', '%_; (ArtboardArray) ,'])), /điểm artboard không đọc được/);
    assert.throws(() => artboards(N.nativeText(['%_1 2 /RealPoint', '%_ (PositionPoint2) ,', '%_; (ArtboardArray) ,'])), /artboard thiếu toạ độ/);
});

test('segmentPoints: a segment line\'s anchors and handles, prefixed or not; none for other lines', () => {
    assert.deepEqual(segmentPoints('1 2 m'), [[1, 2]]);
    assert.deepEqual(segmentPoints('%_1 2 3 4 5 6 C'), [[1, 2], [3, 4], [5, 6]]);
    assert.deepEqual(segmentPoints('f'), []);
});

test('layerItems: the named groups, compound paths and paths directly in a layer, with their boxes', () => {
    const lines = [
        ...N.nameLines('SO_AO'),                                                     // the layer's own name
        ...N.groupLines('1', [...N.rectLines({ left: 0, bottom: 0, right: 10, top: 30 }),
            ...N.groupLines('inner', N.rectLines({ left: 5, bottom: 40, right: 6, top: 41 }))]),
        '*u', ...N.rectLines({ left: 20, bottom: 0, right: 25, top: 5 }), '*U', ...N.nameLines('2'),
        ...N.rectLines({ left: 50, bottom: 1, right: 60, top: 2 }), ...N.nameLines('3'),
        ...N.groupLines('ignored', []),                                              // no points
        'u', ...N.rectLines({ left: 90, bottom: 0, right: 99, top: 9 }), 'U',        // unnamed
        ...N.rectLines({ left: 200, bottom: 0, right: 210, top: 9 }),                 // an unnamed path
        ...N.groupLines('4', N.rectLines({ left: 70, bottom: 0, right: 80, top: 9 }))
    ];
    assert.deepEqual(layerItems(lines), [
        { name: '1', bounds: { left: 0, bottom: 0, right: 10, top: 41 } },
        { name: '2', bounds: { left: 20, bottom: 0, right: 25, top: 5 } },
        { name: '3', bounds: { left: 50, bottom: 1, right: 60, top: 2 } },
        { name: '4', bounds: { left: 70, bottom: 0, right: 80, top: 9 } }
    ]);
});
