#target illustrator
#include "lib/config.jsx"
#include "lib/utils.jsx"
#include "lib/sheet_layout.jsx"
#include "lib/step1_parts.jsx"
#include "lib/layout_sequential.jsx"
#include "lib/output_parts.jsx"
#include "lib/quick_layout.jsx"

// Layout engine 1 — simple sequential layout. Run on a print page made by
// nhap_ten_so.jsx: rearranges its parts, in place, onto as few 159cm × 500cm sheets as
// this method manages (quickLayoutPage, lib/quick_layout.jsx). Close the page without
// saving to undo.

function main() {
    var laid = quickLayoutPage(app.activeDocument);
    alert('Đã xếp lại ' + laid.parts + ' chi tiết: ' + laid.before + ' → ' + laid.after + ' tấm in.');
}

try {
    main();
} catch (e) {
    alertError(e);
}
