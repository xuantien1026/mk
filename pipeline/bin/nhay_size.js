#!/usr/bin/env node
// node bin/nhay_size.js --design D.ai --rap R.ai --sizes S,M,L [--variant TRUOC=TIM] [--font F.otf] [--out out.pdf]
'use strict';
require('../src/workflows/nhay_size/cli').main(process.argv.slice(2)).then(code => { process.exitCode = code; });
