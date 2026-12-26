// Inputs for xep_don_so_luong's tests: a shirt-and-pants design, a rập file with
// square shapes for S and M, a manifest and a print command.
'use strict';
const path = require('node:path');
const { designPdf, aiPdf, zstdBlocks } = require('../../helpers/pdf_fixtures');
const { realSquare } = require('../../helpers/native_text');
const { blockFont } = require('../../helpers/fonts');
const { memorySink } = require('../../helpers/tiff_reader');

const DRAW = '0 0 m 100 150 l S';
const SO_DRAW = '7 7 m 8 8 l S';

async function designBytes() {
    const doc = await designPdf([
        { size: [100, 150], layers: [['THAN_TRUOC', DRAW], ['SO', SO_DRAW], ['TEN', SO_DRAW]] },
        { size: [100, 150], layers: [['THAN_SAU', DRAW]] },
        { size: [100, 150], layers: [['QUAN_TRAI', DRAW]] },
        { size: [100, 150], layers: [['QUAN_PHAI', DRAW]] }
    ]);
    return Buffer.from(await doc.save());
}

async function rapBytes() {
    const positions = ['TRUOC', 'SAU', 'QUAN'];
    const native = ['x', 'y', ...['S', 'M'].flatMap(s => positions.flatMap(p => realSquare(`${s}_x5F_${p}`, 200)))].join('\n');
    return Buffer.from(await (await aiPdf(zstdBlocks(native))).save());
}

const MANIFEST = { design: 'D.ai', rap: 'R.ai', sizes: ['S', 'M'], variants: { TRUOC: null, SAU: null, QUAN: null } };

const csv = rows => rows.map(r => r.join(',')).join('\n');

async function files(orders = [['SIZE', 'SỐ', 'SỐ LƯỢNG'], ['M', '', '2'], ['S', '', ''], ['XL', '', '3']]) {
    return new Map([
        ['in/D SIZE.json', Buffer.from(JSON.stringify(MANIFEST))],
        [path.join('in', 'D.ai'), await designBytes()],
        [path.join('rap', 'R.ai'), await rapBytes()],
        ['f.otf', blockFont().bytes],
        ['in/LENH.csv', Buffer.from(csv(orders))]
    ]);
}

// An in-memory file system: reads from `files`, records writes in `written`.
function memoryIo(map) {
    const written = new Map();
    return {
        written,
        readFile: f => {
            if (!map.has(f)) throw new Error(`ENOENT: ${f}`);
            return map.get(f);
        },
        writeFile: (f, data) => written.set(f, data),
        openSink: f => { const sink = memorySink(); written.set(f, sink); return sink; }
    };
}

// A nester stand-in: every part on its own sheet at the top-left.
async function fakeNest(job) {
    return { sheets: job.parts.length, fitness: 0, evaluations: 1, placements: job.parts.map((_, i) => ({ part: i, sheet: i, x: 0, y: 0, rot: 0 })) };
}

module.exports = { SO_DRAW, designBytes, rapBytes, MANIFEST, csv, files, memoryIo, fakeNest };
