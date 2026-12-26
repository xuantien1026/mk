// Layout engine 2: nest parts by their real outlines, some turned 180° (nester/, run
// in-process instead of through job files).
'use strict';

const path = require('path');
const { nestJob, layoutOfResult } = require('./nest_job');

// The nester (MK/nester), loaded only when a nest runs.
function defaultNester() {
    return require(path.join(__dirname, '..', '..', '..', 'nester')).nest;
}

// parts: [{ key, element, label, item }] (see nest_job). options: nestJob's, plus
// onProgress({ generation, evaluations, best, elapsedMs }), threads (0: in this thread),
// seed. nest: the nester's nest(job, opts), for tests.
async function layoutNest(parts, options = {}, nest = defaultNester()) {
    if (!parts.length) return { sheets: 0, placements: [], evaluations: 0 };
    const { onProgress, threads, seed } = options;
    const result = await nest(nestJob(parts, options), { onProgress, threads, seed });
    return layoutOfResult(result, parts);
}

module.exports = { defaultNester, layoutNest };
