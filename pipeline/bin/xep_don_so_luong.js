#!/usr/bin/env node
// node bin/xep_don_so_luong.js <manifest.json> <lenh_in.csv> [--design D.ai] [--rap R.ai] [--form NAM|NU] [--mau MAU] [--time 60] [--shirts-first] [--by-size] [--font F.otf] [--out out.pdf]
'use strict';
require('../src/workflows/xep_don_so_luong/cli').main(process.argv.slice(2)).then(code => { process.exitCode = code; });
