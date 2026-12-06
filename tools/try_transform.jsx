#target illustrator
#include "../lib/transform.jsx"

// Manual check of the Transform primitives on a real part.
//
// Select one item (any part; to check opacity masks, select the item that carries one,
// e.g. the FADED group) and run. Enter "sx sy" to resize, or "sx sy dx dy" to resize
// and then move (dx right, dy up, in pt — "100 100 300 -200" is a move only).
// The script duplicates the item, in place, onto a new top layer "MK_TEST_TRANSFORM"
// and transforms the duplicate; the original is not touched. Compare by toggling that
// layer: everything — fades included — must stretch and move together. Delete the
// layer afterwards (or close without saving).

function main() {
    var doc = app.activeDocument;
    if (!doc.selection || doc.selection.length !== 1) {
        alert('Chọn đúng 1 đối tượng rồi chạy lại.');
        return;
    }
    var original = doc.selection[0];
    var answer = prompt('Tỉ lệ ngang, dọc (%) và (tuỳ chọn) di chuyển ngang, dọc (pt), cách nhau bởi dấu cách:',
                        '130 80 300 -200');
    if (!answer) return;
    var parts = answer.replace(/^\s+|\s+$/g, '').split(/\s+/);
    if (parts.length !== 2 && parts.length !== 4) {
        alert('Nhập 2 số (tỉ lệ) hoặc 4 số (tỉ lệ và di chuyển).');
        return;
    }
    var sx = Number(parts[0]), sy = Number(parts[1]);
    var dx = parts.length === 4 ? Number(parts[2]) : 0, dy = parts.length === 4 ? Number(parts[3]) : 0;

    doc.selection = null;
    var layer = doc.layers.add();
    layer.name = 'MK_TEST_TRANSFORM';
    var copy = original.duplicate(layer, ElementPlacement.PLACEATEND);
    var b0 = copy.geometricBounds;

    var t0 = new Date().getTime();
    copy = Transform.resize(doc, copy, sx, sy);   // each call throws if its result isn't exact
    copy = Transform.move(doc, copy, dx, dy);
    var secs = (new Date().getTime() - t0) / 1000;
    var b1 = copy.geometricBounds;

    alert('Đã biến đổi bản sao trên layer MK_TEST_TRANSFORM (' + secs.toFixed(1) + 's, kiểm tra: OK).\n'
        + 'Trước: ' + (b0[2] - b0[0]).toFixed(2) + ' x ' + (b0[1] - b0[3]).toFixed(2) + ' pt, trái=' + b0[0].toFixed(2) + ' trên=' + b0[1].toFixed(2) + '\n'
        + 'Sau:   ' + (b1[2] - b1[0]).toFixed(2) + ' x ' + (b1[1] - b1[3]).toFixed(2) + ' pt, trái=' + b1[0].toFixed(2) + ' trên=' + b1[1].toFixed(2) + '\n\n'
        + 'Bật/tắt layer MK_TEST_TRANSFORM để so sánh: mọi thứ (kể cả hiệu ứng mờ) phải giãn và di chuyển theo hình. '
        + 'Xoá layer này khi xong.');
}

try {
    main();
} catch (e) {
    alert('Lỗi: ' + e.message + (e.line ? '\nDòng: ' + e.line : ''));
} finally {
    Transform.cleanup();
}
