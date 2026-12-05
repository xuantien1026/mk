#target illustrator
#include "../lib/names.jsx"
#include "../lib/config.jsx"
#include "../lib/utils.jsx"
#include "../lib/print_command.jsx"
#include "../lib/print_dialogs.jsx"
#include "../lib/sheet_layout.jsx"
#include "../lib/step1_parts.jsx"
#include "../lib/large_canvas.jsx"
#include "../lib/print_pages.jsx"
#include "../lib/json.jsx"
#include "../lib/export_shapes.jsx"
#include "../lib/nester_bridge.jsx"
#include "../lib/layout_nest.jsx"
#include "../lib/layout_sequential.jsx"
#include "../lib/output_parts.jsx"
#include "../lib/nest_record.jsx"
#include "../lib/nest_page.jsx"
#include "../lib/quick_layout.jsx"
#include "../lib/named_print.jsx"
#include "../lib/quantity_print.jsx"
#include "../lib/remote_job.jsx"

// Step 2 run from printop: the mk agent calls this over COM, with no one at the
// dialogs — Illustrator.Application.DoJavaScriptFile(<this file>, [jobDir, root]).
// jobDir holds job.json (see lib/remote_job.jsx) and print_command.csv; root is the
// scripts folder (the one holding lib/ and nester/). Runs on the Step-1 masters
// document active in Illustrator what nhap_ten_so.jsx (+ xep_toi_uu.jsx / xep_nhanh.jsx)
// or xep_don_so_luong.jsx would, with the job's choices instead of the dialogs, saves the
// print page and leaves it open for review. Writes progress.json while it runs ({ stage:
// building / nesting / saving, and while nesting elapsed, sheets, evaluations }), then
// result.json — also the script's return value:
//   { ok: true, sourceDoc, outputPath, sheets, sheetsBuilt?, evaluations?, parts?,
//     squeezed?, nonDigit?, missingSo? }
//   { ok: false, error, userError (a problem staff can fix, see UserError), line?, missingSo? }

function runJob(jobDir, root) {
    var progressFile = new File(jobDir + '/progress.json');
    function progress(stage, extra) {
        var p = extra || {};
        p.stage = stage;
        try { writeTextFile(progressFile, toJSON(p)); } catch (e) { /* only informative */ }
    }

    var job = parseJSON(readTextFile(new File(jobDir + '/job.json')));
    validateJob(job);
    if (app.documents.length === 0) throw new UserError('Chưa mở file Step 1 (nhay_size.jsx) trong Illustrator.');
    var sourceDoc = app.activeDocument;
    if (detectPreparedSizes(sourceDoc).length === 0) {
        throw new UserError('File đang mở trong Illustrator (' + sourceDoc.name + ') không phải file Step 1 '
            + '(nhay_size.jsx). Hãy mở file Step 1 rồi chạy lại.');
    }
    var run = readPrintRun(sourceDoc, root, jobChooser(job, new File(jobDir + '/print_command.csv')));
    var nestOptions = jobNestOptions(job, function (p, elapsedMs) {
        progress('nesting', p ? { elapsed: elapsedMs, sheets: p.sheets, evaluations: p.evaluations }
                              : { elapsed: elapsedMs });
    });

    var result = { sourceDoc: sourceDoc.name }, doc;
    if (job.kind === 'named') {
        progress('building');
        var built = runNamedPrint(sourceDoc, run, function (missing) {
            if (job.ignoreMissingSo) return true;
            var e = new UserError('Lệnh in có số nhưng thiết kế thiếu text frame tên "' + SO + '" trên một số sản phẩm, '
                + 'nên số sẽ không được điền.');
            e.missingSo = missing;
            throw e;
        });
        doc = built.doc;
        result.sheetsBuilt = result.sheets = built.sheets;
        if (job.layout === 'optimized') {
            progress('nesting');
            var nested = nestPage(doc, nestableParts(doc), root, nestOptions);
            result.sheets = nested.after;
            result.evaluations = nested.evaluations;
        } else if (job.layout === 'quick') {
            result.sheets = quickLayoutPage(doc).after;
        }
        result.squeezed  = reportedParts(built.squeezed, job.layout !== 'none');
        result.nonDigit  = reportedParts(built.nonDigit, job.layout !== 'none');
        result.missingSo = built.missingSo;
    } else {
        var items = quantityPrintParts(sourceDoc, run);
        progress('nesting');
        var page = nestNewPage(sourceDoc, run.template, items, root, nestOptions);
        doc = page.doc;
        result.sheets = page.layout.sheets.length;
        result.evaluations = page.layout.evaluations;
        result.parts = items.length;
    }

    progress('saving');
    if (job.outputPath) doc.saveAs(new File(job.outputPath)); else doc.save();
    app.activeDocument = doc;
    result.outputPath = doc.fullName.fsName;
    return result;
}

// Run the job in args ([jobDir, root]) with Illustrator's own alerts off, and report how
// it went to result.json. Returns the report's JSON.
function runJobMain(args) {
    var jobDir = args[0], root = args[1] || new File($.fileName).parent.parent.fsName;
    if (!jobDir) return toJSON({ ok: false, error: 'Thiếu thư mục lệnh (jobDir).', userError: false });

    var result, prevUIL = app.userInteractionLevel;
    app.userInteractionLevel = UserInteractionLevel.DONTDISPLAYALERTS;
    try {
        result = runJob(jobDir, root);
        result.ok = true;
    } catch (e) {
        result = { ok: false, error: e.message, userError: e instanceof UserError };
        if (!result.userError) result.line = e.line;
        if (e.missingSo) result.missingSo = e.missingSo;
    } finally {
        app.userInteractionLevel = prevUIL;
    }
    var text = toJSON(result);
    writeTextFile(new File(jobDir + '/result.json'), text);
    return text;
}

runJobMain(typeof arguments === 'undefined' ? [] : arguments);
