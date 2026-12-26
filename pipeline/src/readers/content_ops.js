// Content-stream tokens as operations: [{ op, args }]. Arrays become JS arrays,
// dictionaries plain objects keyed by name ('/Name'), strings { string } so they are
// told apart from names.
'use strict';

const { tokenize } = require('./content_lexer');

// One operand from tokens[i]: [value, next index].
function readOperand(tokens, i) {
    const t = tokens[i];
    if (t.type === '[') {
        const items = [];
        let j = i + 1;
        while (j < tokens.length && tokens[j].type !== ']') { const [v, k] = readOperand(tokens, j); items.push(v); j = k; }
        return [items, j + 1];
    }
    if (t.type === '<<') {
        const dict = {};
        let j = i + 1;
        while (j < tokens.length && tokens[j].type !== '>>') {
            const key = tokens[j].value;
            const [v, k] = readOperand(tokens, j + 1);
            dict[key] = v;
            j = k;
        }
        return [dict, j + 1];
    }
    if (t.type === 'string') return [{ string: t.value }, i + 1];
    return [t.value, i + 1];   // number, name, or a stray operator/bracket inside a collection
}

function parseOps(text) {
    const tokens = tokenize(text), ops = [];
    let args = [];
    for (let i = 0; i < tokens.length;) {
        if (tokens[i].type === 'op') { ops.push({ op: tokens[i].value, args }); args = []; i++; continue; }
        const [v, j] = readOperand(tokens, i);
        args.push(v);
        i = j;
    }
    return ops;
}

module.exports = { readOperand, parseOps };
