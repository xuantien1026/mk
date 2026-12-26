// The command line of nhay_size: flags -> options.
'use strict';

const { SIZES } = require('../../domain/names');

const USAGE = 'Usage: nhay_size --design D.ai --rap R.ai --sizes S,M,L '
    + '[--variant TRUOC=TIM ...] [--order-code MK2611-1] [--font F.otf] [--out out.pdf]';

// "S, M,L" -> ['S', 'M', 'L']; every size must be a known one.
function parseSizes(text) {
    const sizes = text.split(',').map(s => s.trim()).filter(Boolean);
    if (sizes.length === 0) throw new Error(`--sizes needs at least one size\n${USAGE}`);
    for (const s of sizes) {
        if (!SIZES.includes(s)) throw new Error(`Unknown size "${s}" (known: ${SIZES.join(', ')})`);
    }
    return sizes;
}

// "TRUOC=TIM" -> ['TRUOC', 'TIM'].
function parseVariant(text) {
    const i = text.indexOf('=');
    if (i <= 0 || i === text.length - 1) throw new Error(`--variant needs POSITION=STYLE, not "${text}"`);
    return [text.slice(0, i), text.slice(i + 1)];
}

const FLAGS = {
    '--design': (o, v) => ({ ...o, design: v }),
    '--rap': (o, v) => ({ ...o, rap: v }),
    '--sizes': (o, v) => ({ ...o, sizes: parseSizes(v) }),
    '--variant': (o, v) => {
        const [position, style] = parseVariant(v);
        return { ...o, variants: { ...o.variants, [position]: style } };
    },
    '--order-code': (o, v) => ({ ...o, orderCode: v.trim() }),
    '--font': (o, v) => ({ ...o, font: v }),
    '--out': (o, v) => ({ ...o, out: v })
};

// args: the flags after the script name. --design, --rap and --sizes are required.
function parseArgs(args) {
    let o = { variants: {} };
    for (let i = 0; i < args.length; i += 2) {
        const flag = args[i], value = args[i + 1];
        if (!Object.hasOwn(FLAGS, flag)) throw new Error(`Unknown argument "${flag}"\n${USAGE}`);
        if (value === undefined) throw new Error(`${flag} needs a value\n${USAGE}`);
        o = FLAGS[flag](o, value);
    }
    if (!o.design || !o.rap || !o.sizes) throw new Error(USAGE);
    return o;
}

module.exports = { USAGE, parseSizes, parseVariant, parseArgs };
