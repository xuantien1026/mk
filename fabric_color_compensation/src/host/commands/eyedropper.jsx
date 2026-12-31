// Picking a colour with Illustrator's own Eyedropper. Illustrator does not say when it is
// used, so the current fill is set to an unlikely colour and watched for a change.

var UNLIKELY = [1.3, 2.7, 4.1, 3.3];
var picking = null;   // { doc, held, filled, fill } while picking

function rememberFill(doc, state) {
    try {
        state.filled = doc.defaultFilled;
        state.fill = doc.defaultFillColor;
    } catch (e) {
        logStep('mau hien tai: ' + e.message);
    }
}

function watchFill(doc) {
    doc.defaultFilled = true;
    doc.defaultFillColor = makeCmykColor(UNLIKELY);
}

// Nothing stays selected, or the eyedropper would paint it.
function startPicking() {
    var doc = requireCmykDocument();
    stopPicking();
    picking = { doc: doc, held: selectedItems(doc), filled: true, fill: null };
    try {
        doc.selection = null;
        rememberFill(doc, picking);
        watchFill(doc);
        app.selectTool('Adobe Eyedropper Tool');
    } catch (e) {
        stopPicking();
        throw new Error('Không bật được bút hút màu: ' + e.message);
    }
}

function pickedState(doc) {
    if (!doc.defaultFilled) return { state: 'none', message: 'Chỗ đó không có màu tô, hãy bấm chỗ khác.' };
    var cmyk = toCmyk(doc.defaultFillColor);
    if (!cmyk) return { state: 'none', message: 'Chỗ đó là gradient, pattern hoặc màu không phải CMYK, hãy bấm chỗ khác.' };
    if (sameCmyk(cmyk, UNLIKELY)) return { state: 'waiting' };
    return { state: 'picked', cmyk: [Math.round(cmyk[0]), Math.round(cmyk[1]), Math.round(cmyk[2]), Math.round(cmyk[3])] };
}

// What was picked so far: { state: 'waiting' | 'picked' | 'none' | 'stopped', cmyk, message }.
function pollPicking() {
    if (!picking || !app.documents.length || app.activeDocument !== picking.doc) {
        return { state: 'stopped', message: 'Đã đổi sang file khác nên dừng hút màu.' };
    }
    return pickedState(picking.doc);
}

function restoreFill(doc, state) {
    try {
        doc.selection = null;
        if (state.fill && state.fill.typename !== 'NoColor') doc.defaultFillColor = state.fill;
        doc.defaultFilled = state.filled;
    } catch (e) {
        logStep('khong tra lai duoc mau: ' + e.message);
    }
}

function selectSelectionTool() {
    try { app.selectTool('Adobe Select Tool'); } catch (e) { logStep('cong cu: ' + e.message); }
}

// Puts the fill, the selection and the tool back.
function stopPicking() {
    var state = picking;
    picking = null;
    if (!state) return;
    restoreFill(state.doc, state);
    restoreSelection(state.doc, state.held);
    selectSelectionTool();
}
