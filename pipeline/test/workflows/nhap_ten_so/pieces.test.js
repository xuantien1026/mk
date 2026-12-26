'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadPdf } = require('../../../src/readers/pdf');
const { readNativeText } = require('../../../src/readers/ai_private');
const { readRapShapes } = require('../../../src/readers/rap');
const { requireGarment } = require('../../../src/domain/garment');
const { findElements } = require('../../../src/elements/walk');
const { elementBounds } = require('../../../src/elements/bounds');
const { width } = require('../../../src/geometry/bounds');
const { variantsOf } = require('../../../src/workflows/nhay_size/variants');
const { SHIRT } = require('../../../src/workflows/nhay_size/rows');
const { makeFont } = require('../../helpers/fonts');
const { readNamedDesign } = require('../../../src/workflows/nhap_ten_so/run');
const { orderValues, shirtNumberLimit, numberLimit, partNotes, digitSetFor, vectorField, orderPartBuilder, orderParts, frontNumbered, namedProducts } = require('../../../src/workflows/nhap_ten_so/pieces');
const { RAP_SIDE, designBytes, rapBytes, digitFont } = require('./fixtures');
const smallRap = require('../xep_don_so_luong/fixtures').rapBytes;
const { mm } = require('../../../src/domain/units');
const { digitElements } = require('../../helpers/digit_set');
const { visibleBounds } = require('../../../src/elements/visible_bounds');
const { transform } = require('../../../src/elements/transform');
const { height } = require('../../../src/geometry/bounds');
const { PANTS_2 } = require('../../../src/workflows/nhay_size/rows');

// The SIZE label's letters, N and U included.
const box = { advance: 600, box: [50, 0, 550, 700] };
const labelFont = makeFont({ S: box, M: box, N: box, U: box, '-': box, ' ': { advance: 300, box: null } }).font;

const row = (size, number = '', nameAbove = '', form = '') => ({ size, number, nameAbove, form });

async function context() {
    const { design, fields } = await readNamedDesign(await designBytes());
    const shapes = readRapShapes(readNativeText(await loadPdf(await rapBytes())));
    const digits = digitFont().font;
    return { design, fields, digitSets: new Map(), fontOf: () => digits, shapes, variants: variantsOf(shapes.keys(), {}), font: labelFont, rapName: 'R.ai' };
}

const numbers = part => findElements(part, el => el.name === 'SO');
const labelWidth = part => width(elementBounds(part.children[0].children.at(-1)));

test('orderValues: a row\'s name and number, by field', () => {
    assert.deepEqual(orderValues(row('M', '10', 'AN')), { TEN: 'AN', SO: '10' });
});

test('orderPartBuilder draws the row\'s number on a part with an SO field, and NU on a NỮ row\'s label', async () => {
    const ctx = await context();
    const [front, back] = SHIRT.map(orderPartBuilder(ctx, row('S', '10')));
    assert.equal(back.name, 'S_BACK');
    assert.equal(numbers(front).length, 0);
    assert.equal(numbers(back).length, 1, 'one shape per paint');
    assert.ok(width(elementBounds(numbers(back)[0].element)) > 0);
    const [, female] = SHIRT.map(orderPartBuilder(ctx, row('S', '10', '', 'NỮ')));
    assert.ok(labelWidth(female) > labelWidth(back), '"S NU" is wider than "S"');
});

test('orderParts: a row\'s parts in print order, each moved to its place', async () => {
    const ctx = await context();
    const parts = orderParts(ctx, requireGarment([...ctx.design.keys()]), row('M', '7'));
    assert.deepEqual(parts.map(p => p.side), ['FRONT', 'BACK', 'LEFT_PANT', 'RIGHT_PANT']);
    assert.equal(numbers(parts[2].element).length, 1);
});

