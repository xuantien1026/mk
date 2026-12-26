'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { KIND_LABEL, partsByKind, missingNumbers, checkNumbers, notedParts, partsWarning, runWarnings } = require('../../../src/workflows/nhap_ten_so/checks');

const SHIRT_ONLY = { hasShirt: true, hasSleeves: false, has2Pant: false, has4Pant: false };
const FULL = { hasShirt: true, hasSleeves: true, has2Pant: true, has4Pant: false };
const PANTS = { hasShirt: false, hasSleeves: false, has2Pant: false, has4Pant: true };
const row = number => ({ number });

test('partsByKind: the design parts of each kind the garment has', () => {
    assert.deepEqual(KIND_LABEL, { SHIRT: 'Áo', PANT: 'Quần' });
    assert.deepEqual(partsByKind(FULL), { SHIRT: ['THAN_TRUOC', 'THAN_SAU', 'TAY_TRAI', 'TAY_PHAI'], PANT: ['QUAN_TRAI', 'QUAN_PHAI'] });
    assert.deepEqual(partsByKind(SHIRT_ONLY), { SHIRT: ['THAN_TRUOC', 'THAN_SAU'], PANT: [] });
    assert.deepEqual(partsByKind(PANTS), { SHIRT: [], PANT: ['QUAN_TRAI1', 'QUAN_TRAI2', 'QUAN_PHAI1', 'QUAN_PHAI2'] });
});

test('missingNumbers: a kind without any SO, in the sizes with numbered rows', () => {
    const groups = new Map([['S', [row('')]], ['M', [row(''), row('7')]], ['L', [row('9')]]]);
    const onBack = new Map([['THAN_SAU', { SO: {} }]]);
    assert.deepEqual(missingNumbers(FULL, onBack, groups), [{ kind: 'PANT', sizes: ['M', 'L'] }]);
    assert.deepEqual(missingNumbers(SHIRT_ONLY, onBack, groups), []);
    assert.deepEqual(missingNumbers(FULL, new Map(), groups).map(m => m.kind), ['SHIRT', 'PANT']);
    assert.deepEqual(missingNumbers(FULL, new Map(), new Map([['S', [row('')]]])), [], 'no numbers ordered');
});

test('checkNumbers stops the run, naming each garment and its sizes, unless allowed', () => {
    checkNumbers([], false);
    const missing = [{ kind: 'SHIRT', sizes: ['S'] }, { kind: 'PANT', sizes: ['S', 'M'] }];
    checkNumbers(missing, true);
    assert.throws(() => checkNumbers(missing, false),
        /^Error: Thiết kế thiếu yếu tố số \(SO\): lệnh in có số nhưng Áo \(size S\), Quần \(size S, M\) không có lớp SO, .* --allow-missing-so\.$/);
});

const placement = (sheet, size, n, side, number, notes) => ({ sheet, item: { size, n, side, order: { number }, element: { notes } } });

test('notedParts: the parts with a note, in sheet order, by sheet name, part and number', () => {
    const layout = {
        sheets: 2,
        placements: [
            placement(1, 'M', 1, 'BACK', '33333', { squeezed: true, nonDigit: false }),
            placement(0, 'S', 2, 'BACK', '8X', { squeezed: false, nonDigit: true }),
            placement(0, 'S', 1, 'BACK', '44444', { squeezed: true, nonDigit: false }),
            placement(0, 'S', 1, 'FRONT', '44444', undefined)
        ]
    };
    assert.deepEqual(notedParts(layout, 'squeezed'), [
        { sheet: '01', name: 'S_1_BACK', number: '44444' }, { sheet: '02', name: 'M_1_BACK', number: '33333' }
    ]);
    assert.deepEqual(notedParts(layout, 'nonDigit'), [{ sheet: '01', name: 'S_2_BACK', number: '8X' }]);
});

test('partsWarning lists every part, one per line; nothing when there is none', () => {
    assert.equal(partsWarning('T', 'm:', [{ sheet: '01', name: 'S_1_BACK', number: '8X' }]), 'T: m:\n- Tấm 01: S_1_BACK — số 8X');
    assert.equal(partsWarning('T', 'm:', []), null);
});

test('runWarnings: the squeezed numbers, then the non-digit ones, only those that occurred', () => {
    const layout = { sheets: 1, placements: [placement(0, 'L', 1, 'BACK', '33333', { squeezed: true, nonDigit: false })] };
    const [w, ...rest] = runWarnings(layout);
    assert.equal(rest.length, 0);
    assert.match(w, /^Cảnh báo: số áo bị co ngang: có 1 chi tiết có số áo rộng hơn chiều rộng áo trừ 20cm, đã được co ngang cho vừa\. Hãy kiểm tra lại:\n- Tấm 01: L_1_BACK — số 33333$/);
    const both = runWarnings({ sheets: 1, placements: [placement(0, 'L', 1, 'BACK', '8X', { squeezed: true, nonDigit: true })] });
    assert.match(both[1], /^Cảnh báo: số có ký tự không phải chữ số: có 1 chi tiết có SỐ chứa chữ cái/);
    assert.deepEqual(runWarnings({ sheets: 0, placements: [] }), []);
});
