#target illustrator
#include "lib/names.jsx"
#include "lib/config.jsx"
#include "lib/utils.jsx"
#include "lib/validate.jsx"
#include "lib/transform.jsx"

// Thrown when the user cancels a dialog — the outer catch ends the script silently.
function CancelledError() {
    this.name    = 'CancelledError';
    this.message = 'User cancelled.';
}
CancelledError.prototype = new Error();

// Shape type identifiers — must match the naming convention in the outline .ai files
var BACK   = 'SAU';
var FRONT  = 'TRUOC';
var SLEEVE = 'TAY';
var PANT   = 'QUAN';   // 2-shape pant: one shape per leg (right is mirrored)
var PANT1  = 'QUAN1';  // 4-shape pant: two left shapes (both mirrored for the right)
var PANT2  = 'QUAN2';

// SIZE label layout
var SIZE_GLYPH_HEIGHT = 5 * PT_PER_MM;  // visible glyphs scaled to exactly 5mm tall
var SIZE_BOTTOM_GAP   = 1 * PT_PER_MM;  // glyph bottom sits 1mm above the design bottom edge
var SIZE_STROKE_WEIGHT = 0.2 * PT_PER_MM; // black outline around the white SIZE glyphs

// -------------------------------------------------------
// Outline files: discovered from the file_rap folder next to the script
// (subfolders included).
// No config file — the available styles are parsed straight from each .ai's item
// names, which follow the {size}_{position}_{style} convention (see HDSD.md).
// -------------------------------------------------------
var OUTLINE_FOLDER = new File($.fileName).parent.fsName + '/file_rap';

function contains(arr, value) {
    for (var i = 0; i < arr.length; i++) if (arr[i] === value) return true;
    return false;
}

// Recursively collect every .ai file under `folder` (subfolders included).
// Hidden entries (names starting with ".") are skipped.
function collectAiFiles(folder, out) {
    var entries = folder.getFiles();
    for (var i = 0; i < entries.length; i++) {
        var entry = entries[i];
        if (/^\./.test(decodeURI(entry.name))) continue;
        if (entry instanceof Folder) collectAiFiles(entry, out);
        else if (/\.ai$/i.test(entry.name)) out.push(entry);
    }
}

// Path of `file` relative to the outline folder, without the .ai extension
// (e.g. "Ao/ao_thun_co_tron"). Used as the display name in the dialog.
function outlineDisplayName(file) {
    var root = new Folder(OUTLINE_FOLDER).fsName.replace(/\\/g, '/');
    var path = file.fsName.replace(/\\/g, '/');
    if (path.indexOf(root + '/') === 0) path = path.substring(root.length + 1);
    else path = decodeURI(file.name);
    return path.replace(/\.ai$/i, '');
}

// List every .ai file in the outline folder and its subfolders, sorted by display name.
function loadOutlineFiles() {
    var folder = new Folder(OUTLINE_FOLDER);
    if (!folder.exists) throw new Error('Khong tim thay thu muc: ' + folder.fsName);
    var files = [];
    collectAiFiles(folder, files);
    if (files.length === 0) throw new Error('Khong co file .ai nao trong thu muc: ' + folder.fsName);
    files.sort(function (a, b) {
        var x = outlineDisplayName(a).toLowerCase(), y = outlineDisplayName(b).toLowerCase();
        return x < y ? -1 : (x > y ? 1 : 0);
    });
    return files;
}

// If an item name matches {size}_{position}_{style}, record its style under that position.
function recordVariant(name, variants) {
    if (!name) return;
    var parts = name.split('_');
    if (parts.length < 3) return;              // no style component (e.g. plain "L_SAU")
    var size     = parts[0];
    var position = parts[1];
    var style    = parts.slice(2).join('_');   // style may itself contain underscores
    if (!variants.hasOwnProperty(position)) return; // not a known position
    if (!contains(SIZES, size)) return;             // not a known size
    if (!contains(variants[position], style)) variants[position].push(style);
}

// Open an outline file and collect the distinct style variants per position.
function discoverVariants(file) {
    var variants = {};
    variants[BACK] = []; variants[FRONT] = []; variants[SLEEVE] = [];
    variants[PANT] = []; variants[PANT1] = []; variants[PANT2] = [];
    var doc = app.open(file);
    for (var i = 0; i < doc.pageItems.length; i++) {
        recordVariant(doc.pageItems[i].name, variants);
    }
    doc.close(SaveOptions.DONOTSAVECHANGES);
    return variants;
}

