#!/usr/bin/env node
// node bin/build.js: writes what users get to dist/: the panel, its installer and the guide
// PANEL_VERSION is the version to build instead of package.json's (for a beta).
'use strict';
const path = require('node:path');
const { build, copyInstaller } = require('../src/build/build');

const ROOT = path.join(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const VERSION = process.env.PANEL_VERSION || require('../package.json').version;
copyInstaller(ROOT, DIST, VERSION);
console.log(`Built ${VERSION} in ${build(ROOT, path.join(DIST, 'com.bumau4.panel'), VERSION)}`);
