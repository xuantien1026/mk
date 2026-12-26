// Illustrator's Warp: Arc (horizontal, no distortion), as a point map over the box of
// the art it bends. Measured against Illustrator's own output (S2883.ai, bend 34%:
// 135 outline points within 0.013 pt):
//   - the box's bottom edge becomes an arc of bend × 180° through its two bottom
//     corners, the top edge the concentric arc one box-height further out; each edge
//     is drawn as a single cubic Bézier (the usual circle approximation);
//   - a point goes to its horizontal fraction u along both edges' curves (the curve's
//     parameter, not the angle) and its height fraction v between them.
'use strict';

const { bezierPoint } = require('./bezier');
const { width, height } = require('./bounds');

// The point at parameter t of the cubic approximating the arc of `radius` about
// `centre` from angle -theta/2 to +theta/2 (angles from straight up, clockwise).
function arcPoint(radius, theta, centre, t) {
    const at = a => [centre[0] + radius * Math.sin(a), centre[1] + radius * Math.cos(a)];
    const handle = 4 / 3 * Math.tan(theta / 4) * radius, a0 = -theta / 2, a1 = theta / 2;
    const p0 = at(a0), p3 = at(a1);
    const p1 = [p0[0] + handle * Math.cos(a0), p0[1] - handle * Math.sin(a0)];
    const p2 = [p3[0] - handle * Math.cos(a1), p3[1] + handle * Math.sin(a1)];
    return bezierPoint(p0, p1, p2, p3, t);
}

// The map of an Arc warp with `bend` in (0, 1] over the box `b` ({ left, bottom,
// right, top }, which must have an area).
function arcWarp(b, bend) {
    if (!(bend > 0 && bend <= 1)) throw new Error(`Warp Arc: độ cong ${bend} chưa được hỗ trợ (chỉ 0 < cong ≤ 100%).`);
    const w = width(b), h = height(b);
    if (!(w > 0 && h > 0)) throw new Error('Warp Arc: chữ không có kích thước.');
    const theta = bend * Math.PI, inner = w / 2 / Math.sin(theta / 2);
    const centre = [(b.left + b.right) / 2, b.bottom - inner * Math.cos(theta / 2)];
    return ([x, y]) => {
        const u = (x - b.left) / w, v = (y - b.bottom) / h;
        const low = arcPoint(inner, theta, centre, u), high = arcPoint(inner + h, theta, centre, u);
        return [low[0] + v * (high[0] - low[0]), low[1] + v * (high[1] - low[1])];
    };
}

module.exports = { arcPoint, arcWarp };