// -------------------------------------------------------
// Dialog: pick outline file, shape variants, and sizes — all in one
// -------------------------------------------------------
function selectOptions() {
    var files = loadOutlineFiles();

    // Only list the files up front; a file is opened and scanned for its variants the
    // first time it is selected (results are cached so each file is scanned at most once).
    // Display name = path relative to file_rap, without the .ai extension.
    var fileNames      = [];
    var variantsByPath = {};
    for (var f = 0; f < files.length; f++) {
        fileNames.push(outlineDisplayName(files[f]));
    }

    var TYPES = [BACK, FRONT, SLEEVE, PANT, PANT1, PANT2];

    var dlg = new Window('dialog', 'Step 1 — Resize Options');
    dlg.orientation = 'column';
    dlg.alignChildren = 'fill';

    // File selector
    var fileRow = dlg.add('group');
    fileRow.orientation = 'row';
    var fileLbl = fileRow.add('statictext', undefined, 'Outline file:');
    fileLbl.preferredSize = [80, 20];
    var fileDropdown = fileRow.add('dropdownlist', undefined, fileNames);
    fileDropdown.preferredSize = [220, 20];
    // No initial selection: nothing is loaded until the user picks a file.

    function variantsForSelection() {
        if (!fileDropdown.selection) return {};
        var file = files[fileDropdown.selection.index];
        if (!variantsByPath.hasOwnProperty(file.fsName)) {
            variantsByPath[file.fsName] = discoverVariants(file);
        }
        return variantsByPath[file.fsName];
    }

    // Variant dropdowns (one per type)
    var variantRows      = {};
    var variantDropdowns = {};
    var initialVariants  = variantsForSelection();
    for (var t = 0; t < TYPES.length; t++) {
        var type     = TYPES[t];
        var variants = initialVariants[type] || [];
        var row      = dlg.add('group');
        row.orientation = 'row';
        var lbl = row.add('statictext', undefined, type + ':');
        lbl.preferredSize = [80, 20];
        var dd = row.add('dropdownlist', undefined, variants);
        dd.preferredSize = [220, 20];
        if (variants.length > 0) dd.selection = 0;
        row.visible      = variants.length > 0;
        variantRows[type]      = row;
        variantDropdowns[type] = dd;
    }

    // Refresh variant dropdowns when the file selection changes
    function refreshVariants() {
        var entry = variantsForSelection();
        for (var t = 0; t < TYPES.length; t++) {
            var type     = TYPES[t];
            var variants = entry[type] || [];
            var dd       = variantDropdowns[type];
            dd.removeAll();
            for (var i = 0; i < variants.length; i++) dd.add('item', variants[i]);
            if (variants.length > 0) dd.selection = 0;
            variantRows[type].visible = variants.length > 0;
        }
        dlg.layout.layout(true);
    }
    fileDropdown.onChange = refreshVariants;

    // Order code (optional): printed after the size on every piece, e.g. "S - MK2611-1".
    var codeRow = dlg.add('group');
    codeRow.orientation = 'row';
    var codeLbl = codeRow.add('statictext', undefined, 'Mã đơn hàng:');
    codeLbl.preferredSize = [80, 20];
    var codeInput = codeRow.add('edittext', undefined, '');
    codeInput.preferredSize = [220, 20];

    // Size checkboxes
    var sizesPanel = dlg.add('panel', undefined, 'Sizes to prepare');
    sizesPanel.orientation = 'row';
    var checks = {};
    for (var i = 0; i < SIZES.length; i++) {
        checks[SIZES[i]] = sizesPanel.add('checkbox', undefined, SIZES[i]);
    }

    var btns = dlg.add('group');
    btns.alignment = 'center';
    btns.add('button', undefined, 'OK',     {name: 'ok'});
    btns.add('button', undefined, 'Cancel', {name: 'cancel'});

    if (dlg.show() !== 1) throw new CancelledError();
    if (!fileDropdown.selection) throw new Error('Chua chon file rap.');

    var selectedSizes = [];
    for (var i = 0; i < SIZES.length; i++) {
        if (checks[SIZES[i]].value) selectedSizes.push(SIZES[i]);
    }
    if (selectedSizes.length === 0) throw new Error('Chua chon size nao.');

    var variants = {};
    for (var t = 0; t < TYPES.length; t++) {
        var sel = variantDropdowns[TYPES[t]].selection;
        variants[TYPES[t]] = sel ? sel.text : null;
    }

    return {
        file:      files[fileDropdown.selection.index],
        variants:  variants,
        sizes:     selectedSizes,
        orderCode: codeInput.text.replace(/^\s+|\s+$/g, '')
    };
}

// -------------------------------------------------------
// Helpers
// -------------------------------------------------------
// Existence check via the native getByName (fast, C-level) — do NOT use the scripted
// findAllItemsByName for this: it walks the whole document tree in interpreted code.
function hasItem(collection, name) {
    try { collection.getByName(name); return true; } catch (e) { return false; }
}


function copyItemToDoc(itemName, fromDoc, toDoc) {
    var item = requireItem(fromDoc.pageItems, itemName, fromDoc.name);
    var savedName = item.name;
    var destLayer = toDoc.layers[0];
    var wasLocked = destLayer.locked;
    destLayer.locked = false;
    var copy = item.duplicate(destLayer, ElementPlacement.PLACEATEND);
    destLayer.locked = wasLocked;
    item.name = savedName;
    // The caller renames this copy for layout (e.g. "XS_PANT_SHAPE"), which loses the
    // original outline (rập) name. Stash it in .note so error messages can report the
    // real shape name (e.g. "XS_QUAN_DAIROI"). .note survives duplicate(), so mirrored
    // copies carry it too.
    copy.note = savedName;
    return copy;
}

// TextFrame.geometricBounds extends to the font's descender line, not the actual
// glyph ink. Outline a throwaway copy to measure the true extent of the visible
// glyphs. Returns [left, top, right, bottom].
function glyphBounds(textFrame) {
    var dup      = textFrame.duplicate();
    var outlined = dup.createOutline();
    var b        = outlined.geometricBounds;
    outlined.remove();
    return b;
}

