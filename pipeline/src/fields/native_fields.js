// Fields whose text Illustrator does not write into the PDF: a TEN or SO with a Warp
// effect is drawn there as outlines only, so its text, font, size and place come from
// Illustrator's own data (the user's choice: designers keep their warped live text).
//
// A native field is like readFields' (see read_fields.js) but anchored at its centre:
// its matrix's origin is the text's alignment point, and its placeholder is '' (the
// text is centred on the origin). Its appearance is read from the PDF (pageFields), and
// `warp` says how to bend it: { style: 'arc', bend }.
'use strict';

const { textDocument, topLevelLayers, layerTexts, styleWarp, artboards } = require('../readers/native_doc');

function fail(layer, what) {
    throw new Error(`Lớp ${layer}: ${what}`);
}

// tree[path[0]][path[1]]..., or an error naming `what`.
function dig(tree, path, what) {
    let v = tree;
    for (const key of path) {
        v = v?.[key];
        if (v === undefined) throw new Error(`Dữ liệu chữ Illustrator: không tìm thấy ${what} (file lưu bằng phiên bản Illustrator khác?)`);
    }
    return v;
}

// Paragraph justification 2 is centred (decision 4 assumes every field is).
const CENTRED = 2;

// A point text's anchor. Illustrator writes it either as 0: [x, y], or (in other saves
// of the same file) as 1: { 0: [x, y, x, y, x, y, x, y] }, a box with all four corners
// on the point. A box with an area is area text, which is refused.
function framePoint(frame, layer) {
    if (frame['0'] !== undefined) return frame['0'];
    const box = dig(frame, ['1', '0'], 'điểm đặt chữ');
    const isPoint = box.length === 8 && box.every((v, i) => v === box[i % 2]);
    if (!isPoint) fail(layer, 'chữ trong khung (Area Type) chưa được hỗ trợ — hãy dùng chữ điểm (Point Type).');
    return [box[0], box[1]];
}

// What a story says: { text, font, size, hscale, frame: { point, matrix } }, from the
// text document's tree. The first run's style counts (as for PDF text).
function storyText(doc, index, layer) {
    const story = dig(doc, ['1', '1', index], `đoạn chữ ${index}`);
    const fonts = dig(doc, ['0', '1', '0'], 'danh sách font');
    const style = dig(story, ['0', '6', '0', 0, '0', '0', '6'], 'kiểu chữ');
    const paragraph = dig(story, ['0', '5', '0', 0, '0', '0', '5'], 'kiểu đoạn');
    if (paragraph['0'] !== CENTRED) fail(layer, 'chữ phải căn giữa (Align Center).');
    if (style['7'] !== undefined && style['7'] !== 1) fail(layer, 'chữ bị kéo giãn theo chiều dọc (Vertical Scale) chưa được hỗ trợ.');
    const frameIndex = dig(story, ['1', '0', 0, '0'], 'khung chữ của đoạn');
    const frame = dig(doc, ['0', '8', '0', frameIndex, '0'], `khung chữ ${frameIndex}`);
    return {
        text: dig(story, ['0', '0'], 'nội dung chữ').replace(/\r$/, ''),
        font: dig(fonts, [dig(style, ['0'], 'font của chữ'), '0', '0', '0'], 'tên font'),
        size: dig(style, ['1'], 'cỡ chữ'),
        hscale: style['6'] ?? 1,
        frame: { point: framePoint(frame, layer), matrix: dig(frame, ['2', '2'], 'ma trận khung chữ') }
    };
}

// The text's alignment point in the text document's coordinates (y down). A rotated
// or skewed frame is refused: only its translation has been checked against
// Illustrator's output.
function anchorOf(frame, layer) {
    const [a, b, c, d, tx, ty] = frame.matrix;
    if (a !== 1 || b !== 0 || c !== 0 || d !== 1) fail(layer, 'chữ bị xoay hoặc nghiêng chưa được hỗ trợ.');
    return [frame.point[0] + tx, frame.point[1] + ty];
}

// [pageIndex, point in that page's own coordinates (y up)] for a document point: the
// artboard holding it (artboards are the pages, in order).
function pagePoint(boards, [x, y], layer) {
    for (let i = 0; i < boards.length; i++) {
        const { origin, width, height } = boards[i];
        const local = [x - origin[0], height - (y - origin[1])];
        if (local[0] >= 0 && local[0] <= width && local[1] >= 0 && local[1] <= height) return [i, local];
    }
    return fail(layer, 'chữ nằm ngoài mọi artboard.');
}

// A Warp effect as a field's warp, or null without one: only Arc, horizontal, without
// distortion, bending up, is supported (that is what was measured).
function fieldWarp(warp, layer) {
    if (!warp || !warp.visible) return null;
    const arc = warp.style === 1 && warp.rotate === 0 && warp.horizontal === 0 && warp.vertical === 0 && warp.bend > 0;
    if (!arc) fail(layer, `hiệu ứng Warp chưa được hỗ trợ (chỉ Arc, Horizontal, cong lên, Distortion 0): ${JSON.stringify(warp)}.`);
    return { style: 'arc', bend: warp.bend };
}

// The fields of one layer's texts: [[pageIndex, field]].
function layerFields(native, doc, boards, layer) {
    return layerTexts(layer.lines).map(t => {
        const story = storyText(doc, t.story, layer.name);
        const [page, [x, y]] = pagePoint(boards, anchorOf(story.frame, layer.name), layer.name);
        return [page, {
            layer: layer.name,
            font: story.font,
            placeholder: '',
            text: story.text,
            matrix: [story.size * story.hscale, 0, 0, story.size, x, y],
            warp: fieldWarp(t.style && styleWarp(native, t.style), layer.name)
        }];
    });
}

// Map pageIndex -> { [layer]: field } for the texts of the layers named (only those
// are read: the others' text is in the PDF).
function nativeFields(native, layerNames) {
    const layers = topLevelLayers(native).filter(l => layerNames.includes(l.name));
    const out = new Map();
    if (!layers.length) return out;
    const doc = textDocument(native), boards = artboards(native);
    for (const layer of layers) {
        for (const [page, field] of layerFields(native, doc, boards, layer)) {
            const fields = out.get(page) ?? {};
            if (fields[layer.name]) fail(layer.name, `có nhiều hơn một chữ trên trang ${page + 1}.`);
            out.set(page, { ...fields, [layer.name]: field });
        }
    }
    return out;
}

module.exports = { dig, CENTRED, framePoint, storyText, anchorOf, pagePoint, fieldWarp, layerFields, nativeFields };
