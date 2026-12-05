// Layout engine 1 on one print page, for xep_nhanh.jsx and remote/run_job.jsx. Needs
// config.jsx, utils.jsx, sheet_layout.jsx, step1_parts.jsx, layout_sequential.jsx,
// output_parts.jsx.

// Rearrange the parts of print page doc (made by nhap_ten_so.jsx or
// xep_don_so_luong.jsx), in place, onto as few 159cm × 500cm sheets as the sequential
// layout manages: shirts and pants in rows in print order (per size: shirts, then
// pants), then sleeves filling the gaps. Throws a UserError when doc has no parts.
// Returns { parts (count), before, after (sheet counts) }.
function quickLayoutPage(doc) {
    var scale = doc.scaleFactor || 1;
    var items = readOutputParts(doc, scale);
    if (!items.length) {
        throw new UserError('Không có chi tiết nào trong trang in. Hãy chạy nhap_ten_so.jsx hoặc xep_don_so_luong.jsx trước.');
    }

    var parts = [], sleeves = [];
    for (var i = 0; i < items.length; i++) {
        var it = items[i];
        checkFits({ width: it.w, height: it.h }, it.label);
        var part = { w: it.w, h: it.h, label: it.label, data: it };
        if (indexIn(SLEEVE_SIDES, it.side) >= 0) sleeves.push(part); else parts.push(part);
    }

    var before = doc.artboards.length;
    var layout = layoutSequential(parts, sleeves);
    applyLayout(doc, layout, scale);
    return { parts: items.length, before: before, after: layout.sheets.length };
}
