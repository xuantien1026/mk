#!/usr/bin/env node
// node bin/build.js: writes what users get to dist/: the panel, its installer and the guide
'use strict';
const path = require('node:path');
const { build, copyInstaller } = require('../src/build/build');

const ROOT = path.join(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
copyInstaller(ROOT, DIST);
console.log('Built ' + build(ROOT, path.join(DIST, 'com.bumau4.panel')));
