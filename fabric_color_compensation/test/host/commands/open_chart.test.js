'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makeHostEnv } = require('../../helpers/host_env');
const { fakeDisk } = require('../../helpers/fake_files');

const PANTONE = 'PANTONE 14 TRANG.pdf', COMMON = 'Mau chuan 48 mau.pdf';

function setup(disk, artboardCount = 1) {
    const artboards = Array.from({ length: artboardCount }, () => ({ artboardRect: [100, 200, 9000, -9000] }));
    artboards.add = artboardRect => { artboards.push({ artboardRect }); };
    artboards.setActiveArtboardIndex = i => { artboards.active = i; };
    const files = fakeDisk(disk), opened = [];
    const app = { open: file => { opened.push(file.absoluteURI); return { artboards }; } };
    return { artboards, opened, disk: files.disk, env: makeHostEnv({ app, File: files.File, Folder: files.Folder }) };
}

test('openChart opens a copy on the Desktop', () => {
    const { env, opened, disk } = setup({ [`x/${encodeURI(COMMON)}`]: 'pdf' });
    assert.equal(env.openChart('x', COMMON).pages, 1);
    assert.deepEqual([opened, disk[`~/Desktop/${encodeURI(COMMON)}`]], [[`~/Desktop/${encodeURI(COMMON)}`], 'pdf']);
});

test('openChart keeps a copy that is already there, and fails without the chart', () => {
    const { env, disk } = setup({ [`~/Desktop/${encodeURI(COMMON)}`]: 'mine', [`x/${encodeURI(COMMON)}`]: 'pdf' });
    env.openChart('x', COMMON);
    assert.equal(disk[`~/Desktop/${encodeURI(COMMON)}`], 'mine');
    assert.throws(() => setup({}).env.openChart('x', COMMON), { message: 'Không chép được bảng màu ra Desktop.' });
});

test('the Pantone chart gets an artboard of 60 cm per page, 5 in a row', () => {
    const { env, artboards } = setup({ [`x/${encodeURI(PANTONE)}`]: 'pdf' });
    assert.equal(env.openChart('x', PANTONE).pages, 14);
    const cm = points => Math.round(points * 2.54 / 72), at = i => Array.from(artboards[i].artboardRect, (v, j) => cm(v - [100, 200][j % 2]));
    assert.deepEqual([at(0), at(6)], [[0, 0, 60, -60], [62, -62, 122, -122]]);
    assert.deepEqual([artboards[0].name, artboards[13].name, artboards.active], ['01 DO', '14 XAM DEN', 0]);
});

test('a Pantone chart that is split already stays', () => {
    const { env, artboards } = setup({ [`x/${encodeURI(PANTONE)}`]: 'pdf' }, 14);
    env.openChart('x', PANTONE);
    assert.equal(artboards[0].name, undefined);
});
