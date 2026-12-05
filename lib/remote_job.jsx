// A printop job for remote/run_job.jsx — the parts with no Illustrator dependency, so
// they run under node --test too. Needs utils.jsx (UserError), print_command.jsx.
//
// A job (job.json, written by the agent from printop's job) is:
//   kind            'named' (nhap_ten_so.jsx) or 'quantity' (xep_don_so_luong.jsx)
//   form            'NAM' or 'NỮ' — required when the print command has NỮ rows
//   variant         the Mẫu to print — required when the print command mixes several
//   layout          named only: 'optimized' (xep_toi_uu.jsx), 'quick' (xep_nhanh.jsx)
//                   or 'none' (keep nhap_ten_so.jsx's own layout)
//   timeLimit       seconds the nester may search (optimized / quantity), default 60
//   shirtsFirst, bySize   the nester's options (see nestStages, layout_nest.jsx)
//   ignoreMissingSo named only: build even when some products have no SO for the numbers
//   outputPath      where to save the print page (optional: else it stays in temp)

var JOB_KINDS   = ['named', 'quantity'];
var JOB_LAYOUTS = ['optimized', 'quick', 'none'];

// Throws a UserError naming the first thing wrong with job.
function validateJob(job) {
    if (!contains(JOB_KINDS, job.kind)) throw new UserError('Loại lệnh không hợp lệ: ' + job.kind);
    if (job.kind === 'named' && !contains(JOB_LAYOUTS, job.layout)) {
        throw new UserError('Cách xếp không hợp lệ: ' + job.layout);
    }
    if (job.timeLimit != null && !(job.timeLimit > 0 && job.timeLimit % 1 === 0)) {
        throw new UserError('Thời gian không hợp lệ: ' + job.timeLimit);
    }
}

// Whether job nests its page with the nester (layout engine 2).
function jobNests(job) {
    return job.kind === 'quantity' || job.layout === 'optimized';
}

// The nester's options (see askNestOptions, nest_page.jsx) for job, onProgress passed on.
function jobNestOptions(job, onProgress) {
    return { timeLimit: job.timeLimit || 60, shirtsFirst: !!job.shirtsFirst, bySize: !!job.bySize,
             onProgress: onProgress };
}

// readPrintRun's choices (print_pages.jsx) made from job instead of asked: the print
// command is file, and form / variant are job's. Never cancels: a choice the print
// command needs but job lacks, or one that matches none of its rows, throws a UserError.
function jobChooser(job, file) {
    return {
        file: function () { return file; },
        form: function (rows) {
            var hasFemale = hasFemaleForm(rows);
            if (!job.form) {
                if (hasFemale) throw new UserError('Lệnh in có cả form NAM và NỮ: hãy chọn form cần in.');
                return false;
            }
            var female = foldAscii(job.form) === 'nu';
            if (female && !hasFemale) throw new UserError('Lệnh in không có dòng nào form NỮ.');
            return female;
        },
        variant: function (values) {
            if (job.variant == null || job.variant === '') {
                if (values.length > 1) {
                    throw new UserError('Lệnh in có nhiều mẫu (' + values.join(', ') + '): hãy chọn mẫu cần in.');
                }
                return values[0];
            }
            if (!contains(values, job.variant)) {
                throw new UserError('Lệnh in không có mẫu "' + job.variant + '" cho form đã chọn.');
            }
            return job.variant;
        }
    };
}

// buildPrintPage's squeezed / nonDigit parts ([{ sheet, name, number }]) for printop:
// without their sheet once the page has been laid out again (relaid), as it no longer
// says where they are.
function reportedParts(parts, relaid) {
    var out = [];
    for (var i = 0; i < parts.length; i++) {
        var p = { name: parts[i].name, number: parts[i].number };
        if (!relaid) p.sheet = parts[i].sheet;
        out.push(p);
    }
    return out;
}