test('frontNumbered: whether the front carries an SO field', () => {
    assert.equal(frontNumbered(new Map([['THAN_TRUOC', { SO: {} }]])), true);
    assert.equal(frontNumbered(new Map([['THAN_TRUOC', { TEN: {} }]])), false);
    assert.equal(frontNumbered(new Map()), false, 'a design without a shirt');
});

test('namedProducts: size by size, every row\'s shirt then every row\'s pants; none for missing kinds', () => {
    const a = row('S', '1'), b = row('S', '2'), c = row('M', '3');
    const partsOf = o => (o === c ? [{ side: 'FRONT', element: 'f3' }] : [
        { side: 'FRONT', element: 'f' + o.number }, { side: 'BACK', element: 'b' + o.number }, { side: 'LEFT_PANT', element: 'p' + o.number }
    ]);
    const products = namedProducts(new Map([['S', [a, b]], ['M', [c]]]), partsOf, true);
    assert.deepEqual(products.map(p => p.parts.map(x => x.label)), [
        ['S_1_FRONT', 'S_1_BACK'], ['S_2_FRONT', 'S_2_BACK'], ['S_1_LEFT_PANT'], ['S_2_LEFT_PANT'], ['M_1_FRONT']
    ]);
    const [first] = products[1].parts;
    assert.deepEqual(first, { key: 'S_FRONT', element: 'f2', label: 'S_2_FRONT', item: { size: 'S', n: 2, side: 'FRONT', element: 'f2', order: b, numbered: true } });
});

test('shirtNumberLimit: the front\'s cut outline less 20 cm; a shirt too narrow is an error', async () => {
    const ctx = await context();
    assert.ok(Math.abs(shirtNumberLimit(ctx, 'S') - (RAP_SIDE + 1 - mm(200))) < 1e-6, 'the outline as cut: its 1 pt line included');
    const shapes = readRapShapes(readNativeText(await loadPdf(await smallRap())));
    assert.throws(() => shirtNumberLimit({ ...ctx, shapes }, 'S'), /^Error: Áo size S rộng chưa tới 20cm \(S_TRUOC\): không có chỗ cho số áo\.$/);
});

test('numberLimit: only a shirt part with a number has one', async () => {
    const ctx = await context();
    assert.equal(numberLimit(ctx, 'S', SHIRT[1], { SO: {} }), shirtNumberLimit(ctx, 'S'));
    assert.equal(numberLimit(ctx, 'S', SHIRT[0], {}), 0, 'no number on it');
    assert.equal(numberLimit(ctx, 'S', PANTS_2[0], { SO: {} }), 0, 'a pant');
});

test('partNotes: a number squeezed, or with a character other than 0-9, on a part with a number', () => {
    const font = digitFont().font, so = { SO: { font: 'F', placeholder: '3', matrix: [10, 0, 0, 10, 0, 0], appearance: [] } };
    const limits = { size: 'S', fit: [1, 0, 0, 1, 0, 0], soLimit: 10 };   // a digit is 6 wide
    assert.deepEqual(partNotes(so, { SO: '12' }, () => font, limits), { squeezed: true, nonDigit: false });
    assert.deepEqual(partNotes(so, { SO: '8X' }, () => font, limits), { squeezed: true, nonDigit: true });
    assert.deepEqual(partNotes({}, { SO: '8X' }, () => font, limits), { squeezed: false, nonDigit: false });
});

test('orderPartBuilder squeezes a shirt\'s too-wide number, notes it, and never a pant\'s', async () => {
    const ctx = await context();
    const backOf = number => SHIRT.map(orderPartBuilder(ctx, row('S', number)))[1];
    const pantOf = number => PANTS_2.map(orderPartBuilder(ctx, row('S', number)))[0];
    const numberWidth = part => width(elementBounds(numbers(part)[0].element));
    assert.deepEqual(backOf('10').notes, { squeezed: false, nonDigit: false });
    const wide = backOf('1234567');
    assert.deepEqual(wide.notes, { squeezed: true, nonDigit: false });
    assert.ok(numberWidth(wide) < numberWidth(pantOf('1234567')) * 0.9, 'the shirt\'s number is narrower than the pant\'s');
    assert.equal(pantOf('1234567').notes.squeezed, false);
    assert.deepEqual(backOf('8X').notes, { squeezed: false, nonDigit: true });
});

