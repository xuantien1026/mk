#!/usr/bin/env node
// node bin/nhap_ten_so.js <manifest.json> <lenh_in.csv> [--design D.ai] [--rap R.ai] [--form NAM|NU] [--mau MAU] [--layout toi-uu|nhanh|thu-tu] [--time 60] [--shirts-first] [--by-size] [--fonts DIR] [--font F.otf] [--out out.pdf]
'use strict';
require('../src/workflows/nhap_ten_so/cli').main(process.argv.slice(2)).then(code => { process.exitCode = code; });
