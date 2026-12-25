// Path geometry. A path is { subpaths: [{ closed, cmds: [{op:'M'|'L', x, y} |
// {op:'C', x1, y1, x2, y2, x, y}] }] } in y-up coordinates.
// bezierPoint / intervalsAtY / roomAround / bottomCenterX are nhay_size.jsx's own
// functions, unchanged; flattenSegments is the same sampling over this path format.
'use strict';

function bezierPoint(p0, p1, p2, p3, t) {
    var mt = 1 - t, a = mt * mt * mt, b = 3 * mt * mt * t, c = 3 * mt * t * t, d = t * t * t;
    return [a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0],
            a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]];
}

// Every segment (straight ones too, as nhay_size.jsx does through pathPoints) is
// sampled in `steps` pieces, so bottomCenterX sees the same points.
function flattenSegments(path, steps, segs) {
    for (const sp of path.subpaths) {
        const cmds = sp.cmds;
        if (cmds.length < 2) continue;
        let cur = [cmds[0].x, cmds[0].y];
        const start = cur;
        const pieces = cmds.slice(1).map(c => c.op === 'C'
            ? [[c.x1, c.y1], [c.x2, c.y2], [c.x, c.y]]
            : [null, null, [c.x, c.y]]);
        if (sp.closed) pieces.push([null, null, start]);
        for (const [c1, c2, end] of pieces) {
            const p1 = c1 || cur, p2 = c2 || end;
            let prev = cur;
            for (let s = 1; s <= steps; s++) {
                const pt = bezierPoint(cur, p1, p2, end, s / steps);
                segs.push([prev, pt]);
                prev = pt;
            }
            cur = end;
        }
    }
    return segs;
}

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

// Bounds of the curve itself (not its control points), like geometricBounds.
// Returns { left, top, right, bottom } (y up: top > bottom).
function pathBounds(path) {
    let l = Infinity, t = -Infinity, r = -Infinity, b = Infinity;
    const add = (x, y) => { if (x < l) l = x; if (x > r) r = x; if (y > t) t = y; if (y < b) b = y; };
    for (const sp of path.subpaths) {
        let cur = null;
        for (const c of sp.cmds) {
            if (c.op === 'C' && cur) {
                for (let s = 1; s <= 64; s++) { const p = bezierPoint(cur, [c.x1, c.y1], [c.x2, c.y2], [c.x, c.y], s / 64); add(p[0], p[1]); }
            } else add(c.x, c.y);
            cur = [c.x, c.y];
        }
    }
    return { left: l, top: t, right: r, bottom: b };
}

function unionBounds(list) {
    return list.reduce((u, b) => ({
        left: Math.min(u.left, b.left), top: Math.max(u.top, b.top),
        right: Math.max(u.right, b.right), bottom: Math.min(u.bottom, b.bottom)
    }));
}

// Apply x' = a*x + e, y' = d*y + f to every point (scale/mirror + translate).
function mapPath(path, a, e, d, f) {
    return {
        subpaths: path.subpaths.map(sp => ({
            closed: sp.closed,
            cmds: sp.cmds.map(c => c.op === 'C'
                ? { op: 'C', x1: a * c.x1 + e, y1: d * c.y1 + f, x2: a * c.x2 + e, y2: d * c.y2 + f, x: a * c.x + e, y: d * c.y + f }
                : { op: c.op, x: a * c.x + e, y: d * c.y + f })
        }))
    };
}

module.exports = { bezierPoint, flattenSegments, intervalsAtY, roomAround, bottomCenterX, pathBounds, unionBounds, mapPath };