// The text of a piece's SIZE label: the size, then the order code when one was entered
// ("S - MK2611-1"), else the size alone.
function sizeLabelText(sizeName, orderCode) {
    return orderCode ? sizeName + ' - ' + orderCode : sizeName;
}

// Build a SIZE label from scratch. We know its text, glyph height and placement, so
// the design file no longer has to provide a SIZE text frame. Created on parkLayer;
// placeSizeLabel then scales, positions and styles it.
function makeSizeLabel(sizeName, parkLayer) {
    var label = parkLayer.textFrames.add();
    label.contents = sizeName;
    label.name = SIZE;
    return label;
}

// Gather every PathItem inside a mask shape (it may be a plain path, a compound path,
// or a group of paths).
function collectPaths(item, out) {
    if (!out) out = [];
    if (item.typename === 'PathItem') {
        out.push(item);
    } else if (item.typename === 'CompoundPathItem') {
        for (var i = 0; i < item.pathItems.length; i++) out.push(item.pathItems[i]);
    } else if (item.typename === 'GroupItem') {
        for (var j = 0; j < item.pageItems.length; j++) collectPaths(item.pageItems[j], out);
    }
    return out;
}

// Cubic Bézier point at t for control points p0..p3 ([x, y]).
function bezierPoint(p0, p1, p2, p3, t) {
    var mt = 1 - t, a = mt * mt * mt, b = 3 * mt * mt * t, c = 3 * mt * t * t, d = t * t * t;
    return [a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0],
            a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]];
}

// Flatten a path into straight [ [x,y],[x,y] ] segments (Béziers sampled in `steps`).
function flattenSegments(pathItem, steps, segs) {
    var pp = pathItem.pathPoints, n = pp.length;
    if (n < 2) return segs;
    var count = pathItem.closed ? n : n - 1;
    for (var i = 0; i < count; i++) {
        var a = pp[i], b = pp[(i + 1) % n];
        var p0 = a.anchor, p1 = a.rightDirection, p2 = b.leftDirection, p3 = b.anchor, prev = p0;
        for (var s = 1; s <= steps; s++) {
            var cur = bezierPoint(p0, p1, p2, p3, s / steps);
            segs.push([prev, cur]);
            prev = cur;
        }
    }
    return segs;
}

// The parts of the horizontal line y = Y that lie inside the (flattened) shape, as
// sorted [left, right] pairs (even-odd rule). A bottom that curves upward yields
// several pairs near the bottom — e.g. the two corners either side of the arch.
function intervalsAtY(segs, Y) {
    var xs = [];
    for (var i = 0; i < segs.length; i++) {
        var a = segs[i][0], b = segs[i][1], ya = a[1], yb = b[1];
        if ((ya <= Y && Y < yb) || (yb <= Y && Y < ya)) {
            xs.push(a[0] + (b[0] - a[0]) * (Y - ya) / (yb - ya));
        }
    }
    xs.sort(function (p, q) { return p - q; });
    var out = [];
    for (var j = 0; j + 1 < xs.length; j += 2) out.push([xs[j], xs[j + 1]]);
    return out;
}

// Horizontal room around x that stays inside the shape for every y in [y0, y1]
// (sampled on `lines` + 1 scanlines). Null if x falls outside the shape anywhere.
function roomAround(segs, x, y0, y1, lines) {
    var left = -Infinity, right = Infinity;
    for (var k = 0; k <= lines; k++) {
        var ivs = intervalsAtY(segs, y0 + (y1 - y0) * k / lines), iv = null;
        for (var i = 0; i < ivs.length; i++) {
            if (ivs[i][0] <= x && x <= ivs[i][1]) { iv = ivs[i]; break; }
        }
        if (!iv) return null;
        if (iv[0] > left)  left  = iv[0];
        if (iv[1] < right) right = iv[1];
    }
    return { left: left, right: right };
}

// Center x of the shape's lowest points (within tol of bottomY). For a flat hem it's the
// hem's middle; for a hem arching upward it's midway between the two low corners.
function bottomCenterX(segs, bottomY, tol) {
    var min = null, max = null;
    for (var i = 0; i < segs.length; i++) {
        var p = segs[i][0];
        if (p[1] <= bottomY + tol) {
            if (min === null || p[0] < min) min = p[0];
            if (max === null || p[0] > max) max = p[0];
        }
    }
    return (min === null) ? null : (min + max) / 2;
}

// Black or white in the document's color space.
function blackOrWhite(doc, white) {
    if (doc.documentColorSpace === DocumentColorSpace.RGB) {
        var c = new RGBColor(); c.red = c.green = c.blue = white ? 255 : 0; return c;
    }
    var k = new CMYKColor(); k.cyan = 0; k.magenta = 0; k.yellow = 0; k.black = white ? 0 : 100; return k;
}

// Scale a SIZE label so its visible glyphs are exactly SIZE_GLYPH_HEIGHT tall.
function scaleSizeLabel(label) {
    var gb     = glyphBounds(label);
    var glyphH = gb[1] - gb[3];
    if (glyphH > 0) {
        var s = (SIZE_GLYPH_HEIGHT / glyphH) * 100;
        label.resize(s, s, true, true, true, true, true, Transformation.CENTER);
    }
}

