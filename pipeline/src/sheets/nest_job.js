// The nester's job for a list of parts, and its result as a layout
// (lib/export_shapes.jsx's buildNestJob and lib/layout_nest.jsx). Parts are
// [{ key, element, label, item }]: parts with the same key ({size}_{side}) share one
// shape, traced once from the first one's element. Items carry { size, n, side } and,
// on a front, numbered (its design has an SO).
'use strict';

const { SIZES } = require('../domain/names');
const { SHEET_SPEC } = require('./spec');
const { isPantSide } = require('./print_order');
const { nestShape } = require('./nest_shape');

const DEFAULT_TIME_LIMIT = 60;   // seconds

function shapesOf(parts) {
    const shapes = {};
    for (const p of parts) if (!Object.hasOwn(shapes, p.key)) shapes[p.key] = nestShape(p.element);
    return shapes;
}

// When a size's front carries the number (any order's front of that size is numbered),
// each order's front and back are placed one right after the other: [[front, back], ...]
// as indices into items.
function soPairs(items) {
    const numbered = new Set(items.filter(i => i.side === 'FRONT' && i.numbered).map(i => i.size));
    const front = new Map();
    items.forEach((it, i) => { if (it.side === 'FRONT') front.set(`${it.size}_${it.n}`, i); });
    const pairs = [];
    items.forEach((it, i) => {
        const f = front.get(`${it.size}_${it.n}`);
        if (it.side === 'BACK' && f !== undefined && numbered.has(it.size)) pairs.push([f, i]);
    });
    return pairs;
}

// One stage per item; the nester places stage by stage. shirtsFirst: every shirt part
// before the pants. bySize: size by size, smallest first. Both: each size's shirt
// parts, then its pants. Neither: null.
function nestStages(items, { shirtsFirst = false, bySize = false } = {}) {
    if (!shirtsFirst && !bySize) return null;
    return items.map(it => (bySize ? 2 * SIZES.indexOf(it.size) : 0) + (shirtsFirst && isPantSide(it.side) ? 1 : 0));
}

// options: { spec, timeLimit (s), shirtsFirst, bySize }
function nestJob(parts, options = {}) {
    const spec = options.spec ?? SHEET_SPEC, items = parts.map(p => p.item);
    const job = {
        sheet: { w: spec.width, h: spec.height }, gap: spec.gap, rotations: [0, 180],
        timeLimit: options.timeLimit ?? DEFAULT_TIME_LIMIT,
        shapes: shapesOf(parts), parts: parts.map(p => ({ shape: p.key })),
        pairs: soPairs(items)
    };
    const stages = nestStages(items, options);
    return stages ? { ...job, stages } : job;
}

// The nester's result as a layout: { sheets, placements: [{ sheet, x, y, rot, item }],
// evaluations }. (x, y) is the top-left of the part's visible box after turning it rot°
// about the box's centre, as placeOnSheet takes it.
function layoutOfResult(result, parts) {
    return {
        sheets: result.sheets,
        placements: result.placements.map(p => ({ sheet: p.sheet, x: p.x, y: p.y, rot: p.rot, item: parts[p.part].item })),
        evaluations: result.evaluations
    };
}

module.exports = { DEFAULT_TIME_LIMIT, shapesOf, soPairs, nestStages, nestJob, layoutOfResult };
