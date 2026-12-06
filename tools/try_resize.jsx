#target illustrator
#include "../lib/transform.jsx"

// Manual check of Transform.resize on a real part.
//
// Select one item (any part; to check opacity masks, select the item that carries one,
// e.g. the FADED group) and run. The script duplicates it, in place, onto a new top
// layer "MK_TEST_RESIZE" and resizes the duplicate. The original is not touched.
// Compare by toggling that layer's visibility: everything — fades included — must
// stretch together. Delete the layer afterwards (or close without saving).

function main() {
    var doc = app.activeDocument;
    if (!doc.selection || doc.selection.length !== 1) {
        alert('Chọn đúng 1 đối tượng rồi chạy lại.');
        return;
    }
    var original = doc.selection[0];
    var answer = prompt('Tỉ lệ ngang và dọc (%), cách nhau bởi dấu cách:', '130 80');
    if (!answer) return;
    var parts = answer.replace(/^\s+|\s+$/g, '').split(/\s+/);
    var sx = Number(parts[0]), sy = Number(parts[1]);

    doc.selection = null;
    var layer = doc.layers.add();
    layer.name = 'MK_TEST_RESIZE';
    var copy = original.duplicate(layer, ElementPlacement.PLACEATEND);
    var b0 = copy.geometricBounds;

    var t0 = new Date().getTime();
    copy = Transform.resize(doc, copy, sx, sy);   // throws if the result isn't exact
    var secs = (new Date().getTime() - t0) / 1000;
    var b1 = copy.geometricBounds;

    alert('Đã đổi kích thước bản sao trên layer MK_TEST_RESIZE (' + secs.toFixed(1) + 's).\n'
        + 'Trước: ' + (b0[2] - b0[0]).toFixed(2) + ' x ' + (b0[1] - b0[3]).toFixed(2) + ' pt\n'
        + 'Sau:   ' + (b1[2] - b1[0]).toFixed(2) + ' x ' + (b1[1] - b1[3]).toFixed(2) + ' pt (kiểm tra: OK)\n\n'
        + 'Bật/tắt layer MK_TEST_RESIZE để so sánh: mọi thứ (kể cả hiệu ứng mờ) phải giãn theo hình. '
        + 'Xoá layer này khi xong.');
}

try {
    main();
} catch (e) {
    alert('Lỗi: ' + e.message + (e.line ? '\nDòng: ' + e.line : ''));
} finally {
    Transform.cleanup();
}
