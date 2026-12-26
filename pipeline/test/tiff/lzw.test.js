'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { CLEAR, EOI, FIRST, FULL, bitWriter, codeTable, lzwEncode } = require('../../src/tiff/lzw');

const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

// The inputs checked against libtiff (through Pillow): byte-identical streams.
function inputs() {
    let x = 12345;
    const rnd = () => (x = (x * 1103515245 + 12345) >>> 0) >>> 24;
    return {
        random: Uint8Array.from({ length: 20000 }, rnd),
        zeros: new Uint8Array(100000),
        mixed: Uint8Array.from({ length: 60000 }, (_, i) => (i % 7 === 0 ? rnd() : (i >> 9) & 255)),
        one: Uint8Array.of(42)
    };
}

test('the codes TIFF reserves', () => {
    assert.deepEqual([CLEAR, EOI, FIRST, FULL], [256, 257, 258, 4094]);
});

test('bitWriter packs codes most significant bit first and pads the last byte', () => {
    const w = bitWriter(4);
    w.put(0b101, 3);
    w.put(0b11111111, 8);
    assert.deepEqual([...w.bytes()], [0b10111111, 0b11100000]);
});

test('codeTable: set and get, and cleared all at once', () => {
    const t = codeTable();
    assert.equal(t.get(5), -1);
    t.set(5, 300);
    assert.equal(t.get(5), 300);
    t.clear();
    assert.equal(t.get(5), -1);
});

test('lzwEncode of nothing is Clear then End Of Information', () => {
    assert.deepEqual([...lzwEncode(new Uint8Array(0))], [0x80, 0x40, 0x40]);
});

test('lzwEncode writes what libtiff writes: every code width, table resets, long runs', () => {
    const got = Object.fromEntries(Object.entries(inputs()).map(([k, v]) => [k, sha(lzwEncode(v))]));
    assert.deepEqual(got, {
        random: 'f92a4cc42928edb44999954350a5fb199351e53e63903d840c24663cfc3f73d7',
        zeros: '2eaefb5f73a04f215f9eee7165e52b07caf7967829734fc3452bd39ca9ab7016',
        mixed: '3844c6312eb23b2835f8ca7207489cccea1e89f1de3a1fed0a599e6b0f7b37af',
        one: '947245d224050dd995dfbe587142aa698b769130ccebfbd58f320d0d97b96b7e'
    });
});
