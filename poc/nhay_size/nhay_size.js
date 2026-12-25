#!/usr/bin/env node
// Headless port of nhay_size.jsx (size grading), no Illustrator: reads the design's
// PDF part and the outline (rập) file's native data, writes the Step-1 layout as PDF.
//
//   node nhay_size.js --design S2883.ai --rap "../../file_rap/X.ai" --sizes S,M,L
//                     [--variant TRUOC=TIM --variant TAY=BO ...] [--font F.otf] [--out out.pdf]
//
// Differences from nhay_size.jsx (POC scope): the fit box is the part's artboard, not
// the group's last path; no LOGO aspect correction yet; strokes inside the design scale
// with it (Illustrator's resize kept stroke widths); output is a PDF + JSON manifest.
'use strict';

const fs = require('fs');
const path = require('path');
const {
    PDFDocument, PDFOperator, clip, endPath, fill, stroke, fillAndStroke, moveTo, lineTo,
    appendBezierCurve, closePath, pushGraphicsState, popGraphicsState,
    setFillingCmykColor, setStrokingCmykColor, setLineWidth
} = require('pdf-lib');
const { readNativeText } = require('./src/ai_native');
const { readShapes } = require('./src/rap');
const { readDesign } = require('./src/design');
const { flattenSegments, roomAround, bottomCenterX, pathBounds, unionBounds, mapPath } = require('./src/geometry');
const { loadFont, sizeLabel } = require('./src/label');

// --- lib/config.jsx, lib/names.jsx -------------------------------------------------
const PT_PER_MM = 2.83465;
const SIZES = ['1 KID', '3 KID', '5 KID', '7 KID', '9 KID', '11 KID', '13 KID', '15 KID', 'XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL', '6XL'];
const THAN_TRUOC = 'THAN_TRUOC', THAN_SAU = 'THAN_SAU', TAY_TRAI = 'TAY_TRAI', TAY_PHAI = 'TAY_PHAI';
const QUAN_TRAI = 'QUAN_TRAI', QUAN_PHAI = 'QUAN_PHAI';
const QUAN_TRAI1 = 'QUAN_TRAI1', QUAN_TRAI2 = 'QUAN_TRAI2', QUAN_PHAI1 = 'QUAN_PHAI1', QUAN_PHAI2 = 'QUAN_PHAI2';
const SO_VECTOR_NAMES = ['SO_AO', 'SO_QUAN'];
const PART_NAMES = [THAN_TRUOC, THAN_SAU, TAY_TRAI, TAY_PHAI, QUAN_TRAI, QUAN_PHAI, QUAN_TRAI1, QUAN_TRAI2, QUAN_PHAI1, QUAN_PHAI2];

// --- nhay_size.jsx constants -------------------------------------------------------
const BACK = 'SAU', FRONT = 'TRUOC', SLEEVE = 'TAY', PANT = 'QUAN', PANT1 = 'QUAN1', PANT2 = 'QUAN2';
const TYPES = [BACK, FRONT, SLEEVE, PANT, PANT1, PANT2];
const SIZE_GLYPH_HEIGHT  = 5 * PT_PER_MM;
const SIZE_BOTTOM_GAP    = 1 * PT_PER_MM;
const SIZE_STROKE_WEIGHT = 0.2 * PT_PER_MM;
const WHITE = [0, 0, 0, 0], BLACK = [0, 0, 0, 1];

const DEFAULT_FONT = 'C:/Program Files/AI/Adobe Illustrator 2023/Support Files/Required/Fonts/MyriadPro-Regular.otf';

function parseArgs(argv) {
    const o = { variants: {} };
    for (let i = 2; i < argv.length; i++) {
        const k = argv[i], v = argv[i + 1];
        if (k === '--design') { o.design = v; i++; }
        else if (k === '--rap') { o.rap = v; i++; }
        else if (k === '--sizes') { o.sizes = v.split(',').map(s => s.trim()).filter(Boolean); i++; }
        else if (k === '--variant') { const [t, s] = v.split('='); o.variants[t] = s; i++; }
        else if (k === '--font') { o.font = v; i++; }
        else if (k === '--out') { o.out = v; i++; }
        else throw new Error('Unknown argument ' + k);
    }
    if (!o.design || !o.rap || !o.sizes) {
        throw new Error('Usage: node nhay_size.js --design D.ai --rap R.ai --sizes S,M,L [--variant TRUOC=TIM] [--font F.otf] [--out out.pdf]');
    }
    for (const s of o.sizes) if (!SIZES.includes(s)) throw new Error('Unknown size ' + s + ' (known: ' + SIZES.join(', ') + ')');
    return o;
}

