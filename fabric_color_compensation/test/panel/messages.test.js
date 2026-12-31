'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { scanMessage, replaceMessage } = require('../../src/panel/messages');

const SCAN = { colors: [{}, {}], notCmyk: 0, unread: 0, covered: 0, compensated: false };
const RESULT = { items: 3, failed: 0, leftovers: 0, notCmyk: 0, unread: 0, overlays: { covered: 0, failed: 0, skipped: 0 } };

test('scanMessage', () => {
    assert.equal(scanMessage(SCAN), 'Có 2 màu trong vùng chọn.');
    assert.equal(scanMessage({ ...SCAN, notCmyk: 1, unread: 2, covered: 3, compensated: true }),
        'Có 2 màu trong vùng chọn. Không đọc/đổi được: 1 màu không phải CMYK, 2 chỗ bị lỗi. 3 chi tiết đã có lớp phủ trắng. File này đã được bù màu, đây là màu sau khi bù.');
});

test('replaceMessage', () => {
    assert.equal(replaceMessage(RESULT, 60), 'Đã đổi màu 3 hình. Ctrl+Z để về màu gốc.');
    assert.equal(replaceMessage({ ...RESULT, failed: 1, leftovers: 4 }, 0), 'Đã đổi màu 3 hình. LỖI 1 chỗ, hãy kiểm tra lại. Còn 4 chi tiết không đổi màu được. Ctrl+Z để về màu gốc.');
    assert.equal(replaceMessage({ ...RESULT, leftovers: 6, overlays: { covered: 1, failed: 2, skipped: 3 } }, 60),
        'Đã đổi màu 3 hình. Phủ trắng Overlay 60% lên 1 chi tiết. KHÔNG phủ được 2 chi tiết. Bỏ qua 3 ảnh đang khóa. Ctrl+Z để về màu gốc.');
});
