// Text files in the user's own application data folder, which cleaning up Windows and
// updating Illustrator leave alone. The panel's localStorage is in the Temp folder.
//
// fs is Adobe's window.cep.fs: its functions give { err, data }, err 0 when they worked.
'use strict';

const FOLDER = 'Bu mau vai';

// 'file:///C:/Users/B%C3%B9' -> 'C:/Users/Bù'
function pathFromUrl(url) {
    return decodeURI(url).replace(/^file:\/\/\//, '');
}

function requireDone(result, message) {
    if (result.err !== 0) throw new Error(`${message} (lỗi ${result.err})`);
    return result.data;
}

// The names in the folder, which is made when it is not there.
function openFolder(fs, folder) {
    fs.makedir(folder);   // fails when it is there; if it cannot be made, the next line fails
    return requireDone(fs.readdir(folder), `Không mở được thư mục ${folder}`);
}

// The text as it was written, whatever line ends or byte order mark the file got.
function plainText(data) {
    return String(data).replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
}

// A file that is not there is told by the folder's list, so one that cannot be read is
// never taken for a missing one.
function readFile(fs, folder, file) {
    if (!openFolder(fs, folder).includes(file)) return null;
    return plainText(requireDone(fs.readFile(`${folder}/${file}`), `Không đọc được file ${folder}/${file}`));
}

// Reads the file again, since a full disk may not give an error.
function writeFile(fs, folder, file, text) {
    const message = `Không lưu được file ${folder}/${file}`;
    openFolder(fs, folder);
    requireDone(fs.writeFile(`${folder}/${file}`, text), message);
    if (readFile(fs, folder, file) !== text) throw new Error(message);
}

// Used like localStorage. folder: where the files are, to show the user.
function openFiles(fs, dataFolder) {
    const folder = `${dataFolder}/${FOLDER}`;
    return {
        folder,
        getItem: name => readFile(fs, folder, `${name}.json`),
        setItem: (name, text) => writeFile(fs, folder, `${name}.json`, text)
    };
}

module.exports = { pathFromUrl, openFiles };
