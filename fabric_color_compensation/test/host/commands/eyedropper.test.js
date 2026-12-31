'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makeHostEnv } = require('../../helpers/host_env');
const { assertSame } = require('../../helpers/same');
const { cmyk, rgb, readColor, illustrator, path, layer, makeDoc } = require('../../helpers/fake_doc');

const RED = cmyk(0, 99.6, 100, 0);

function setup({ failTool = false } = {}) {
    const a = path({ fill: RED }), doc = makeDoc([layer([a])], { selected: [a] }), tools = [], globals = illustrator(doc);
    globals.app.selectTool = name => { if (failTool) throw new Error('no tool'); tools.push(name); };
    // The fake's current fill follows its colour; Illustrator's can also be set.
    Object.defineProperty(doc, 'defaultFilled', { writable: true, value: true });
    return { a, doc, tools, app: globals.app, env: makeHostEnv(globals) };
}

test('picking: waits, gives the picked colour, and puts everything back', () => {
    const { a, doc, tools, env } = setup();
    env.startPicking();
    assert.equal(doc.selection.length, 0);
    assertSame(env.pollPicking(), { state: 'waiting' });
    doc.defaultFillColor = RED;
    assertSame(env.pollPicking(), { state: 'picked', cmyk: [0, 100, 100, 0] });
    env.stopPicking();
    assert.deepEqual([[...doc.selection], tools], [[a], ['Adobe Eyedropper Tool', 'Adobe Select Tool']]);
    doc.selection = null;
    assert.deepEqual(readColor(doc.defaultFillColor), [0, 0, 0, 0]);
});

test('picking where there is no plain fill says so', () => {
    const { doc, env } = setup();
    env.startPicking();
    doc.defaultFillColor = rgb();
    assert.match(env.pollPicking().message, /không phải CMYK/);
    doc.defaultFilled = false;
    assert.match(env.pollPicking().message, /không có màu tô/);
});

test('picking stops with another document, or none', () => {
    const { doc, env, app } = setup();
    assert.equal(env.pollPicking().state, 'stopped');
    env.startPicking();
    app.activeDocument = {};
    assert.equal(env.pollPicking().state, 'stopped');
    app.activeDocument = doc;
    app.documents.length = 0;
    assert.equal(env.pollPicking().state, 'stopped');
});

test('starting again puts the first one back; stopping twice is fine', () => {
    const { a, doc, env } = setup();
    env.startPicking();
    env.startPicking();
    env.stopPicking();
    env.stopPicking();
    assert.deepEqual([...doc.selection], [a]);
});

test('when the eyedropper cannot start, everything is put back', () => {
    const { a, doc, env } = setup({ failTool: true });
    assert.throws(() => env.startPicking(), /Không bật được bút hút màu: no tool/);
    assert.deepEqual([...doc.selection], [a]);
    assert.equal(env.pollPicking().state, 'stopped');
});

test('a current fill that cannot be read or put back does not stop it', () => {
    const { doc, env } = setup();
    let fails = true;
    Object.defineProperty(doc, 'defaultFillColor', { get() { if (fails) throw new Error('no'); return RED; }, set() {} });
    env.startPicking();
    fails = false;
    assert.equal(env.pollPicking().state, 'picked');
    env.restoreFill({ set selection(_) { throw new Error('no'); } }, {});
    env.stopPicking();
});

test('no fill before: none is put back', () => {
    const { doc, env } = setup();
    doc.selection = null;
    doc.defaultFillColor = { typename: 'NoColor' };
    env.startPicking();
    env.stopPicking();
    assert.deepEqual(readColor(doc.defaultFillColor), [1.3, 2.7, 4.1, 3.3]);
});
