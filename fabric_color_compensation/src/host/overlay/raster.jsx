// Pictures of artwork, for tracing its shape.

var LONGEST_SIDE = 3000;   // pixels
var LEAST_RESOLUTION = 72, MOST_RESOLUTION = 300;

function boxWidth(box) {
    return box[2] - box[0];
}

function boxHeight(box) {
    return box[1] - box[3];
}

// A box [left, top, right, bottom] grown on every side.
function growBox(box, margin) {
    return [box[0] - margin, box[1] + margin, box[2] + margin, box[3] - margin];
}

// Room around the artwork, so its edges are not at the edge of the picture.
function pictureMargin(box) {
    return Math.max(2, Math.max(boxWidth(box), boxHeight(box)) * 0.02);
}

// As sharp as is useful, without a huge picture.
function pictureResolution(box) {
    var fitting = Math.floor(LONGEST_SIDE * 72 / Math.max(boxWidth(box), boxHeight(box)));
    return Math.max(LEAST_RESOLUTION, Math.min(MOST_RESOLUTION, fitting));
}

function grayscaleOptions(resolution) {
    var options = new RasterizeOptions();
    options.colorModel = RasterizationColorModel.GRAYSCALE;
    options.transparency = false;
    options.backgroundBlack = false;
    options.clippingMask = false;
    options.padding = 0;
    options.antiAliasingMethod = AntiAliasingMethod.ARTOPTIMIZED;
    options.resolution = resolution;
    return options;
}

function addBackdrop(layer, box, cmyk) {
    var backdrop = layer.pathItems.rectangle(box[1], box[0], boxWidth(box), boxHeight(box));
    backdrop.stroked = false;
    backdrop.filled = true;
    backdrop.fillColor = makeCmykColor(cmyk);
    return backdrop;
}

// A full-strength copy of the item in `layer`.
function plainCopy(item, layer) {
    var copy = item.duplicate(layer, ElementPlacement.PLACEATBEGINNING);
    copy.opacity = 100;
    copy.blendingMode = BlendModes.NORMAL;
    return copy;
}

// A grey picture of the item on a plain background: { picture, box, margin }, where box is
// the item's own. The background is larger than the picture, or its edge would show.
function pictureOnBackdrop(doc, item, layer, backdropCmyk) {
    var copy = plainCopy(item, layer), box = copy.visibleBounds, margin = pictureMargin(box);
    var backdrop = addBackdrop(layer, growBox(box, 3 * margin), backdropCmyk), group = layer.groupItems.add();
    backdrop.move(group, ElementPlacement.PLACEATBEGINNING);
    copy.move(group, ElementPlacement.PLACEATBEGINNING);
    return { picture: doc.rasterize(group, growBox(box, margin), grayscaleOptions(pictureResolution(box))), box: box, margin: margin };
}
