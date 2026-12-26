// The command line of nhap_ten_so: arguments -> options.
'use strict';

const { parseTime } = require('../xep_don_so_luong/options');
const { LAYOUT, DEFAULT_LAYOUT } = require('./layouts');
const { TIFF_FLAGS, TIFF_SWITCHES, TIFF_USAGE, checkTiff } = require('../../tiff/options');

const USAGE = 'Usage: nhap_ten_so <nhay_size manifest .json> <lệnh in .csv> [--design D.ai] [--rap R.ai] '
    + '[--form NAM|NU] [--mau MAU] [--layout toi-uu|nhanh|thu-tu] [--time 60] [--shirts-first] [--by-size] '
    + `[--allow-missing-so] [--fonts DIR] [--font F.otf] [--out out.pdf] ${TIFF_USAGE}`;

function parseLayout(text) {
    if (!Object.values(LAYOUT).includes(text)) throw new Error(`--layout là một trong ${Object.values(LAYOUT).join(', ')}, không phải "${text}"`);
    return text;
}

const FLAGS = {
    '--design': (o, v) => ({ ...o, design: v }),
    '--rap': (o, v) => ({ ...o, rap: v }),
    '--form': (o, v) => ({ ...o, form: v }),
    '--mau': (o, v) => ({ ...o, variant: v }),
    '--layout': (o, v) => ({ ...o, layout: parseLayout(v) }),
    '--time': (o, v) => ({ ...o, timeLimit: parseTime(v) }),
    '--fonts': (o, v) => ({ ...o, fonts: v }),
    '--font': (o, v) => ({ ...o, font: v }),
    '--out': (o, v) => ({ ...o, out: v }),
    ...TIFF_FLAGS
};
const SWITCHES = { '--shirts-first': 'shirtsFirst', '--by-size': 'bySize', '--allow-missing-so': 'allowMissingSo', ...TIFF_SWITCHES };
// The nester's own options, which mean nothing to the other layouts.
const NEST_ONLY = ['--time', '--shirts-first', '--by-size'];

// A nester option given with another layout is an error rather than silently unused.
function checkNestOnly(o, given) {
    const stray = NEST_ONLY.filter(f => given.includes(f));
    if (o.layout !== LAYOUT.NESTED && stray.length) {
        throw new Error(`${stray.join(', ')} chỉ dùng với --layout ${LAYOUT.NESTED}`);
    }
}

// args: what follows the script name. The manifest and the CSV are required, in
// that order, anywhere among the flags.
function parseArgs(args) {
    let o = { layout: DEFAULT_LAYOUT, shirtsFirst: false, bySize: false, allowMissingSo: false, tiff: false };
    const positional = [], given = [];
    for (let i = 0; i < args.length; i++) {
        const a = args[i];
        if (Object.hasOwn(SWITCHES, a)) o = { ...o, [SWITCHES[a]]: true };
        else if (Object.hasOwn(FLAGS, a)) {
            if (args[i + 1] === undefined) throw new Error(`${a} needs a value\n${USAGE}`);
            o = FLAGS[a](o, args[++i]);
        } else if (a.startsWith('--')) throw new Error(`Unknown argument "${a}"\n${USAGE}`);
        else { positional.push(a); continue; }
        given.push(a);
    }
    if (positional.length !== 2) throw new Error(USAGE);
    checkNestOnly(o, given);
    checkTiff(o, given);
    return { ...o, manifest: positional[0], orders: positional[1] };
}

module.exports = { USAGE, parseLayout, NEST_ONLY, checkNestOnly, parseArgs };
