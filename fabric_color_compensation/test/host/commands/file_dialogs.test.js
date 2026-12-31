'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makeHostEnv } = require('../../helpers/host_env');
const { fakeDisk } = require('../../helpers/fake_files');

// choose(File, suggested): the file the user picks, or null.
function setup(choose, { disk, broken } = {}) {
    const { File, Folder, ...rest } = fakeDisk(disk, broken);
    File.openDialog = () => choose(File);
    File.prototype.saveDlg = function () { return choose(File, this); };
    return { ...rest, env: makeHostEnv({ File, Folder }) };
}

test('openBackup gives the text, or null when cancelled', () => {
    assert.equal(setup(File => new File('a.txt'), { disk: { 'a.txt': 'BUMAU1' } }).env.openBackup(), 'BUMAU1');
    assert.equal(setup(() => null).env.openBackup(), null);
});

test('saveBackup suggests a name on the Desktop and adds .txt when it is missing', () => {
    const accepted = setup((_, suggested) => suggested);
    assert.equal(accepted.env.saveBackup('Bu mau Thun lạnh.txt', 'text'), 'Bu mau Thun lạnh.txt');
    assert.deepEqual(accepted.disk, { [`~/Desktop/${encodeURIComponent('Bu mau Thun lạnh.txt')}`]: 'text' });
    const renamed = setup(File => new File('D:/x'));
    renamed.env.saveBackup('a.txt', 'text');
    assert.deepEqual(renamed.disk, { 'D:/x.txt': 'text' });
    assert.equal(setup(() => null).env.saveBackup('a.txt', 'text'), null);
});

test('saveBackup fails when the file is not written completely', () => {
    for (const broken of ['open', 'write', 'close']) {
        assert.throws(() => setup((_, suggested) => suggested, { broken }).env.saveBackup('a.txt', 'text'), { message: 'Không ghi được file.' }, broken);
    }
});
