// Gradients, copied into plain data as soon as they are read: one gradient can be shared
// by many items, and several can have the same name.
//
//   { signature, type, stops: [{ cmyk, color, exact, ramp, middle, opacity }] }
//
// cmyk is null for a stop that is not CMYK; exact: its unrounded values when it is a plain
// CMYK colour, else null, and then color is Illustrator's own.

// A property some gradients refuse to give.
function optionalValue(object, property, otherwise) {
    try { return object[property]; } catch (e) { return otherwise; }
}

function readStop(stop) {
    var color = stop.color, cmyk = toCmyk(color);
    return {
        cmyk: cmyk, color: color, exact: color.typename === 'CMYKColor' ? cmyk : null, ramp: stop.rampPoint,
        middle: optionalValue(stop, 'midPoint', 50), opacity: optionalValue(stop, 'opacity', 100)
    };
}

function stopSignature(stop) {
    var place = [Math.round(stop.ramp), Math.round(stop.middle), Math.round(stop.opacity)];
    return (stop.cmyk ? colorKey(stop.cmyk) : 'x') + '@' + place.join('/');
}

function readGradient(gradient) {
    var stops = [], signature = ['g' + gradient.name, String(gradient.type)];
    for (var i = 0; i < gradient.gradientStops.length; i++) {
        stops.push(readStop(gradient.gradientStops[i]));
        signature.push(stopSignature(stops[i]));
    }
    return { signature: signature.join('|'), type: gradient.type, stops: stops };
}

// How a gradient lies on an item: angle, length and position.
var GEOMETRY = ['angle', 'hiliteAngle', 'hiliteLength', 'length', 'origin', 'matrix'];

function gradientGeometry(color) {
    var geometry = {};
    for (var i = 0; i < GEOMETRY.length; i++) geometry[GEOMETRY[i]] = optionalValue(color, GEOMETRY[i]);
    return geometry;
}
