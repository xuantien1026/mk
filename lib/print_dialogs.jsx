// Print command (CSV) dialogs for nhap_ten_so.jsx. Needs parseOrders (print_command.jsx).

// readPrintRun's choices (print_pages.jsx), asked of the person: the CSV file, then NAM
// or NỮ only when it has NỮ rows, then the Mẫu only when it mixes several.
function dialogChooser() {
    return {
        file: selectPrintCommandFile,
        form: function (rows) { return hasFemaleForm(rows) ? selectForm() : false; },
        variant: function (values) { return values.length > 1 ? selectVariant(values) : values[0]; }
    };
}

function selectPrintCommandFile() {
    return File.openDialog('Chọn file lệnh in (CSV)', 'CSV:*.csv,All files:*.*');
}

// Ask which Mẫu to print when the CSV mixes several. values is the list of raw
// Mẫu strings (a blank '' is shown as "Trống"). Returns the chosen raw string,
// or null on cancel.
function selectVariant(values) {
    var dlg = new Window('dialog', 'Chọn mẫu');
    dlg.orientation = 'column';
    dlg.alignChildren = 'fill';
    dlg.add('statictext', undefined, 'Chọn mẫu cần in:');

    var labels = [];
    for (var i = 0; i < values.length; i++) labels.push(values[i] === '' ? 'Trống' : values[i]);
    var dd = dlg.add('dropdownlist', undefined, labels);
    dd.selection = 0;

    var btns = dlg.add('group');
    btns.alignment = 'center';
    btns.add('button', undefined, 'OK',     {name: 'ok'});
    btns.add('button', undefined, 'Cancel', {name: 'cancel'});

    if (dlg.show() !== 1) return null;
    return values[dd.selection.index];
}

// Ask which FORM to print when the CSV has NỮ rows. Returns true for NỮ, false for
// NAM, or null on cancel.
function selectForm() {
    var dlg = new Window('dialog', 'Chọn form');
    dlg.orientation = 'column';
    dlg.alignChildren = 'fill';
    dlg.add('statictext', undefined, 'Chọn form cần in:');

    var dd = dlg.add('dropdownlist', undefined, ['NAM', 'NỮ']);
    dd.selection = 0;

    var btns = dlg.add('group');
    btns.alignment = 'center';
    btns.add('button', undefined, 'OK',     {name: 'ok'});
    btns.add('button', undefined, 'Cancel', {name: 'cancel'});

    if (dlg.show() !== 1) return null;
    return dd.selection.index === 1;
}

// Show a warning: message, then lines in a scrollable read-only box — unlike alert(),
// a long list neither runs off the screen nor has to be cut short. With askContinue
// there is a Hủy bỏ (cancel) button too. Returns whether the person chose OK / Tiếp tục.
function showWarningList(title, message, lines, askContinue) {
    var dlg = new Window('dialog', title);
    dlg.orientation = 'column';
    dlg.alignChildren = 'fill';
    var msg = dlg.add('statictext', undefined, message, {multiline: true});
    msg.preferredSize = [460, 90];

    var list = dlg.add('edittext', undefined, lines.join('\n'),
                       {multiline: true, readonly: true, scrolling: true});
    list.preferredSize = [460, 240];

    var btns = dlg.add('group');
    btns.alignment = 'center';
    btns.add('button', undefined, askContinue ? 'Tiếp tục' : 'OK', {name: 'ok'});
    if (askContinue) btns.add('button', undefined, 'Hủy bỏ', {name: 'cancel'});

    return dlg.show() === 1;
}

// Read the CSV and delegate parsing to parseOrders (lib/print_command.jsx).
function parsePrintCommand(file) {
    file.encoding = 'UTF-8';
    if (!file.open('r')) throw new Error('Khong mo duoc file: ' + file.fsName);
    var text = file.read();
    file.close();
    return parseOrders(text);
}
