// The ExtendScript files the panel loads into Illustrator, in order. Names are relative
// to src/host/, except the SHARED ones, which come from the Illustrator scripts' lib/.
'use strict';

const SHARED = Object.freeze(['json.jsx']);

const HOST_FILES = Object.freeze([
    ...SHARED,
    'reply.jsx',
    'log.jsx',
    'cmyk.jsx',
    'document.jsx',
    'selection.jsx',
    'locks.jsx',
    'mark.jsx',
    'overlay/covered.jsx',
    'overlay/raster.jsx',
    'overlay/trace.jsx',
    'overlay/clean.jsx',
    'overlay/cover.jsx',
    'uses/gradient.jsx',
    'uses/collection.jsx',
    'uses/path_uses.jsx',
    'uses/appearance_uses.jsx',
    'uses/text_uses.jsx',
    'uses/collect.jsx',
    'apply/changes.jsx',
    'apply/apply_solid.jsx',
    'apply/apply_gradient.jsx',
    'apply/apply.jsx',
    'commands/host_info.jsx',
    'commands/scan.jsx',
    'commands/replace.jsx',
    'commands/eyedropper.jsx',
    'commands/open_chart.jsx',
    'commands/file_dialogs.jsx'
]);

module.exports = { SHARED, HOST_FILES };
