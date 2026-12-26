const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makeLayerEnv, makeLayerDoc, box } = require('./helpers/layer_doc');
const { makeEnv, makeDoc } = require('./helpers/helper');

const FRONT_BOARD = box(0, 0, 100, 150), BACK_BOARD = box(200, 0, 100, 150), SET_BOARD = box(0, -100, 100, 30);
const DIGITS = '0123456789'.split('').map((d, i) => ({ name: d, typename: 'GroupItem', geometricBounds: box(10 * i, -100, 8, 30) }));

// A new-convention shirt: front and back on their artboards (the art bleeding a
// little past them), SO and TEN on the back, a digit set on its own artboard.
function shirtLayers(over = {}) {
    return [
        { name: 'THAN_TRUOC', items: [{ name: 'art', geometricBounds: box(-5, -5, 110, 160) }] },
        { name: 'THAN_SAU', items: [{ name: 'art', geometricBounds: box(195, -5, 110, 160) }, { name: 'logo', geometricBounds: box(220, 100, 10, 10) }] },
        { name: 'SO', items: [{ name: 'SO', typename: 'TextFrame', contents: '3', geometricBounds: box(240, 60, 20, 40) }] },
        { name: 'TEN', items: [{ name: '', typename: 'TextFrame', contents: 'AN', geometricBounds: box(235, 110, 30, 10) }] },
        { name: 'SO_AO', items: DIGITS },
        ...(over.extra || [])
    ].map(l => (over[l.name] ? Object.assign({}, l, over[l.name]) : l));
}

const shirt = (over) => makeLayerDoc(shirtLayers(over), [FRONT_BOARD, BACK_BOARD, SET_BOARD]);

test('unionBounds, overlapArea, boundsCenter and containsPoint', () => {
    const E = makeLayerEnv();
    assert.equal(E.unionBounds([]), null);
    assert.deepEqual([...E.unionBounds([box(0, 0, 10, 10), box(5, -5, 20, 5)])], [0, 10, 25, -5]);
    assert.equal(E.overlapArea(box(0, 0, 10, 10), box(5, 5, 10, 10)), 25);
    assert.equal(E.overlapArea(box(0, 0, 10, 10), box(20, 0, 10, 10)), 0);
    assert.deepEqual([...E.boundsCenter(box(0, 0, 10, 20))], [5, 10]);
    assert.equal(E.containsPoint(box(0, 0, 10, 10), [10, 0]), true);
    assert.equal(E.containsPoint(box(0, 0, 10, 10), [11, 5]), false);
});

test('artboardOfBounds: the artboard overlapped most, or -1; artboardOfPoint: the one holding a point', () => {
    const E = makeLayerEnv(), rects = [box(0, 0, 100, 100), box(100, 0, 100, 100)];
    assert.equal(E.artboardOfBounds(box(80, 0, 60, 10), rects), 1, 'bleeding onto its neighbour');
    assert.equal(E.artboardOfBounds(box(500, 0, 10, 10), rects), -1);
    assert.equal(E.artboardOfPoint([150, 50], rects), 1);
    assert.equal(E.artboardOfPoint([-1, 50], rects), -1);
});

test('isLayerDesign: a top-level layer named after a part; topLayer finds a layer by name', () => {
    const E = makeLayerEnv();
    assert.equal(E.isLayerDesign(shirt()), true);
    assert.equal(E.isLayerDesign(makeLayerDoc([{ name: 'Layer 1' }], [])), false);
    assert.equal(E.topLayer(shirt(), 'SO').name, 'SO');
    assert.equal(E.topLayer(shirt(), 'QUAN_TRAI'), null);
});

test('partArtboards: each part layer\'s artboard (-1 when empty); fieldItems: each field\'s part', () => {
    const E = makeLayerEnv(), doc = shirt({ THAN_TRUOC: { items: [] } }), rects = E.artboardRects(doc);
    assert.deepEqual(rects.length, 3);
    const boards = E.partArtboards(doc, rects);
    assert.deepEqual({ ...boards }, { THAN_TRUOC: -1, THAN_SAU: 1 });
    assert.equal(E.layerBounds(E.topLayer(doc, 'THAN_TRUOC')), null);
    assert.equal(E.partOnArtboard(boards, 1), 'THAN_SAU');
    assert.equal(E.partOnArtboard(boards, 0), null);
    const so = E.fieldItems(doc, 'SO', boards, rects);
    assert.deepEqual([so.length, so[0].part, so[0].item.contents], [1, 'THAN_SAU', '3']);
    assert.deepEqual([...E.fieldItems(doc, 'TEN', { THAN_SAU: 0 }, rects)].map(f => f.part), [null], 'over no part');
    assert.deepEqual([...E.fieldItems(makeLayerDoc([], []), 'SO', {}, [])], [], 'no SO layer');
});

test('validateDocument passes a valid new-convention design', () => {
    const E = makeLayerEnv();
    assert.doesNotThrow(() => E.validateDocument(shirt()));
});

test('validateDocument still checks an old-convention design by its named items', () => {
    const E = makeEnv();
    assert.doesNotThrow(() => E.validateDocument(makeDoc(['THAN_TRUOC', 'THAN_SAU'])));
    assert.throws(() => E.validateDocument(makeDoc(['THAN_TRUOC'])), /thiếu phần thân áo/);
});

