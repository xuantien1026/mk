// A file written as a stream, with earlier bytes patchable (a TIFF's header points
// at its tag directory, written last).
'use strict';

const fs = require('node:fs');

function fileSink(file) {
    const fd = fs.openSync(file, 'w');
    let at = 0;
    return {
        write(bytes) { fs.writeSync(fd, bytes, 0, bytes.length, at); at += bytes.length; },
        patch(offset, bytes) { fs.writeSync(fd, bytes, 0, bytes.length, offset); },
        close() { fs.closeSync(fd); }
    };
}

module.exports = { fileSink };