// Move a label so its visible glyphs' left edge lands at glyphLeftX and their bottom at
// glyphBottomY. Computed from glyphBounds (true ink), not the text frame's box.
function placeLabelGlyphs(label, glyphLeftX, glyphBottomY) {
    var gx   = glyphBounds(label);
    var newX = label.position[0] + (glyphLeftX   - gx[0]);
    var newY = label.position[1] + (glyphBottomY - gx[3]);
    label.position = [newX, newY];
}

// Visible glyph width of a label.
function glyphWidth(label) {
    var gx = glyphBounds(label);
    return gx[2] - gx[0];
}

function placeSizeLabel(sizeName, maskShape, designCopy, doc, parkLayer) {
    var label = makeSizeLabel(sizeName, parkLayer);
    scaleSizeLabel(label);

    var gap        = SIZE_BOTTOM_GAP;
    var labelW     = glyphWidth(label);
    var maskBottom = maskShape.position[1] - maskShape.height;
    var maskMidY   = maskShape.position[1] - maskShape.height / 2;

    // The bottom of a piece isn't always its bounding box: a sleeve narrows, and a hem
    // can curve upward so its middle sits well above the box bottom. Start at the box
    // bottom and step up until the label (plus `gap` on every side) fits inside the
    // actual shape, centered on the shape's span at that height.
    var segs = [], paths = collectPaths(maskShape);
    for (var i = 0; i < paths.length; i++) flattenSegments(paths[i], 24, segs);
    var refX = bottomCenterX(segs, maskBottom, 1 * PT_PER_MM);
    if (refX === null) refX = maskShape.position[0] + maskShape.width / 2;

    var glyphBottomY = maskBottom + gap, centerX = refX;
    for (var y = maskBottom + gap; y <= maskMidY; y += 0.5 * PT_PER_MM) {
        var room = roomAround(segs, refX, y - gap, y + SIZE_GLYPH_HEIGHT + gap, 8);
        if (room && room.right - room.left >= labelW + 2 * gap) {
            glyphBottomY = y;
            centerX      = (room.left + room.right) / 2;
            break;
        }
    }

    placeLabelGlyphs(label, centerX - labelW / 2, glyphBottomY);

    var ca = label.textRange.characterAttributes;
    ca.fillColor     = blackOrWhite(doc, true);
    ca.strokeWeight = SIZE_STROKE_WEIGHT;

    label.move(designCopy, ElementPlacement.PLACEBEFORE);
}