test('orderPartBuilder puts Step 1\'s order code on the label, before NU', async () => {
    const ctx = await context();
    const plain = SHIRT.map(orderPartBuilder(ctx, row('S', '1', '', 'NỮ')))[0];
    const coded = SHIRT.map(orderPartBuilder({ ...ctx, orderCode: 'MS' }, row('S', '1', '', 'NỮ')))[0];
    assert.ok(labelWidth(coded) > labelWidth(plain) * 1.5);
});

test("partNotes takes a vector number's own squeeze", () => {
    const so = { SO: { font: 'F', placeholder: '3', matrix: [10, 0, 0, 10, 0, 0], appearance: [] } };
    const limits = { size: 'S', fit: [1, 0, 0, 1, 0, 0], soLimit: 10 };
    assert.deepEqual(partNotes(so, { SO: '12' }, () => digitFont().font, limits, { squeezed: false }), { squeezed: false, nonDigit: false });
});

test('digitSetFor: SO_QUAN for pants, SO_AO for shirts; none without the set, a number, or digits only', () => {
    const ao = new Map(), quan = new Map(), sets = new Map([['SO_AO', ao], ['SO_QUAN', quan]]);
    assert.equal(digitSetFor(sets, 'BACK', '10'), ao);
    assert.equal(digitSetFor(sets, 'LEFT_PANT', '10'), quan);
    assert.equal(digitSetFor(new Map([['SO_AO', ao]]), 'RIGHT_PANT', '10'), null);
    assert.equal(digitSetFor(sets, 'BACK', ''), null);
    assert.equal(digitSetFor(sets, 'BACK', '8X'), null);
});

test('vectorField builds the number where it prints, then brings it back to the page', () => {
    const font = digitFont().font, so = { font: 'F', placeholder: '3', matrix: [10, 0, 0, 10, 100, 200], appearance: [] };
    const toPrint = [2, 0, 0, 1, 0, 0];   // the part is stretched 2x across
    const { element, squeezed } = vectorField(so, '10', digitElements(), font, toPrint, 0);
    const printed = visibleBounds(transform(element, toPrint));
    assert.equal(squeezed, false);
    assert.ok(Math.abs(height(printed) - 7) < 1e-9, "as tall as the placeholder's ink (0.7 em of 10)");
    assert.ok(Math.abs(width(printed) - 7 * (30 + 0.1 * 30) / 30) < 1e-9, 'not stretched: "1" 20 wide, gap 3, "0" 10 wide, at 7/30');
    assert.equal(vectorField(so, '10', digitElements(), font, toPrint, 5).squeezed, true);
});

test("orderPartBuilder builds a digits-only number from the garment's set, and types the rest", async () => {
    const ctx = { ...(await context()), digitSets: new Map([['SO_AO', digitElements()]]) };
    const back = SHIRT.map(orderPartBuilder(ctx, row('S', '10')))[1];
    assert.equal(numbers(back)[0].element.kind, 'group', 'built from the set');
    assert.equal(numbers(back)[0].element.children.length, 2, 'two digits');
    assert.deepEqual(back.notes, { squeezed: false, nonDigit: false });
    assert.notEqual(numbers(SHIRT.map(orderPartBuilder(ctx, row('S', '8X')))[1])[0].element.kind, 'group', 'typed');
    assert.equal(SHIRT.map(orderPartBuilder(ctx, row('S', '1234567')))[1].notes.squeezed, true);
    const pant = PANTS_2.map(orderPartBuilder(ctx, row('S', '10')))[0];
    assert.notEqual(numbers(pant)[0].element.kind, 'group', "no SO_QUAN: the pant's number is typed");
});
