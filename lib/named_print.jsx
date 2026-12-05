// Step 2 for a named order, for nhap_ten_so.jsx and remote/run_job.jsx: one shirt / pant
// per row of the print command, its name (TEN) and number (SO) filled in. Needs
// print_command.jsx, step1_parts.jsx, print_pages.jsx (and what they need).

// Build the print page of run (readPrintRun's) from the Step-1 masters in sourceDoc.
// When the order has numbers but some products have no SO to put them in (missingSo's
// list), confirmMissing(missing) says whether to go on anyway: checked before building,
// which is slow, so the design can be fixed first. Throws a UserError when no row
// matches a prepared size. Returns null when confirmMissing says no, else
// buildPrintPage's { doc, sheets, squeezed, nonDigit } plus missingSo: the list.
function runNamedPrint(sourceDoc, run, confirmMissing) {
    // Group orders by size, ignoring any size that was not prepared in Step 1.
    var orders = groupOrdersBySize(run.rows, run.sizes);
    var totalQty = 0;
    for (var k in orders) totalQty += orders[k].length;
    if (totalQty === 0) throw new UserError('Khong co don hang nao khop size da chuan bi.');

    var missing = missingSo(sourceDoc, run.sizes, orders);
    if (missing.length > 0 && !confirmMissing(missing)) return null;

    var built = buildPrintPage(sourceDoc, run.template, run.sizes, orders);
    built.missingSo = missing;
    return built;
}