test('new convention: a missing body part, a duplicated layer, a lone sleeve', () => {
    const E = makeLayerEnv();
    const noBack = makeLayerDoc(shirtLayers().filter(l => l.name !== 'THAN_SAU'), [FRONT_BOARD, BACK_BOARD, SET_BOARD]);
    assert.throws(() => E.validateDocument(noBack), /thiếu phần thân áo[\s\S]*THAN_SAU/);
    const twice = shirt({ extra: [{ name: 'THAN_SAU', items: [{ geometricBounds: box(500, 0, 10, 10) }] }] });
    assert.throws(() => E.validateDocument(twice), /THAN_SAU \(xuất hiện 2 lần\)/);
    const sleeve = shirt({ extra: [{ name: 'TAY_TRAI', items: [{ geometricBounds: box(0, -100, 10, 10) }] }] });
    assert.throws(() => E.validateDocument(sleeve), /thiếu tay áo[\s\S]*TAY_PHAI/);
});

test('new convention: a part layer with sublayers, empty, on no artboard, or sharing one', () => {
    const E = makeLayerEnv();
    const errors = doc => E.layerDocumentErrors(doc).join('\n');
    assert.match(errors(shirt({ THAN_TRUOC: { layers: [{}] } })), /lớp THAN_TRUOC có lớp con/);
    assert.match(errors(shirt({ THAN_TRUOC: { items: [] } })), /lớp THAN_TRUOC trống/);
    assert.match(errors(shirt({ THAN_TRUOC: { items: [{ geometricBounds: box(900, 900, 5, 5) }] } })), /lớp THAN_TRUOC không nằm trên artboard nào/);
    assert.match(errors(shirt({ THAN_SAU: { items: [{ geometricBounds: box(10, 10, 5, 5) }] } })), /THAN_TRUOC và THAN_SAU cùng nằm trên artboard 1/);
});

test('new convention: TEN / SO layers hold text frames only, over a part, one per part', () => {
    const E = makeLayerEnv();
    const errors = doc => E.layerDocumentErrors(doc).join('\n');
    assert.match(errors(shirt({ SO: { items: [{ typename: 'GroupItem', geometricBounds: box(240, 60, 20, 40) }] } })), /lớp SO chỉ được chứa text frame \(có GroupItem\)/);
    assert.match(errors(shirt({ TEN: { items: [{ typename: 'TextFrame', contents: 'AN', geometricBounds: box(900, 0, 5, 5) }] } })), /TEN "AN" không nằm trên artboard của phần nào/);
    const two = [{ typename: 'TextFrame', contents: '3', geometricBounds: box(240, 60, 20, 40) }, { typename: 'TextFrame', contents: '4', geometricBounds: box(210, 60, 20, 40) }];
    assert.match(errors(shirt({ SO: { items: two } })), /THAN_SAU có nhiều hơn một SO/);
    assert.equal(E.describeItem({ typename: 'PathItem' }), 'PathItem');
});

test('new convention: a digit set layer needs 0–9 once each', () => {
    const E = makeLayerEnv();
    assert.match(E.layerDocumentErrors(shirt({ SO_AO: { items: DIGITS.slice(1) } })).join('\n'), /Nhóm "SO_AO" \(bộ số vector\) không hợp lệ:\n- thiếu số 0/);
});

test('buildLayerParts rebuilds each part as art, its fields renamed, then its artboard as the last element', () => {
    const E = makeLayerEnv(), doc = shirt();
    const built = E.buildLayerParts(doc);
    assert.equal(doc.selection, null, 'the selection is cleared first');
    assert.equal(doc.layers[0].name, E.BUILD_LAYER_NAME);
    const back = built.parts.THAN_SAU;
    assert.deepEqual(back.pageItems.map(i => i.name), ['SO', 'TEN', 'art', 'logo', ''], 'fields on top, the art in order, the box last');
    const last = back.pageItems.at(-1);
    assert.deepEqual([...last.geometricBounds], BACK_BOARD, 'the bounding path is the artboard');
    assert.deepEqual([last.filled, last.stroked], [false, false]);
    assert.equal(back.pageItems[1].copyOf.contents, 'AN', 'the unnamed TEN frame, copied and named');
    assert.deepEqual(built.parts.THAN_TRUOC.pageItems.map(i => i.name), ['art', '']);
    assert.deepEqual(built.soVectors.SO_AO.pageItems.map(i => i.name), '0123456789'.split(''));
    assert.equal(built.soVectors.SO_QUAN, undefined);
    built.cleanup();
    assert.ok(!doc.layers.some(l => l.name === E.BUILD_LAYER_NAME), 'the temporary layer is gone');
});

test('buildLayerParts removes its layer when building fails', () => {
    const E = makeLayerEnv(), doc = shirt();
    doc.layers[1].pageItems[0].duplicate = () => { throw new Error('boom'); };
    assert.throws(() => E.buildLayerParts(doc), /boom/);
    assert.ok(!doc.layers.some(l => l.name === E.BUILD_LAYER_NAME));
});

test('designParts: a new design rebuilt, an old one by its named items', () => {
    const E = makeLayerEnv();
    assert.equal(E.designParts(shirt()).parts.THAN_SAU.pageItems.at(-1).filled, false);
    const old = makeDoc(['THAN_TRUOC', 'THAN_SAU', { name: 'SO_AO', typename: 'GroupItem', pageItems: [] }]);
    const named = E.designParts(old);
    assert.deepEqual(Object.keys(named.parts), ['THAN_TRUOC', 'THAN_SAU']);
    assert.equal(named.parts.THAN_SAU, old.pageItems.getByName('THAN_SAU'));
    assert.deepEqual(Object.keys(named.soVectors), ['SO_AO']);
    named.cleanup();
});
