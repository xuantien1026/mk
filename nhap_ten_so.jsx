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

    var built = buildPrintPage(sourceDoc, run.template, run.sizes, orders);
    alert('Hoàn thành! Đã tạo ' + built.sheets + ' tấm in (159cm × 500cm).');
    if (built.squeezed.length > 0) alert(squeezedReport(built.squeezed));
}

// The message listing the shirt numbers (SO_AO) that were wider than the shirt less
// SO_AO_MARGIN_CM and were squeezed horizontally to fit, for manual inspection.
function squeezedReport(squeezed) {
    var MAX_LINES = 20;
    var lines = [];
    for (var i = 0; i < squeezed.length && i < MAX_LINES; i++) {
        var q = squeezed[i];
        lines.push('- Tấm ' + q.sheet + ': ' + q.name + ' — số ' + q.number);
    }
    if (squeezed.length > MAX_LINES) lines.push('… và ' + (squeezed.length - MAX_LINES) + ' số khác.');
    return 'Có ' + squeezed.length + ' số áo rộng hơn chiều rộng áo trừ ' + SO_AO_MARGIN_CM
        + 'cm, đã được co ngang cho vừa. Hãy kiểm tra lại:\n' + lines.join('\n');
}

try {
    main();
} catch (e) {
    alert('Error: ' + e.message + '\nLine: ' + e.line);
}
