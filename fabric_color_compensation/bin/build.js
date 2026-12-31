#!/usr/bin/env node
// node bin/build.js: writes the installable panel to dist/com.bumau4.panel
'use strict';
const path = require('node:path');
const { build } = require('../src/build/build');

const ROOT = path.join(__dirname, '..');
console.log('Built ' + build(ROOT, path.join(ROOT, 'dist', 'com.bumau4.panel')));
