// Inputs for nhap_ten_so's tests: xep_don_so_luong's shirt-and-pants design with a
// number (SO, text in the font "Test-Regular") on the back and the left pant, a rập
// file of 40 cm squares for S and M (a shirt number may be 20 cm wide), the same
// manifest, a fonts folder holding that font, and a print command.
'use strict';
const path = require('node:path');
const { designPdf, aiPdf, zstdBlocks } = require('../../helpers/pdf_fixtures');
const { realSquare } = require('../../helpers/native_text');
const { mm } = require('../../../src/domain/units');
const { simpleFont } = require('../../helpers/field_pdf');
const { makeFont, blockFont } = require('../../helpers/fonts');
const { MANIFEST, csv, memoryIo, fakeNest } = require('../xep_don_so_luong/fixtures');

const RAP_SIDE = mm(400);

async function rapBytes() {
    const positions = ['TRUOC', 'SAU', 'QUAN'];
    const native = ['x', 'y', ...['S', 'M'].flatMap(s => positions.flatMap(p => realSquare(`${s}_x5F_${p}`, RAP_SIDE)))].join('\n');
    return Buffer.from(await (await aiPdf(zstdBlocks(native))).save());
}

const DRAW = '0 0 m 100 150 l S';
const NUMBER = 'BT 0 0 0 1 k /T1 1 Tf 40 0 0 40 50 60 Tm (3)Tj ET';
const FONTS = { '/T1': simpleFont('Test-Regular') };
// "0"-"9" as boxes: the numbers' font, PostScript name "Test-Regular".
const digitFont = () => makeFont(Object.fromEntries([...'0123456789'].map(d => [d, { advance: 600, box: [50, 0, 550, 700] }])));

async function designBytes() {
    const doc = await designPdf([
        { size: [100, 150], layers: [['THAN_TRUOC', DRAW]] },
        { size: [100, 150], layers: [['THAN_SAU', DRAW], ['SO', NUMBER]], fonts: FONTS },
        { size: [100, 150], layers: [['QUAN_TRAI', DRAW], ['SO', NUMBER]], fonts: FONTS },
        { size: [100, 150], layers: [['QUAN_PHAI', DRAW]] }
    ]);
    return Buffer.from(await doc.save());
}

const ROWS = [['SIZE', 'SỐ', 'TÊN TRÊN SỐ', 'FORM'], ['M', '10', 'AN', ''], ['S', '7', '', ''], ['M', '2', '', ''], ['XL', '9', '', '']];

// The in-memory file system; readdir lists a folder's files.
async function files(rows = ROWS) {
    const map = new Map([
        ['in/D SIZE.json', Buffer.from(JSON.stringify(MANIFEST))],
        [path.join('in', 'D.ai'), await designBytes()],
        [path.join('rap', 'R.ai'), await rapBytes()],
        ['f.otf', blockFont().bytes],
        [path.join('fonts', 'digits.otf'), digitFont().bytes],
        ['in/LENH.csv', Buffer.from(csv(rows))]
    ]);
    const io = memoryIo(map);
    io.readdir = dir => [...map.keys()].filter(f => path.dirname(f) === dir).map(f => path.basename(f));
    return io;
}

module.exports = { NUMBER, RAP_SIDE, digitFont, designBytes, rapBytes, ROWS, files, fakeNest };
