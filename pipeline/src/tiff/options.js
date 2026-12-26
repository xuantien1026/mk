// The TIFF options shared by the Step 2 commands: --tiff (also write each sheet as a
// CMYK LZW TIFF) and --dpi (its resolution, 150 by default).
'use strict';

const DEFAULT_DPI = 150;
const MIN_DPI = 72, MAX_DPI = 1200;

// dpi: a whole number from MIN_DPI to MAX_DPI.
function parseDpi(text) {
    const n = Number(text);
    if (!(Number.isInteger(n) && n >= MIN_DPI && n <= MAX_DPI)) throw new Error(`--dpi là số nguyên từ ${MIN_DPI} đến ${MAX_DPI}, không phải "${text}"`);
    return n;
}

const TIFF_FLAGS = { '--dpi': (o, v) => ({ ...o, dpi: parseDpi(v) }) };
const TIFF_SWITCHES = { '--tiff': 'tiff' };
const TIFF_USAGE = '[--tiff] [--dpi 150]';

// --dpi without --tiff is an error rather than silently unused.
function checkTiff(o, given) {
    if (given.includes('--dpi') && !o.tiff) throw new Error('--dpi chỉ dùng cùng --tiff');
}

module.exports = { DEFAULT_DPI, MIN_DPI, MAX_DPI, parseDpi, TIFF_FLAGS, TIFF_SWITCHES, TIFF_USAGE, checkTiff };