// recordVariant(): {size}_{position}_{style} names -> styles per position.
function discoverVariants(names) {
    const variants = {}; TYPES.forEach(t => { variants[t] = []; });
    for (const name of names) {
        const parts = name.split('_');
        if (parts.length < 3) continue;
        const size = parts[0], position = parts[1], style = parts.slice(2).join('_');
        if (!variants.hasOwnProperty(position) || !SIZES.includes(size)) continue;
        if (!variants[position].includes(style)) variants[position].push(style);
    }
    return variants;
}

async function main() {
    const opt = parseArgs(process.argv);
    const t0 = Date.now();

    // Design: one artboard (page) per part.
    const designDoc = await PDFDocument.load(fs.readFileSync(opt.design), { updateMetadata: false });
    const design = readDesign(designDoc, PART_NAMES.concat(SO_VECTOR_NAMES));
    const has = n => !!design[n];
    const hasShirt   = has(THAN_TRUOC) && has(THAN_SAU);
    const hasSleeves = hasShirt && has(TAY_TRAI) && has(TAY_PHAI);
    const has4Pant = has(QUAN_TRAI1) && has(QUAN_TRAI2) && has(QUAN_PHAI1) && has(QUAN_PHAI2);
    const has2Pant = !has4Pant && has(QUAN_TRAI) && has(QUAN_PHAI);
    const hasPant  = has4Pant || has2Pant;
    if (!hasShirt && !hasPant) {
        throw new Error('File thiết kế không có nhóm thân áo (THAN_TRUOC + THAN_SAU) lẫn nhóm quần (QUAN_TRAI + QUAN_PHAI hoặc QUAN_TRAI1 + QUAN_TRAI2 + QUAN_PHAI1 + QUAN_PHAI2).');
    }

    // Outline file: named shapes from the native data.
    const rapDoc = await PDFDocument.load(fs.readFileSync(opt.rap), { updateMetadata: false });
    const shapes = readShapes(readNativeText(rapDoc));
    // The dialog lists styles in pageItems order (topmost first) and preselects the
    // first; the native data is written bottom-to-top, hence the reverse.
    const found = discoverVariants([...shapes.keys()].reverse());
    const variants = {};
    for (const t of TYPES) {
        variants[t] = opt.variants[t] !== undefined ? opt.variants[t] : (found[t][0] || null);
        if (opt.variants[t] !== undefined && !found[t].includes(opt.variants[t])) {
            throw new Error(`Kiểu ${t}=${opt.variants[t]} không có trong file rập (có: ${found[t].join(', ') || 'không có'})`);
        }
    }

    const font = loadFont(opt.font || DEFAULT_FONT);
    const outDoc = await PDFDocument.create();
    const page = outDoc.addPage();

    // Embed each used design page once; every size draws the same form XObject.
    const usedParts = Object.keys(design);
    const embedded = await outDoc.embedPdf(designDoc, usedParts.map(n => design[n].pageIndex));
    const emb = {}; usedParts.forEach((n, i) => { emb[n] = embedded[i]; });

    function shapeName(sz, type, variant) { return variant ? sz + '_' + type + '_' + variant : sz + '_' + type; }
    function requireShape(sz, type) {
        const name = shapeName(sz, type, variants[type]);
        const s = shapes.get(name);
        if (!s) throw new Error(`Không tìm thấy "${name}" trong file rập ${path.basename(opt.rap)}`);
        return { name, path: { subpaths: s.subpaths }, style: s.style };
    }
    // resize(-100, 100, ..., CENTER): mirror about the shape's geometric centre.
    function mirrored(shape) {
        const b = pathBounds(shape.path), cx = (b.left + b.right) / 2;
        const m = p => mapPath(p, -1, 2 * cx, 1, 0);
        return {
            name: shape.name, path: m(shape.path),
            style: shape.style && shape.style.map(it => ({ ...it, subpaths: m({ subpaths: it.subpaths }).subpaths }))
        };
    }

    function placeSizeLabel(sizeName, mask) {
        const label = sizeLabel(font, sizeName, SIZE_GLYPH_HEIGHT);
        const gap = SIZE_BOTTOM_GAP, labelW = label.width;
        const gb = pathBounds(mask.path);
        const maskBottom = gb.bottom, maskMidY = (gb.top + gb.bottom) / 2;
        const segs = flattenSegments(mask.path, 24, []);
        let refX = bottomCenterX(segs, maskBottom, 1 * PT_PER_MM);
        if (refX === null) refX = (gb.left + gb.right) / 2;
        let glyphBottomY = maskBottom + gap, centerX = refX;
        for (let y = maskBottom + gap; y <= maskMidY; y += 0.5 * PT_PER_MM) {
            const room = roomAround(segs, refX, y - gap, y + SIZE_GLYPH_HEIGHT + gap, 8);
            if (room && room.right - room.left >= labelW + 2 * gap) {
                glyphBottomY = y;
                centerX = (room.left + room.right) / 2;
                break;
            }
        }
        return mapPath(label.path, 1, centerX - labelW / 2, 1, glyphBottomY);
    }

    const instances = [];
    function resizeAndMask(part, mask, instanceName, sizeName) {
        const d = design[part];
        const gb = pathBounds(mask.path);
        const maskW = gb.right - gb.left, maskH = gb.top - gb.bottom;
        const scaleX = maskW / d.width, scaleY = maskH / d.height;
        if (!isFinite(scaleX) || !isFinite(scaleY) || scaleX <= 0 || scaleY <= 0) {
            throw new Error(`Không thể nhảy size cho ${part}, size ${sizeName} — hình khuôn trong file rập bị lỗi.\n`
                + `Hình khuôn "${mask.name}": rộng=${maskW}, cao=${maskH}\nArtboard thiết kế: rộng=${d.width}, cao=${d.height}`);
        }
        const cx = (gb.left + gb.right) / 2, cy = (gb.top + gb.bottom) / 2;
        const style = mask.style || [];
        const vis = style.length
            ? unionBounds(style.map(it => pathBounds({ subpaths: it.subpaths })))
            : gb;
        const inst = {
            name: instanceName, size: sizeName, part, shape: mask.name,
            mask: mask.path, style,
            design: { emb: emb[part], x: cx - d.width / 2 * scaleX, y: cy - d.height / 2 * scaleY, sx: scaleX, sy: scaleY },
            label: placeSizeLabel(sizeName, mask),
            vis, dx: 0, dy: 0
        };
        instances.push(inst);
        return inst;
    }

    // Outline visible bounds (stroke/outline bands included), as visBounds() measures.
    function visBounds(inst) {
        const b = inst.vis;
        return { left: b.left + inst.dx, top: b.top + inst.dy, width: b.right - b.left, height: b.top - b.bottom };
    }
    function moveWithOutline(inst, newX, newY) {
        const vb = visBounds(inst);
        inst.dx += newX - vb.left;
        inst.dy += newY - vb.top;
    }

    // --- layout, as in nhay_size.jsx ---------------------------------------------
    const OUT_W = 575 * 10 * PT_PER_MM, OUT_H = 575 * 10 * PT_PER_MM;
    const outRect = [0, OUT_H, OUT_W, 0];
    const bgWidth = 1.6 * 1000 * PT_PER_MM;
    const spacing = 3 * PT_PER_MM;
    const padding = spacing / 2;
    const columnGap = 10 * 10 * PT_PER_MM;
    let bgLeft = outRect[0];
    const bgTop = outRect[1];
    let currentTop = bgTop;
    function fitRow(rowHeight) {
        if (currentTop - rowHeight >= outRect[3] || currentTop === bgTop) return;
        bgLeft += bgWidth + columnGap;
        currentTop = bgTop;
        if (bgLeft + bgWidth > outRect[2]) {
            throw new Error('Quá nhiều size cho một file (vượt quá khổ 575cm × 575cm). Hãy chọn ít size hơn.');
        }
    }

    for (const sz of opt.sizes) {
        if (hasShirt) {
            const backGrp  = resizeAndMask(THAN_SAU,   requireShape(sz, BACK),  sz + '_BACK',  sz);
            const frontGrp = resizeAndMask(THAN_TRUOC, requireShape(sz, FRONT), sz + '_FRONT', sz);
            const frontVB = visBounds(frontGrp), backVB = visBounds(backGrp);
            if (hasSleeves) {
                const sleeve = requireShape(sz, SLEEVE);
                const leftSlvGrp  = resizeAndMask(TAY_TRAI, sleeve,           sz + '_LEFT_SLEEVE',  sz);
                const rightSlvGrp = resizeAndMask(TAY_PHAI, mirrored(sleeve), sz + '_RIGHT_SLEEVE', sz);
                const lSlvVB = visBounds(leftSlvGrp), rSlvVB = visBounds(rightSlvGrp);
                const sleeveColHeight = lSlvVB.height + spacing + rSlvVB.height;
                const sleeveColWidth  = Math.max(lSlvVB.width, rSlvVB.width);
                const row1Height = Math.max(frontVB.height, backVB.height, sleeveColHeight) + padding * 2;
                const row1Width  = frontVB.width + spacing + backVB.width + spacing + sleeveColWidth;
                fitRow(row1Height);
                const row1StartX   = bgLeft + (bgWidth - row1Width) / 2;
                const sleeveColX   = row1StartX + frontVB.width + spacing + backVB.width + spacing;
                const sleeveColTop = currentTop - (row1Height - sleeveColHeight) / 2;
                moveWithOutline(frontGrp,    row1StartX,                                       currentTop - (row1Height - frontVB.height) / 2);
                moveWithOutline(backGrp,     row1StartX + frontVB.width + spacing,             currentTop - (row1Height - backVB.height)  / 2);
                moveWithOutline(leftSlvGrp,  sleeveColX + (sleeveColWidth - lSlvVB.width) / 2, sleeveColTop);
                moveWithOutline(rightSlvGrp, sleeveColX + (sleeveColWidth - rSlvVB.width) / 2, sleeveColTop - lSlvVB.height - spacing);
                currentTop -= row1Height;
            } else {
                const row1Height = Math.max(frontVB.height, backVB.height) + padding * 2;
                const row1Width  = frontVB.width + spacing + backVB.width;
                fitRow(row1Height);
                const row1StartX = bgLeft + (bgWidth - row1Width) / 2;
                moveWithOutline(frontGrp, row1StartX,                           currentTop - (row1Height - frontVB.height) / 2);
                moveWithOutline(backGrp,  row1StartX + frontVB.width + spacing, currentTop - (row1Height - backVB.height)  / 2);
                currentTop -= row1Height;
            }
        }
        if (hasPant) {
            const pantGrps = [];
            if (has2Pant) {
                const s = requireShape(sz, PANT);
                pantGrps.push(resizeAndMask(QUAN_TRAI, s,           sz + '_LEFT_PANT',  sz));
                pantGrps.push(resizeAndMask(QUAN_PHAI, mirrored(s), sz + '_RIGHT_PANT', sz));
            } else {
                const s1 = requireShape(sz, PANT1), s2 = requireShape(sz, PANT2);
                // Right leg pieces cross over: flipped QUAN1 takes QUAN_PHAI2, flipped QUAN2 takes QUAN_PHAI1.
                pantGrps.push(resizeAndMask(QUAN_TRAI1, s1,           sz + '_LEFT_PANT_1',  sz));
                pantGrps.push(resizeAndMask(QUAN_TRAI2, s2,           sz + '_LEFT_PANT_2',  sz));
                pantGrps.push(resizeAndMask(QUAN_PHAI1, mirrored(s2), sz + '_RIGHT_PANT_1', sz));
                pantGrps.push(resizeAndMask(QUAN_PHAI2, mirrored(s1), sz + '_RIGHT_PANT_2', sz));
            }
            const vbs = []; let maxH = 0, rowW = 0;
            pantGrps.forEach((g, i) => {
                vbs[i] = visBounds(g);
                if (vbs[i].height > maxH) maxH = vbs[i].height;
                rowW += vbs[i].width + (i > 0 ? spacing : 0);
            });
            const rowH = maxH + padding * 2;
            fitRow(rowH);
            let px = bgLeft + (bgWidth - rowW) / 2;
            pantGrps.forEach((g, j) => {
                moveWithOutline(g, px, currentTop - padding - (maxH - vbs[j].height));
                px += vbs[j].width + spacing;
            });
            currentTop -= rowH;
        }
    }

    // Vector digit sets (SO_AO / SO_QUAN) carried over unscaled, one row each.
    const soRows = [];
    for (const n of SO_VECTOR_NAMES) {
        if (!design[n]) continue;
        const d = design[n];
        const soRowH = d.height + padding * 2;
        fitRow(soRowH);
        soRows.push({ name: n, emb: emb[n], x: bgLeft + padding, y: currentTop - padding - d.height, w: d.width, h: d.height });
        currentTop -= soRowH;
    }

    // --- draw --------------------------------------------------------------------
    const ops = [];
    const pathOps = (p, dx, dy) => {
        for (const sp of p.subpaths) {
            for (const c of sp.cmds) {
                if (c.op === 'M') ops.push(moveTo(c.x + dx, c.y + dy));
                else if (c.op === 'L') ops.push(lineTo(c.x + dx, c.y + dy));
                else ops.push(appendBezierCurve(c.x1 + dx, c.y1 + dy, c.x2 + dx, c.y2 + dy, c.x + dx, c.y + dy));
            }
            if (sp.closed) ops.push(closePath());
        }
    };
    const flush = () => { if (ops.length) { page.pushOperators(...ops); ops.length = 0; } };

    for (const inst of instances) {
        const { dx, dy } = inst;
        // _FINAL: design clipped by the shape, SIZE label on top inside the clip.
        ops.push(pushGraphicsState());
        pathOps(inst.mask, dx, dy);
        ops.push(clip(), endPath());
        flush();
        page.drawPage(inst.design.emb, { x: inst.design.x + dx, y: inst.design.y + dy, xScale: inst.design.sx, yScale: inst.design.sy });
        ops.push(setFillingCmykColor(...WHITE), setStrokingCmykColor(...BLACK), setLineWidth(SIZE_STROKE_WEIGHT));
        pathOps(inst.label, dx, dy);
        ops.push(fillAndStroke(), popGraphicsState());
        // _OUTLINE: the rập shape's own appearance (white + black bands) on top.
        for (const it of inst.style) {
            ops.push(pushGraphicsState());
            if (it.fill) ops.push(setFillingCmykColor(...it.fill));
            if (it.stroke) ops.push(setStrokingCmykColor(...it.stroke), setLineWidth(it.width));
            pathOps({ subpaths: it.subpaths }, dx, dy);
            if (it.fill && it.stroke) ops.push(fillAndStroke());
            else if (it.fill) ops.push(PDFOperator.of(it.evenOdd ? 'f*' : 'f'));
            else ops.push(stroke());
            ops.push(popGraphicsState());
        }
        if (!inst.style.length) {   // no appearance found: a plain black cut line
            ops.push(pushGraphicsState(), setStrokingCmykColor(...BLACK), setLineWidth(1));
            pathOps(inst.mask, dx, dy);
            ops.push(stroke(), popGraphicsState());
        }
        flush();
    }
    for (const r of soRows) page.drawPage(r.emb, { x: r.x, y: r.y });

    // Crop the page to what was used (the layout itself runs on the 575cm canvas).
    const boxes = instances.map(i => { const v = visBounds(i); return { left: v.left, top: v.top, right: v.left + v.width, bottom: v.top - v.height }; })
        .concat(soRows.map(r => ({ left: r.x, top: r.y + r.h, right: r.x + r.w, bottom: r.y })));
    const used = unionBounds(boxes);
    const margin = 10 * PT_PER_MM;
    page.setMediaBox(0, used.bottom - margin, used.right + margin, OUT_H - (used.bottom - margin));

    const out = opt.out || path.join(path.dirname(opt.design), path.basename(opt.design, path.extname(opt.design)) + ' SIZE.pdf');
    fs.writeFileSync(out, await outDoc.save());

    const mm = v => +(v / PT_PER_MM).toFixed(2);
    const manifest = {
        design: path.basename(opt.design), rap: path.basename(opt.rap), sizes: opt.sizes, variants,
        instances: instances.map(i => {
            const v = visBounds(i);
            return { name: i.name, size: i.size, part: i.part, shape: i.shape,
                     outlineMm: { left: mm(v.left), top: mm(v.top), width: mm(v.width), height: mm(v.height) } };
        })
    };
    fs.writeFileSync(out.replace(/\.pdf$/i, '') + '.json', JSON.stringify(manifest, null, 2));
    console.log(`Variants: ${JSON.stringify(variants)}`);
    console.log(`Wrote ${out} (${instances.length} parts, page ${mm(used.right + margin)} x ${mm(OUT_H - used.bottom + margin)} mm) in ${Date.now() - t0} ms`);
}

main().catch(e => { console.error('Error: ' + e.message); process.exit(1); });
