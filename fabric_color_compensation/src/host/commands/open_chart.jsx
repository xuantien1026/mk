// Opening the printable charts that come with the panel.

var PANTONE_CHART = 'PANTONE 14 TRANG.pdf';
var PANTONE_PAGES = ['01 DO', '02 DO DO', '03 HONG TUOI VA CAM', '04 HONG TRAM', '05 TIM', '06 XANH DUONG', '07 XANH DEN',
    '08 XANH YA NGOC', '09 XANH LA', '10 DA CHUOI VA REU', '11 VANG VA RAT NHAT', '12 NAU DONG TUOI', '13 NAU DONG TRAM', '14 XAM DEN'];
var PAGE_SIZE = 600 * 72 / 25.4, PAGE_STEP = 620 * 72 / 25.4;   // 60 cm pages, 2 cm apart
var PAGES_PER_ROW = 5;

// Page i's box on the chart whose top-left corner is at `origin`.
function pageBox(origin, i) {
    var left = origin[0] + (i % PAGES_PER_ROW) * PAGE_STEP, top = origin[1] - Math.floor(i / PAGES_PER_ROW) * PAGE_STEP;
    return [left, top, left + PAGE_SIZE, top - PAGE_SIZE];
}

// The chart is one large page; this gives each of its 14 its own artboard.
function splitPantonePages(doc) {
    var origin = doc.artboards[0].artboardRect;
    for (var i = 0; i < PANTONE_PAGES.length; i++) {
        if (i) doc.artboards.add(pageBox(origin, i)); else doc.artboards[0].artboardRect = pageBox(origin, i);
        doc.artboards[i].name = PANTONE_PAGES[i];
    }
    doc.artboards.setActiveArtboardIndex(0);
}

// The user's own copy on the Desktop, so the panel's stays as it is.
function chartOnDesktop(folder, name) {
    var copy = new File(Folder.desktop.absoluteURI + '/' + encodeURI(name));
    if (!copy.exists && !new File(folder + '/' + encodeURI(name)).copy(copy)) throw new Error('Không chép được bảng màu ra Desktop.');
    return copy;
}

// Opens a chart from the panel's `folder`: { pages }, how many artboards it has.
function openChart(folder, name) {
    var doc = app.open(chartOnDesktop(folder, name));
    if (name === PANTONE_CHART && doc.artboards.length === 1) splitPantonePages(doc);
    return { pages: doc.artboards.length };
}
