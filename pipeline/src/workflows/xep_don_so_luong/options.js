// The command line of xep_don_so_luong: arguments -> options.
'use strict';

const { TIFF_FLAGS, TIFF_SWITCHES, TIFF_USAGE, checkTiff } = require('../../tiff/options');

const USAGE = 'Usage: xep_don_so_luong <nhay_size manifest .json> <lệnh in .csv> [--design D.ai] [--rap R.ai] '
    + `[--form NAM|NU] [--mau MAU] [--time 60] [--shirts-first] [--by-size] [--font F.otf] [--out out.pdf] ${TIFF_USAGE}`;

// Seconds: a whole number above 0.
function parseTime(text) {
    const n = Number(text);
    if (!(Number.isInteger(n) && n > 0)) throw new Error(`--time needs a whole number of seconds, not "${text}"`);
    return n;
}

const FLAGS = {
    '--design': (o, v) => ({ ...o, design: v }),
    '--rap': (o, v) => ({ ...o, rap: v }),
    '--form': (o, v) => ({ ...o, form: v }),
    '--mau': (o, v) => ({ ...o, variant: v }),
    '--time': (o, v) => ({ ...o, timeLimit: parseTime(v) }),
    '--font': (o, v) => ({ ...o, font: v }),
    '--out': (o, v) => ({ ...o, out: v }),
    ...TIFF_FLAGS
};
const SWITCHES = { '--shirts-first': 'shirtsFirst', '--by-size': 'bySize', ...TIFF_SWITCHES };

// args: what follows the script name. The manifest and the CSV are required, in
// that order, anywhere among the flags.
function parseArgs(args) {
    let o = { shirtsFirst: false, bySize: false, tiff: false };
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
    checkTiff(o, given);
    return { ...o, manifest: positional[0], orders: positional[1] };
}

module.exports = { USAGE, parseTime, parseArgs };
