#target illustrator
#include "lib/names.jsx"
#include "lib/config.jsx"
#include "lib/utils.jsx"
#include "lib/print_command.jsx"
#include "lib/print_dialogs.jsx"
#include "lib/sheet_layout.jsx"
#include "lib/step1_parts.jsx"
#include "lib/large_canvas.jsx"
#include "lib/print_pages.jsx"

// Step 2 for a named order: one shirt / pant per row of the print command (CSV), its
// name (TEN) and number (SO) filled in. Run on the Step-1 masters
// document (nhay_size.jsx). For an order of quantities only, see xep_don_so_luong.jsx.

var SCRIPT_DIR = new File($.fileName).parent.fsName;

function main() {
    var sourceDoc = app.activeDocument; // the Step-1 masters document
    var run = readPrintRun(sourceDoc, SCRIPT_DIR);
    if (!run) return;

    // Group orders by size, ignoring any size that was not prepared in Step 1.
    var orders = groupOrdersBySize(run.rows, run.sizes);
    var totalQty = 0;
    for (var k in orders) totalQty += orders[k].length;
    if (totalQty === 0) { alert('Khong co don hang nao khop size da chuan bi.'); return; }

    // Checked before building, which is slow, so the design can be fixed first.
    var missing = missingSo(sourceDoc, run.sizes, orders);
    if (missing.length > 0 && !confirmMissingSo(missing)) return;

    var built = buildPrintPage(sourceDoc, run.template, run.sizes, orders);
    alert('Hoàn thành! Đã tạo ' + built.sheets + ' tấm in (159cm × 500cm).');
    if (built.squeezed.length > 0) warnSqueezed(built.squeezed);
    if (built.nonDigit.length > 0) warnNonDigit(built.nonDigit);
}

// Warn that the order has numbers but these products (missingSo's) have no SO to put
// them in. Usually a mistake in the design, but it can be intended (e.g. numbers on the
// shirt only), so ask whether to go on. Returns whether to continue.
function confirmMissingSo(missing) {
    var LABELS = { SHIRT: 'Áo', PANT: 'Quần' };
    var lines = [];
    for (var i = 0; i < missing.length; i++) {
        lines.push('- ' + LABELS[missing[i].kind] + ': size ' + missing[i].sizes.join(', '));
    }
    return showWarningList('Cảnh báo: thiết kế thiếu yếu tố số (SO)',
        'Lệnh in có số nhưng không tìm thấy text frame tên "' + SO + '" trên các sản phẩm dưới đây, nên số sẽ '
        + 'không được điền. Nếu thiết kế bị thiếu, bấm Hủy bỏ, đặt tên "' + SO + '" cho text frame (bấm đúp vào '
        + 'nó trong bảng Layers) rồi chạy lại nhay_size.jsx. Nếu đúng ý muốn, bấm Tiếp tục.',
        lines, true);
}

// Warn about every part whose shirt number (SO_AO) was wider than the shirt less
// SO_AO_MARGIN_CM and was squeezed horizontally to fit.
function warnSqueezed(squeezed) {
    warnParts('Cảnh báo: số áo bị co ngang',
        'Có ' + squeezed.length + ' chi tiết có số áo rộng hơn chiều rộng áo trừ ' + SO_AO_MARGIN_CM
        + 'cm, đã được co ngang cho vừa. Hãy kiểm tra lại:',
        squeezed);
}

// Warn about every part whose number (SO) has a letter or another non-digit character:
// the number font usually only has digits, so staff must check and fix it by hand.
function warnNonDigit(nonDigit) {
    warnParts('Cảnh báo: số có ký tự không phải chữ số',
        'Có ' + nonDigit.length + ' chi tiết có SỐ chứa chữ cái hoặc ký tự khác ngoài 0–9, có thể bị sai font. '
        + 'Các số này được in bằng chữ (không dùng bộ số vector). Hãy kiểm tra và chỉnh lại thủ công:',
        nonDigit);
}

// Show a warning listing every one of parts ([{ sheet, name, number }]), one per line:
// its sheet, its name in the Layers panel and its number. None is left out, as any one
// missed may be misprinted.
function warnParts(title, message, parts) {
    var lines = [];
    for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        lines.push('- Tấm ' + p.sheet + ': ' + p.name + ' — số ' + p.number);
    }
    showWarningList(title, message, lines);
}

try {
    main();
} catch (e) {
    alert('Error: ' + e.message + '\nLine: ' + e.line);
}
