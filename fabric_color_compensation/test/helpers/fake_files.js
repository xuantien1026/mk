// Fake files: File objects over a plain { path: text } disk.
'use strict';

// broken: 'open', 'write' or 'close', what does not work.
function fakeDisk(disk = {}, broken) {
    function File(path) {
        this.absoluteURI = path;
        this.name = path.split('/').pop();
        this.displayName = decodeURIComponent(this.name);
        this.fsName = path;
        this.open = () => broken !== 'open';
        this.read = () => disk[path];
        this.write = text => { if (broken !== 'write') disk[path] = text; return broken !== 'write'; };
        this.close = () => broken !== 'close';
        this.copy = target => { if (!(path in disk)) return false; disk[target.absoluteURI] = disk[path]; return true; };
        Object.defineProperty(this, 'exists', { get: () => path in disk });
    }
    return { disk, File, Folder: { desktop: { absoluteURI: '~/Desktop' } } };
}

module.exports = { fakeDisk };
