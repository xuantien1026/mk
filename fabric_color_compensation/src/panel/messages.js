// What the panel says about what Illustrator did.
'use strict';

// Sentences joined by spaces, without the empty ones.
function sentences(...parts) {
    return parts.filter(Boolean).join(' ');
}

function warning({ notCmyk, unread }) {
    const parts = [notCmyk && `${notCmyk} màu không phải CMYK`, unread && `${unread} chỗ bị lỗi`].filter(Boolean);
    return parts.length ? `Không đọc/đổi được: ${parts.join(', ')}.` : '';
}

function scanMessage(scan) {
    return sentences(
        `Có ${scan.colors.length} màu trong vùng chọn.`, warning(scan),
        scan.covered && `${scan.covered} chi tiết đã có lớp phủ trắng.`,
        scan.compensated && 'File này đã được bù màu, đây là màu sau khi bù.'
    );
}

function overlayMessage({ covered, failed, skipped }, opacity) {
    return sentences(
        covered && `Phủ trắng Overlay ${opacity}% lên ${covered} chi tiết.`,
        failed && `KHÔNG phủ được ${failed} chi tiết.`,
        skipped && `Bỏ qua ${skipped} ảnh đang khóa.`
    );
}

// result: what replaceColors gives; opacity: the overlays', 0 without.
function replaceMessage(result, opacity) {
    return sentences(
        `Đã đổi màu ${result.items} hình.`, result.failed && `LỖI ${result.failed} chỗ, hãy kiểm tra lại.`,
        overlayMessage(result.overlays, opacity),
        !opacity && result.leftovers && `Còn ${result.leftovers} chi tiết không đổi màu được.`,
        warning(result), 'Ctrl+Z để về màu gốc.'
    );
}

module.exports = { scanMessage, replaceMessage };
