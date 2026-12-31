// Picking a row's colour in the design with Illustrator's eyedropper.
'use strict';

const { update, call } = require('../app');

const POLL_EVERY = 300, GIVE_UP_AFTER = 120000;   // ms
const STOPPED = 'Đã dừng hút màu.';

async function stopPicking(app, note = '') {
    update(app, { picking: null, pickNote: note });
    await call(app, 'stopPicking');
}

// Acts on one answer of pollPicking. Whether to go on.
async function handleAnswer(app, picking, answer, setRowColor) {
    if (answer.state === 'picked') {
        setRowColor(app, picking.row, answer.cmyk);
        await stopPicking(app);
    } else if (answer.state === 'stopped' || app.platform.now() > picking.until) {
        await stopPicking(app, answer.message || STOPPED);
    } else if (answer.state === 'none') {
        update(app, { pickNote: answer.message });
    }
    return app.state.picking === picking;
}

async function poll(app, picking, setRowColor) {
    await app.platform.wait(POLL_EVERY);
    if (app.state.picking !== picking) return false;
    const answer = await call(app, 'pollPicking');
    return app.state.picking === picking && handleAnswer(app, picking, answer, setRowColor);
}

async function watch(app, picking, setRowColor) {
    try {
        while (await poll(app, picking, setRowColor));
    } catch (e) {
        await stopPicking(app, e.message);
    }
}

async function startPicking(app, row, setRowColor) {
    const picking = { row, until: app.platform.now() + GIVE_UP_AFTER };
    update(app, { picking, pickNote: '' });
    try {
        await call(app, 'startPicking');
    } catch (e) {
        update(app, { picking: null });
        throw e;
    }
    await watch(app, picking, setRowColor);
}

// The pen of a row: starts picking for it, or stops when it is on.
async function togglePicking(app, row, setRowColor) {
    const { picking } = app.state;
    if (picking) await stopPicking(app);
    if (!picking || picking.row !== row) await startPicking(app, row, setRowColor);
}

async function endPicking(app) {
    if (app.state.picking) await stopPicking(app);
}

module.exports = { STOPPED, GIVE_UP_AFTER, togglePicking, endPicking };
