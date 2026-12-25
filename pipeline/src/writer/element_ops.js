// Element tree -> content-stream operator lines. Each element is wrapped in q ... Q
// with its matrix as "cm", so matrices nest exactly like the tree.
'use strict';

const { IDENTITY } = require('../geometry/matrix');
const { op } = require('./format');
const { pathOps } = require('./path_ops');
const { paintSetupOps, paintOperator } = require('./paint_ops');

function matrixOps(m) {
    return m.every((v, i) => v === IDENTITY[i]) ? [] : [op(m, 'cm')];
}

function shapeBody(el) {
    if (el.path.subpaths.length === 0) return [];
    return [...paintSetupOps(el.paint), ...pathOps(el.path), paintOperator(el.paint)];
}

function childrenOps(children, xobjectName) {
    return children.flatMap(c => elementOps(c, xobjectName));
}

const BODY = {
    shape: el => shapeBody(el),
    group: (el, xobjectName) => childrenOps(el.children, xobjectName),
    clip: (el, xobjectName) => [...pathOps(el.mask), 'W', 'n', ...childrenOps(el.children, xobjectName)],
    placed: (el, xobjectName) => [`/${xobjectName(el.source)} Do`]
};

// `xobjectName(source)` names the embedded drawing of a placed element's source.
function elementOps(el, xobjectName) {
    const body = BODY[el.kind];
    if (!body) throw new Error(`Unknown element kind "${el.kind}"`);
    return ['q', ...matrixOps(el.matrix), ...body(el, xobjectName), 'Q'];
}

module.exports = { matrixOps, shapeBody, elementOps };
