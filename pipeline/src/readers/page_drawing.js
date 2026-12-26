// What a page draws, as events: every painted path and every shown text, with the
// graphics state it was drawn in and the top-level layer it belongs to. Only what the
// fields need is tracked (no clipping, no path geometry).
//
// Colours are kept as written: [gray], [r, g, b] or [c, m, y, k]; null after a colour
// space change until a colour is set (the space's default is not looked up).
'use strict';

const { IDENTITY, translation, compose } = require('../geometry/matrix');

function initialState() {
    return {
        ctm: IDENTITY, fill: [0], stroke: [0], lineWidth: 1,
        font: null, size: 0, leading: 0, mode: 0, hscale: 100, charSpacing: 0, wordSpacing: 0, rise: 0
    };
}

function numbers(args) {
    return args.filter(a => typeof a === 'number');
}

// The state changes of the graphics operators: op -> (state, args) -> state.
const STATE_OPS = {
    cm: (s, a) => ({ ...s, ctm: compose(s.ctm, a) }),
    w: (s, [w]) => ({ ...s, lineWidth: w }),
    g: (s, [v]) => ({ ...s, fill: [v] }),
    G: (s, [v]) => ({ ...s, stroke: [v] }),
    rg: (s, a) => ({ ...s, fill: a }),
    RG: (s, a) => ({ ...s, stroke: a }),
    k: (s, a) => ({ ...s, fill: a }),
    K: (s, a) => ({ ...s, stroke: a }),
    cs: s => ({ ...s, fill: null }),
    CS: s => ({ ...s, stroke: null }),
    sc: (s, a) => ({ ...s, fill: numbers(a) }),
    scn: (s, a) => ({ ...s, fill: numbers(a) }),
    SC: (s, a) => ({ ...s, stroke: numbers(a) }),
    SCN: (s, a) => ({ ...s, stroke: numbers(a) }),
    Tf: (s, [font, size]) => ({ ...s, font, size }),
    TL: (s, [l]) => ({ ...s, leading: l }),
    Tr: (s, [m]) => ({ ...s, mode: m }),
    Tz: (s, [h]) => ({ ...s, hscale: h }),
    Tc: (s, [c]) => ({ ...s, charSpacing: c }),
    Tw: (s, [w]) => ({ ...s, wordSpacing: w }),
    Ts: (s, [r]) => ({ ...s, rise: r })
};

const PAINT_OPS = new Set(['S', 's', 'f', 'F', 'f*', 'B', 'B*', 'b', 'b*']);
const SHOW_OPS = new Set(['Tj', 'TJ', "'", '"']);

// The bytes a show operator shows (TJ's kerning numbers dropped).
function shownBytes({ op, args }) {
    if (op === 'TJ') return args[0].filter(x => typeof x === 'object').map(x => x.string).join('');
    return args[args.length - 1].string;
}

// The text line matrix after a line-moving operator, or null for other operators.
function movedLine(op, args, tlm, leading) {
    if (op === 'Td' || op === 'TD') return compose(tlm, translation(args[0], args[1]));
    if (op === 'T*' || op === "'" || op === '"') return compose(tlm, translation(0, -leading));
    return null;
}

// layerNames: { '/MC0': 'THAN_SAU', ... } (layerNamesOfPage). Returns [{ kind: 'path',
// op, ... } | { kind: 'text', block, bytes, matrix (text space -> page), ... }], each
// with the state's colours, lineWidth, font, size, mode, hscale and its layer (the
// outermost /OC one, or null).
function drawingEvents(ops, layerNames = {}) {
    const events = [], stack = [], layers = [];
    let s = initialState(), tm = IDENTITY, tlm = IDENTITY, block = -1;
    const layer = () => layers.find(l => l !== null) ?? null;
    for (const { op, args } of ops) {
        if (op === 'q') stack.push(s);
        else if (op === 'Q') s = stack.pop() ?? s;
        else if (Object.hasOwn(STATE_OPS, op)) s = STATE_OPS[op](s, args);
        else if (op === 'BDC') layers.push(args[0] === '/OC' ? (layerNames[args[1]] ?? args[1]) : null);
        else if (op === 'BMC') layers.push(null);
        else if (op === 'EMC') layers.pop();
        else if (op === 'BT') { tm = tlm = IDENTITY; block++; }
        else if (op === 'Tm') tm = tlm = args;
        else if (op === 'TD') s = { ...s, leading: -args[1] };
        else if (PAINT_OPS.has(op)) events.push({ kind: 'path', op, ...s, layer: layer() });
        if (op === '"') s = { ...s, wordSpacing: args[0], charSpacing: args[1] };
        const moved = movedLine(op, args, tlm, s.leading);
        if (moved) tm = tlm = moved;
        if (SHOW_OPS.has(op)) events.push({ kind: 'text', block, bytes: shownBytes({ op, args }), matrix: compose(s.ctm, tm), ...s, layer: layer() });
    }
    return events;
}

module.exports = { initialState, STATE_OPS, PAINT_OPS, SHOW_OPS, shownBytes, movedLine, drawingEvents };
