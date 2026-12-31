// The ExtendScript files the panel loads into Illustrator, in order. Names are relative
// to src/host/, except the SHARED ones, which come from the Illustrator scripts' lib/.
'use strict';

const SHARED = Object.freeze(['json.jsx']);

const HOST_FILES = Object.freeze([
    ...SHARED,
    'reply.jsx',
    'commands/host_info.jsx'
]);

module.exports = { SHARED, HOST_FILES };