// -------------------------------------------------------
// Main
// -------------------------------------------------------
function main() {
    // Validate the design file before anything else — fail fast, before the user
    // spends time in the options dialog. (selectOptions opens/closes the selected
    // outline file, so capture the active design document first.)
    var mainDoc = app.activeDocument;
    validateDocument(mainDoc);

    var options   = selectOptions();
    var sourceDoc = app.open(options.file);

    // Output goes to a brand-new document, not a layer in the design file.
    // The artboard is made large (and we anchor to its top) so the vertical stack
    // stays above Illustrator's pasteboard coordinate limit for all sizes.
    var OUT_W = 575 * 10 * PT_PER_MM; // 575 cm — near Illustrator's max artboard size
    var OUT_H = 575 * 10 * PT_PER_MM; // 575 cm — near Illustrator's max artboard size
    var outDoc = app.documents.add(mainDoc.documentColorSpace, OUT_W, OUT_H);
    outDoc.artboards[0].artboardRect = [0, OUT_H, OUT_W, 0];

    var outputLayer = outDoc.layers[0];
    outputLayer.name = 'SIZED_OUTPUT';

    // Produce shirts only if the design has the shirt groups, pants only if it has the
    // pant groups — so a shirt-only or pant-only design file just works.
    // A shirt is defined by its body (front + back). Sleeves are optional: some shirts
    // — e.g. basketball jerseys — have none, so detect them separately.
    var hasShirt   = hasItem(mainDoc.pageItems, THAN_TRUOC) && hasItem(mainDoc.pageItems, THAN_SAU);
    var hasSleeves = hasShirt && hasItem(mainDoc.pageItems, TAY_TRAI) && hasItem(mainDoc.pageItems, TAY_PHAI);
    // Pants come in two flavours: the original 2-shape (one group per leg) or the
    // 4-shape split (two pieces per leg). Detect per design; 4-shape wins if both sets
    // of groups happen to be present.
    var has4Pant = hasItem(mainDoc.pageItems, QUAN_TRAI1) && hasItem(mainDoc.pageItems, QUAN_TRAI2)
                && hasItem(mainDoc.pageItems, QUAN_PHAI1) && hasItem(mainDoc.pageItems, QUAN_PHAI2);
    var has2Pant = !has4Pant && hasItem(mainDoc.pageItems, QUAN_TRAI) && hasItem(mainDoc.pageItems, QUAN_PHAI);
    var hasPant  = has4Pant || has2Pant;
    if (!hasShirt && !hasPant) {
        throw new Error('File thiết kế không có nhóm thân áo (THAN_TRUOC + THAN_SAU) lẫn nhóm quần (QUAN_TRAI + QUAN_PHAI hoặc QUAN_TRAI1 + QUAN_TRAI2 + QUAN_PHAI1 + QUAN_PHAI2).');
    }

    var backShapes = {}, frontShapes = {}, sleeveShapes = {};
    var pantShapes = {}, pantShapes1 = {}, pantShapes2 = {};
    for (var s = 0; s < options.sizes.length; s++) {
        var sz = options.sizes[s];
        function shapeName(sz, type, variant) {
            return variant ? sz + '_' + type + '_' + variant : sz + '_' + type;
        }
        if (hasShirt) {
            backShapes[sz]        = copyItemToDoc(shapeName(sz, BACK,   options.variants[BACK]),   sourceDoc, outDoc);
            backShapes[sz].name   = sz + '_BACK_SHAPE';
            frontShapes[sz]       = copyItemToDoc(shapeName(sz, FRONT,  options.variants[FRONT]),  sourceDoc, outDoc);
            frontShapes[sz].name  = sz + '_FRONT_SHAPE';
            if (hasSleeves) {
                sleeveShapes[sz]      = copyItemToDoc(shapeName(sz, SLEEVE, options.variants[SLEEVE]), sourceDoc, outDoc);
                sleeveShapes[sz].name = sz + '_SLEEVE_SHAPE';
            }
        }
        if (has2Pant) {
            pantShapes[sz]        = copyItemToDoc(shapeName(sz, PANT,   options.variants[PANT]),   sourceDoc, outDoc);
            pantShapes[sz].name   = sz + '_PANT_SHAPE';
        } else if (has4Pant) {
            pantShapes1[sz]       = copyItemToDoc(shapeName(sz, PANT1,  options.variants[PANT1]),  sourceDoc, outDoc);
            pantShapes1[sz].name  = sz + '_PANT1_SHAPE';
            pantShapes2[sz]       = copyItemToDoc(shapeName(sz, PANT2,  options.variants[PANT2]),  sourceDoc, outDoc);
            pantShapes2[sz].name  = sz + '_PANT2_SHAPE';
        }
    }

    sourceDoc.close(SaveOptions.DONOTSAVECHANGES);

    var frontDesign, backDesign, leftSleeve, rightSleeve;
    var leftPant, rightPant, leftPant1, leftPant2, rightPant1, rightPant2;
    if (hasShirt) {
        frontDesign = requireItem(mainDoc.pageItems, THAN_TRUOC, mainDoc.name);
        backDesign  = requireItem(mainDoc.pageItems, THAN_SAU,   mainDoc.name);
        if (hasSleeves) {
            leftSleeve  = requireItem(mainDoc.pageItems, TAY_TRAI,   mainDoc.name);
            rightSleeve = requireItem(mainDoc.pageItems, TAY_PHAI,   mainDoc.name);
        }
    }
    if (has2Pant) {
        leftPant    = requireItem(mainDoc.pageItems, QUAN_TRAI,  mainDoc.name);
        rightPant   = requireItem(mainDoc.pageItems, QUAN_PHAI,  mainDoc.name);
    } else if (has4Pant) {
        leftPant1   = requireItem(mainDoc.pageItems, QUAN_TRAI1, mainDoc.name);
        leftPant2   = requireItem(mainDoc.pageItems, QUAN_TRAI2, mainDoc.name);
        rightPant1  = requireItem(mainDoc.pageItems, QUAN_PHAI1, mainDoc.name);
        rightPant2  = requireItem(mainDoc.pageItems, QUAN_PHAI2, mainDoc.name);
    }

    function resizeAndMask(design, maskShape, instanceName, sizeName) {
        var designCopy = design.duplicate(outputLayer, ElementPlacement.PLACEATEND);
        designCopy.name = instanceName + '_DESIGN';

        // Convention: the last element of every design group is its bounding path
        // (a normal path or a clip path) defining the intended fit extent. Measure that,
        // not the whole group — so artwork that overflows the bounds (side bleed, stray
        // elements) doesn't distort the scale.
        var boundingPath = (designCopy.typename === 'GroupItem' && designCopy.pageItems.length > 0)
            ? designCopy.pageItems[designCopy.pageItems.length - 1]
            : designCopy;

        var preBounds = boundingPath.geometricBounds;
        var visibleW  = preBounds[2] - preBounds[0];
        var visibleH  = preBounds[1] - preBounds[3];

        // Scale width and height independently so the design's bounding path fills the
        // shape exactly (the shape is then used as a clip mask).
        var scaleX = (maskShape.width  / visibleW) * 100;
        var scaleY = (maskShape.height / visibleH) * 100;

        // A zero/degenerate dimension on either the design's bounding path or the outline
        // mask shape makes scaleX/scaleY (and the LOGO correction derived from them) 0,
        // Infinity or NaN, which later makes resize() throw the opaque "Illegal argument
        // ... numeric value expected". The design bounding path is checked up front by
        // validateDocument, but the mask shapes come from the outline (rập) file, which
        // isn't validated — and a stray empty/0x0 object there is easy to miss. Catch it
        // here and report which part, size and shape so the rập file can be fixed.
        if (!isFinite(scaleX) || !isFinite(scaleY) || scaleX <= 0 || scaleY <= 0) {
            var shapeName = maskShape.note ? maskShape.note : maskShape.name;
            throw new Error('Không thể nhảy size cho ' + design.name + ', size ' + sizeName + ' — hình khuôn trong file rập bị lỗi.\n'
                + 'Hình khuôn "' + shapeName + '": rộng=' + maskShape.width + ', cao=' + maskShape.height + '\n'
                + 'Khung thiết kế: rộng=' + visibleW + ', cao=' + visibleH + '\n'
                + 'Kiểm tra file rập: hình khuôn phải là hình khép kín có chiều rộng và chiều cao khác 0 '
                + '(thường do còn sót một đối tượng rỗng trùng tên).');
        }

        // Transform.resize, not the DOM's resize(): the DOM skips art it can't see, so a
        // design's opacity mask (the FADED fade) would stay at its old size. Stroke widths
        // are left untouched, as before — scaling them collapses the strokes of point text
        // to ~1/100 of their weight, wiping the visible border on labels like SO.
        // The old reference is dead after the call: keep the returned one, and look the
        // bounding path up again. Where the design ends up doesn't matter — it's
        // re-centred on the mask shape just below.
        designCopy   = Transform.resize(outDoc, designCopy, scaleX, scaleY);
        boundingPath = (designCopy.typename === 'GroupItem' && designCopy.pageItems.length > 0)
            ? designCopy.pageItems[designCopy.pageItems.length - 1]
            : designCopy;

        // The independent scale distorts every LOGO inside the design. Restore each
        // logo's aspect ratio: it was just scaled by scaleX horizontally and scaleY
        // vertically, so correcting its height by scaleX/scaleY makes its net scale
        // uniform at scaleX. Resize about each logo's own center so it stays put.
        var logoHeightCorrection = (scaleX / scaleY) * 100;
        var logos = findAllItemsByName(designCopy, LOGO);
        for (var li = 0; li < logos.length; li++) {
            logos[li].resize(100, logoHeightCorrection,
                true, true, true, true, true, Transformation.CENTER);
        }

        var postBounds  = boundingPath.geometricBounds;
        var visCenterX  = (postBounds[0] + postBounds[2]) / 2;
        var visCenterY  = (postBounds[1] + postBounds[3]) / 2;
        var maskCenterX = maskShape.position[0] + maskShape.width  / 2;
        var maskCenterY = maskShape.position[1] - maskShape.height / 2;
        // Transform.move, not `.position =`: a DOM move leaves the opacity mask behind
        // just like a DOM resize does. Keep the returned (live) reference.
        designCopy = Transform.move(outDoc, designCopy, maskCenterX - visCenterX, maskCenterY - visCenterY);

        var clipPath  = maskShape.duplicate(outputLayer, ElementPlacement.PLACEATEND);
        var clipGroup = outputLayer.groupItems.add();
        clipGroup.name = instanceName + '_FINAL';

        designCopy.move(clipGroup, ElementPlacement.PLACEATEND);
        clipPath.move(clipGroup, ElementPlacement.PLACEATBEGINNING);
        clipGroup.clipped = true;

        // Create the SIZE label (white glyphs, black outline) — the size and the order
        // code — and place it relative to the masked design.
        placeSizeLabel(sizeLabelText(sizeName, options.orderCode), maskShape, designCopy, outDoc, outputLayer);

        var outlineShape = maskShape.duplicate(outputLayer, ElementPlacement.PLACEATEND);
        outlineShape.name = instanceName + '_OUTLINE';

        // Keep each part-instance's _OUTLINE and _FINAL together as a single group in
        // the SIZED_OUTPUT layer, so they read as one unit and can be selected/moved
        // together. Outline stays on top (PLACEATBEGINNING), final below.
        var instanceGroup = outputLayer.groupItems.add();
        instanceGroup.name = instanceName;
        outlineShape.move(instanceGroup, ElementPlacement.PLACEATBEGINNING);
        clipGroup.move(instanceGroup, ElementPlacement.PLACEATEND);

        return clipGroup;
    }

    // The true outer extent of a part is its cut OUTLINE, not the design: the outline
    // is a stroked path whose stroke reaches a few mm beyond the clip/design edge.
    // Measure the outline's visibleBounds (stroke included) so layout gaps sit between
    // the actual cut lines. (A clipped group's own bounds can't be used — they include
    // the artwork hidden by the mask. The outline coincides with the clip path.)
    function visBounds(group) {
        var outline = outDoc.pageItems.getByName(group.name.replace('_FINAL', '_OUTLINE'));
        var b = outline.visibleBounds; // [left, top, right, bottom], includes stroke
        return { left: b[0], top: b[1], width: b[2] - b[0], height: b[1] - b[3] };
    }

    // Move a part so its OUTLINE's visible top-left lands at (newX, newY); the clipped
    // _FINAL design is shifted by the same delta so the two stay aligned. The design
    // moves with Transform.move so its opacity mask comes along; the outline is a plain
    // path, so the DOM is fine for it. Returns the live _FINAL group.
    function moveWithOutline(group, newX, newY) {
        var vb = visBounds(group);
        var deltaX = newX - vb.left;
        var deltaY = newY - vb.top;
        var outline = outDoc.pageItems.getByName(group.name.replace('_FINAL', '_OUTLINE'));
        group = Transform.move(outDoc, group, deltaX, deltaY);
        outline.position = [outline.position[0] + deltaX, outline.position[1] + deltaY];
        return group;
    }

    var bgWidth    = 1.6 * 1000 * PT_PER_MM;
    var spacing    = 3 * PT_PER_MM;       // 3mm gap between adjacent designs
    var padding    = spacing / 2;         // row margin: gap between rows/sizes = 2*padding = 3mm
    // Rows stack down from the artboard's top edge, in columns bgWidth wide: a row that
    // would pass the artboard's bottom starts a new column to the right. Nothing may go
    // past the artboard — beyond Illustrator's canvas edge (just outside it) an item's
    // visibleBounds/geometricBounds get pinned to the edge, and the layout engines,
    // which measure parts by those bounds, then pile them on top of each other.
    //
    // EDGE_MARGIN keeps every row that far inside the artboard edges. Parts are laid out
    // by their OUTLINE, but each design overflows its clip shape with artwork the clip
    // hides (98pt above the sleeve outline in S2883). The canvas reaches only ~42pt past
    // this 575cm artboard, and Illustrator's own Move (Transform.move) refuses to put any
    // object completely off the canvas — so without the margin, a part at the edge stops
    // the run. If a design ever overflows by more, Transform.move says so before moving.
    var EDGE_MARGIN = 10 * 10 * PT_PER_MM; // 10cm (~283pt)
    var outRect    = outDoc.artboards[0].artboardRect;
    var columnGap  = 10 * 10 * PT_PER_MM; // 10cm between columns
    var bgLeft     = outRect[0] + EDGE_MARGIN;
    var bgTop      = outRect[1] - EDGE_MARGIN;
    var currentTop = bgTop;

    // Make room for a row rowHeight tall: wrap to the next column when it would pass
    // the bottom margin.
    function fitRow(rowHeight) {
        if (currentTop - rowHeight >= outRect[3] + EDGE_MARGIN || currentTop === bgTop) return;
        bgLeft += bgWidth + columnGap;
        currentTop = bgTop;
        if (bgLeft + bgWidth > outRect[2] - EDGE_MARGIN) {
            throw new Error('Quá nhiều size cho một file (vượt quá khổ 575cm × 575cm của Illustrator). '
                + 'Hãy chọn ít size hơn.');
        }
    }

    for (var s = 0; s < options.sizes.length; s++) {
        var sz = options.sizes[s];

        if (hasShirt) {
            var backGrp     = resizeAndMask(backDesign,  backShapes[sz],   sz + '_BACK',         sz);
            var frontGrp    = resizeAndMask(frontDesign, frontShapes[sz],  sz + '_FRONT',        sz);

            var frontVB = visBounds(frontGrp), backVB = visBounds(backGrp);

            if (hasSleeves) {
                // The outline file holds only the LEFT sleeve shape — mirror it (negative X
                // scale) for the right sleeve.
                var sleeveShapeR = sleeveShapes[sz].duplicate(outputLayer, ElementPlacement.PLACEATEND);
                sleeveShapeR.resize(-100, 100, true, true, true, true, true, Transformation.CENTER);
                var leftSlvGrp  = resizeAndMask(leftSleeve,  sleeveShapes[sz], sz + '_LEFT_SLEEVE',  sz);
                var rightSlvGrp = resizeAndMask(rightSleeve, sleeveShapeR,     sz + '_RIGHT_SLEEVE', sz);

                var lSlvVB  = visBounds(leftSlvGrp), rSlvVB = visBounds(rightSlvGrp);

                // Row 1: front, back, and the sleeve column (left sleeve stacked over right).
                var sleeveColHeight = lSlvVB.height + spacing + rSlvVB.height;
                var sleeveColWidth  = Math.max(lSlvVB.width, rSlvVB.width);
                var row1Height      = Math.max(frontVB.height, backVB.height, sleeveColHeight) + padding * 2;
                var row1Width       = frontVB.width + spacing + backVB.width + spacing + sleeveColWidth;
                fitRow(row1Height);
                var row1StartX      = bgLeft + (bgWidth - row1Width) / 2;
                var sleeveColX      = row1StartX + frontVB.width + spacing + backVB.width + spacing;
                var sleeveColTop    = currentTop - (row1Height - sleeveColHeight) / 2;

                moveWithOutline(frontGrp,    row1StartX,                                       currentTop - (row1Height - frontVB.height) / 2);
                moveWithOutline(backGrp,     row1StartX + frontVB.width + spacing,             currentTop - (row1Height - backVB.height)  / 2);
                moveWithOutline(leftSlvGrp,  sleeveColX + (sleeveColWidth - lSlvVB.width) / 2, sleeveColTop);
                moveWithOutline(rightSlvGrp, sleeveColX + (sleeveColWidth - rSlvVB.width) / 2, sleeveColTop - lSlvVB.height - spacing);

                currentTop -= row1Height;

                sleeveShapes[sz].remove();
                sleeveShapeR.remove();
            } else {
                // Sleeveless (e.g. basketball jersey): row 1 is just front and back side by side.
                var row1Height = Math.max(frontVB.height, backVB.height) + padding * 2;
                var row1Width  = frontVB.width + spacing + backVB.width;
                fitRow(row1Height);
                var row1StartX = bgLeft + (bgWidth - row1Width) / 2;

                moveWithOutline(frontGrp, row1StartX,                           currentTop - (row1Height - frontVB.height) / 2);
                moveWithOutline(backGrp,  row1StartX + frontVB.width + spacing, currentTop - (row1Height - backVB.height)  / 2);

                currentTop -= row1Height;
            }

            backShapes[sz].remove();
            frontShapes[sz].remove();
        }

        if (hasPant) {
            // The outline file holds only the LEFT pant shape(s) — mirror each
            // (negative X scale) for the right leg. Build the list of masked pant pieces
            // for whichever flavour this design uses, then lay them out the same way.
            var pantGrps = [], pantTemps = [];
            if (has2Pant) {
                var pantShapeR = pantShapes[sz].duplicate(outputLayer, ElementPlacement.PLACEATEND);
                pantShapeR.resize(-100, 100, true, true, true, true, true, Transformation.CENTER);
                pantGrps.push(resizeAndMask(leftPant,  pantShapes[sz], sz + '_LEFT_PANT',  sz));
                pantGrps.push(resizeAndMask(rightPant, pantShapeR,     sz + '_RIGHT_PANT', sz));
                pantTemps.push(pantShapes[sz], pantShapeR);
            } else { // has4Pant
                var s1R = pantShapes1[sz].duplicate(outputLayer, ElementPlacement.PLACEATEND);
                s1R.resize(-100, 100, true, true, true, true, true, Transformation.CENTER);
                var s2R = pantShapes2[sz].duplicate(outputLayer, ElementPlacement.PLACEATEND);
                s2R.resize(-100, 100, true, true, true, true, true, Transformation.CENTER);
                // Left leg: piece i's design (QUAN_TRAIi) clips shape QUANi. On the
                // right leg the pieces cross over — the flipped QUAN1 shape takes the
                // QUAN_PHAI2 design and the flipped QUAN2 shape takes QUAN_PHAI1.
                pantGrps.push(resizeAndMask(leftPant1,  pantShapes1[sz], sz + '_LEFT_PANT_1',  sz));
                pantGrps.push(resizeAndMask(leftPant2,  pantShapes2[sz], sz + '_LEFT_PANT_2',  sz));
                pantGrps.push(resizeAndMask(rightPant1, s2R,             sz + '_RIGHT_PANT_1', sz));
                pantGrps.push(resizeAndMask(rightPant2, s1R,             sz + '_RIGHT_PANT_2', sz));
                pantTemps.push(pantShapes1[sz], pantShapes2[sz], s1R, s2R);
            }

            // Pant row: every piece side by side (L1 L2 R1 R2 for the 4-shape pant,
            // left | right for the 2-shape pant), centered within the layout width.
            var vbs = [], maxH = 0, rowW = 0;
            for (var pi = 0; pi < pantGrps.length; pi++) {
                vbs[pi] = visBounds(pantGrps[pi]);
                if (vbs[pi].height > maxH) maxH = vbs[pi].height;
                rowW += vbs[pi].width + (pi > 0 ? spacing : 0);
            }
            var rowH = maxH + padding * 2;
            fitRow(rowH);
            var rowStartX = bgLeft + (bgWidth - rowW) / 2, px = rowStartX;
            // Align the pieces on their bottom edge (padding above the row bottom),
            // rather than centering them vertically.
            for (var pj = 0; pj < pantGrps.length; pj++) {
                moveWithOutline(pantGrps[pj], px, currentTop - padding - (maxH - vbs[pj].height));
                px += vbs[pj].width + spacing;
            }

            currentTop -= rowH;

            for (var pk = 0; pk < pantTemps.length; pk++) pantTemps[pk].remove();
        }
    }

    // Carry the design's vector digit sets (SO_AO for the shirt, SO_QUAN for the pant —
    // whichever it has) into the Step-1 document so the print step can build each SO from
    // them. Each gets its own row below the last one, inside the artboard like everything
    // else (off-canvas items report clamped bounds).
    for (var sv = 0; sv < SO_VECTOR_NAMES.length; sv++) {
        if (!hasItem(mainDoc.pageItems, SO_VECTOR_NAMES[sv])) continue;
        var soVector = mainDoc.pageItems.getByName(SO_VECTOR_NAMES[sv]).duplicate(outputLayer, ElementPlacement.PLACEATEND);
        var svb      = soVector.visibleBounds;
        var soRowH   = (svb[1] - svb[3]) + padding * 2;
        fitRow(soRowH);
        soVector.position = [bgLeft + padding, currentTop - padding];
        currentTop -= soRowH;
    }

    app.activeDocument = outDoc;
    alert('Hoàn thành nhảy size. Bạn có thể chỉnh sửa thiết kế, sau đó chạy bước tiếp theo: nhap_ten_so.jsx');
}

function run() {
    try {
        main();
    } catch (e) {
        if (e instanceof CancelledError) return; // user cancelled — end silently
        alert('Error: ' + e.message + '\nLine: ' + e.line);
    } finally {
        Transform.cleanup();   // unload the action set, on success and on error alike
    }
}

run();
