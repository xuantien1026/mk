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
#include "lib/json.jsx"
#include "lib/export_shapes.jsx"
#include "lib/nester_bridge.jsx"
#include "lib/layout_nest.jsx"
#include "lib/output_parts.jsx"
#include "lib/nest_record.jsx"
#include "lib/nest_page.jsx"
#include "lib/quantity_print.jsx"

// Step 2 for a quantity order (đơn số lượng): no numbers or names, only how many of
// each size. Run on the Step-1 masters document (nhay_size.jsx) with a print command
// (CSV) in the same format as nhap_ten_so.jsx's: each row is Số lượng pieces of its
// size (1 when blank). Every piece's parts are nested together in one go, as
// xep_toi_uu.jsx does, through the same pipeline (nestOntoPage, lib/nest_page.jsx;
// every piece of a size is the same, so the Step-1 parts are all the nester needs), with
// the print page built straight into that layout, SO and TEN removed. Optionally, every shirt and sleeve is placed before
// the pants, and/or size by size (checkboxes next to the time). The run is recorded to debug/last_nest/.

var SCRIPT_DIR = new File($.fileName).parent.fsName;

function main() {
    var sourceDoc = app.activeDocument; // the Step-1 masters document
    var run = readPrintRun(sourceDoc, SCRIPT_DIR, dialogChooser());
    if (!run) return;

    var items = quantityPrintParts(sourceDoc, run);

    var options = askNestOptions(items);
    if (options === null) return;

    var layout = nestNewPage(sourceDoc, run.template, items, SCRIPT_DIR, options).layout;

    alert('Hoàn thành! Đã xếp ' + items.length + ' chi tiết vào ' + layout.sheets.length + ' tấm in (159cm × 500cm).');
}

try {
    main();
} catch (e) {
    alertError(e);
}
