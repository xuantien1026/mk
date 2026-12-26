'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { visibleBounds } = require('../../src/elements/visible_bounds');
const N = require('../helpers/native_doc');
const { designPdf } = require('../helpers/pdf_fixtures');
const { DIGITS: ALL, digitBox, toArt, setContent, setNative, setPdf } = require('../helpers/digit_set');
const { DIGITS, digitProblems, digitBoxes, setShapes, assignDigits, readDigitSet } = require('../../src/fields/digit_set');

test('digitProblems: each digit once', () => {
    assert.deepEqual(DIGITS, ALL);
    assert.deepEqual(digitProblems(ALL.map(name => ({ name }))), []);
    const items = [...ALL.filter(d => d !== '5'), { name: '3' }].map(i => (typeof i === 'string' ? { name: i } : i));
    assert.deepEqual(digitProblems(items), ['số 3 xuất hiện 2 lần', 'thiếu số 5']);
});

test('digitBoxes: each digit\'s box on its page, from the artboard\'s corner', () => {
    const boxes = digitBoxes(setNative(), 'SO_AO', 0);
    assert.deepEqual(boxes.get('7'), digitBox('7'));
    assert.equal(boxes.size, 10);
});

test('digitBoxes names a missing layer, digit or duplicate', () => {
    assert.throws(() => digitBoxes(setNative(), 'SO_QUAN', 0), /^Error: Bộ số vector "SO_QUAN" không hợp lệ:\n- không tìm thấy lớp SO_QUAN/);
    assert.throws(() => digitBoxes(setNative(ALL.slice(1)), 'SO_AO', 0), /\n- thiếu số 0$/);
    const twice = N.groupLines('2', N.rectLines(toArt(digitBox('2'))));
    assert.throws(() => digitBoxes(setNative(ALL, twice), 'SO_AO', 0), /\n- số 2 xuất hiện 2 lần$/);
});

test('setShapes: the layer\'s shapes and paints, from the page corner; an artboard clip is fine', async () => {
    const doc = await designPdf([{ size: [200, 30], layers: [['SO_AO', `0 0 200 30 re W n ${setContent(['0'])}`], ['OTHER', '0 0 1 1 re f']] }]);
    const shapes = setShapes(doc.getPage(0), 'SO_AO');
    assert.deepEqual(shapes.map(s => s.paint.fill), [[1, 0.5, 0, 0.4], [0, 0, 0, 0]]);
    assert.deepEqual(visibleBounds(shapes[0]), digitBox('0'));
});

test('setShapes refuses a clipping mask inside the set, and anything but paths', async () => {
    await assert.rejects(async () => setShapes((await setPdf('0 0 5 5 re W n')).getPage(0), 'SO_AO'), /có vùng cắt \(clipping mask\) bên trong/);
    await assert.rejects(async () => setShapes((await setPdf('/Im1 Do')).getPage(0), 'SO_AO'), /có nội dung không phải hình vẽ \(Do: ảnh, gradient\.\.\.\)/);
    const unpainted = setShapes((await setPdf('-1 -1 202 32 re W n 0 0 m 1 1 l n')).getPage(0), 'SO_AO');
    assert.deepEqual(unpainted, [], 'a clip a little larger than the page, and nothing painted');
});

test('assignDigits gives each shape to the digit whose box holds its centre', async () => {
    const shapes = setShapes((await setPdf()).getPage(0), 'SO_AO');
    const set = assignDigits(shapes, digitBoxes(setNative(), 'SO_AO', 0), 'SO_AO');
    assert.deepEqual([...set.keys()], ALL);
    assert.deepEqual(set.get('4').children.map(s => s.paint.fill), [[1, 0.5, 0, 0.4], [0, 0, 0, 0]]);
    assert.equal(set.get('4').name, '4');
});

test('assignDigits names a shape outside every digit, and a digit with no shapes', async () => {
    const boxes = digitBoxes(setNative(), 'SO_AO', 0);
    const stray = setShapes((await setPdf(`${setContent()} 0 0 0 1 k 195 0 3 3 re f`)).getPage(0), 'SO_AO');
    assert.throws(() => assignDigits(stray, boxes, 'SO_AO'), /có hình nằm ngoài các số 0–9 \(tâm tại 196\.5, 1\.5\)/);
    const few = setShapes((await setPdf(setContent(ALL.slice(0, 8)))).getPage(0), 'SO_AO');
    assert.throws(() => assignDigits(few, boxes, 'SO_AO'), /\n- số 8 không có hình vẽ trong PDF\n- số 9 không có hình vẽ trong PDF$/);
});

test('readDigitSet: the set on a page, from its PDF drawing and Illustrator\'s names', async () => {
    const set = readDigitSet(await setPdf(), setNative(), 'SO_AO', 0);
    assert.deepEqual(visibleBounds(set.get('9')), digitBox('9'));
});
