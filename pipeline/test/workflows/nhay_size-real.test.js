'use strict';
// Golden test: S2883 graded on BÓNG ĐÁ NAM in 8 sizes, run from the real files when
// they are present. Every part must have the POC's rập shape and outline size (the
// POC output was checked visually). Positions differ on purpose: columns now widen
// to their widest row.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { DEFAULT_FONT, run } = require('../../src/workflows/nhay_size/run');
const golden = require('../fixtures/s2883-poc-parts.json');

const DESIGN = path.join(os.homedir(), 'Downloads', 'S2883.ai');
const RAP = path.join(__dirname, '..', '..', '..', 'file_rap', 'BÓNG ĐÁ - NAM - TAY THƯỜNG - FULLSIZE.ai');
const missing = [DESIGN, RAP, DEFAULT_FONT].find(f => !fs.existsSync(f));

const overlaps = (a, b) => a.left < b.left + b.width && b.left < a.left + a.width
    && a.top - a.height < b.top && b.top - b.height < a.top;

test('S2883 x BÓNG ĐÁ NAM, S-5XL: the POC\'s parts, laid out without overlaps', { skip: missing && `${missing} not present` }, async () => {
    const written = new Map();
    const io = { readFile: f => fs.readFileSync(f), writeFile: (f, data) => written.set(f, data) };
    const { manifest } = await run({ design: DESIGN, rap: RAP, sizes: ['S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL'], variants: {}, out: 'x.pdf' }, io, {});
    assert.deepEqual(manifest.variants, golden.variants);
    assert.equal(manifest.instances.length, golden.instances.length);
    const byName = new Map(manifest.instances.map(i => [i.name, i]));
    for (const g of golden.instances) {
        const i = byName.get(g.name);
        assert.deepEqual([i.part, i.shape], [g.part, g.shape], g.name);
        assert.ok(Math.abs(i.outlineMm.width - g.widthMm) <= 0.01 && Math.abs(i.outlineMm.height - g.heightMm) <= 0.01, g.name);
    }
    const boxes = manifest.instances.map(i => i.outlineMm);
    boxes.forEach((a, x) => boxes.slice(x + 1).forEach(b => assert.ok(!overlaps(a, b))));
    assert.equal(manifest.userUnit, 10);
    assert.deepEqual([...written.keys()], ['x.pdf', 'x.json']);
});
