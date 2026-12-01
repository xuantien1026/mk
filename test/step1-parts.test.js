const { test } = require('node:test');
const assert   = require('node:assert/strict');
const fs       = require('fs');
const path     = require('path');
const vm       = require('vm');

function makeStep1Env() {
    const context = vm.createContext({});
    for (const rel of ['lib/names.jsx', 'lib/config.jsx', 'lib/utils.jsx', 'lib/step1_parts.jsx']) {
        vm.runInContext(fs.readFileSync(path.join(__dirname, '..', rel), 'utf8'), context);
    }
    return context;
}

// A fake Step-1 document. parts: { '{size}_{side}': [names of its text frames] }, each
// frame nested in a group inside the part's _FINAL, as designs usually have it.
function fakeDoc(parts) {
    const items = [], textFrames = [];
    const layer = { typename: 'Layer', name: 'OUTPUT' };
    for (const key of Object.keys(parts)) {
        const instance = { typename: 'GroupItem', name: key, parent: layer };
        const final    = { typename: 'GroupItem', name: key + '_FINAL', parent: instance };
        const inner    = { typename: 'GroupItem', name: '', parent: final };
        items.push(instance, final, inner);
        for (const name of parts[key]) textFrames.push({ typename: 'TextFrame', name, parent: inner });
    }
    items.getByName = (n) => {
        const found = items.find((x) => x.name === n);
        if (!found) throw new Error('No such element');
        return found;
    };
    return { name: 'step1.ai', pageItems: items, textFrames };
}

function missing(parts, orders) {
    const result = makeStep1Env().missingSo(fakeDoc(parts), Object.keys(orders), orders);
    return Array.from(result, (m) => [m.kind, ...m.sizes]);
}

const NUMBERED = [{ number: '' }, { number: '10' }];

test('missingSo accepts one SO on any shirt part and any pant part', function () {
    assert.deepEqual(missing({
        M_FRONT: [], M_BACK: ['TEN', 'SO'], M_LEFT_PANT: ['SO'], M_RIGHT_PANT: []
    }, { M: NUMBERED }), []);
    assert.deepEqual(missing({
        '1 KID_FRONT': [], '1 KID_BACK': [], '1 KID_LEFT_SLEEVE': ['SO'], '1 KID_RIGHT_SLEEVE': [],
        '1 KID_LEFT_PANT_1': [], '1 KID_LEFT_PANT_2': [], '1 KID_RIGHT_PANT_1': [], '1 KID_RIGHT_PANT_2': ['SO']
    }, { '1 KID': NUMBERED }), []);
});

test('missingSo reports the shirt and the pant separately', function () {
    const shirt = { M_FRONT: [], M_BACK: ['SO'] }, pant = { M_LEFT_PANT: ['SO'], M_RIGHT_PANT: [] };
    const noShirt = { M_FRONT: [], M_BACK: ['TEN'] }, noPant = { M_LEFT_PANT: [], M_RIGHT_PANT: [] };
    assert.deepEqual(missing({ ...shirt, ...noPant }, { M: NUMBERED }), [['PANT', 'M']]);
    assert.deepEqual(missing({ ...noShirt, ...pant }, { M: NUMBERED }), [['SHIRT', 'M']]);
    assert.deepEqual(missing({ ...noShirt, ...noPant }, { M: NUMBERED }), [['SHIRT', 'M'], ['PANT', 'M']]);
});

test('missingSo ignores an unnamed text frame', function () {
    assert.deepEqual(missing({ M_FRONT: [], M_BACK: [''] }, { M: NUMBERED }), [['SHIRT', 'M']]);
});

test('missingSo skips a product the design does not have', function () {
    assert.deepEqual(missing({ M_FRONT: [], M_BACK: ['SO'] }, { M: NUMBERED }), []);
    assert.deepEqual(missing({ M_LEFT_PANT: ['SO'], M_RIGHT_PANT: [] }, { M: NUMBERED }), []);
});

test('missingSo checks each size, but only those with numbered orders', function () {
    const parts = {
        S_FRONT: [], S_BACK: [], M_FRONT: [], M_BACK: ['SO'], L_FRONT: [], L_BACK: [], XL_FRONT: [], XL_BACK: []
    };
    const orders = { S: [{ number: '' }], M: NUMBERED, L: NUMBERED, XL: NUMBERED };
    assert.deepEqual(missing(parts, orders), [['SHIRT', 'L', 'XL']]);
    assert.deepEqual(missing(parts, { S: [{ number: '' }] }), []);
});
