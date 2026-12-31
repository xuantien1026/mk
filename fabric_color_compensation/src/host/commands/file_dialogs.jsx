// Backup files the user picks. Both give null when the user cancels.

// The text of a file.
function openBackup() {
    var file = File.openDialog('Chọn file bù màu (.txt)');
    return file ? readTextFile(file) : null;
}

function withTxtExtension(file) {
    return /\.txt$/i.test(file.name) ? file : new File(file.absoluteURI + '.txt');
}

// A backup is worth checking: writing can fail without an error, on a full disk.
function writeChecked(file, text) {
    file.encoding = 'UTF-8';
    var written = file.open('w') && file.write(text);
    if (!file.close() || !written) throw new Error('Không ghi được file.');
}

// Saves text where the user says, starting from `name` on the Desktop. The file's name.
function saveBackup(name, text) {
    var chosen = new File(Folder.desktop.absoluteURI + '/' + encodeURIComponent(name)).saveDlg('Lưu file bù màu');
    if (!chosen) return null;
    var file = withTxtExtension(chosen);
    writeChecked(file, text);
    return file.displayName;
}
