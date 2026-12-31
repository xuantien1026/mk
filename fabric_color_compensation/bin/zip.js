#!/usr/bin/env node
// node bin/zip.js: zips the build in dist/ to dist/bu-mau-vai-v<version>.zip (on Windows)
// No spaces in the name: GitHub replaces them in a release's files.
'use strict';
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const NAME = `bu-mau-vai-v${process.env.PANEL_VERSION || require('../package.json').version}.zip`;
const COMMAND = `Compress-Archive -Force -DestinationPath '${NAME}' -Path com.bumau4.panel, '*.bat', 'HUONG DAN.txt'`;
execFileSync('powershell', ['-NoProfile', '-Command', COMMAND], { cwd: path.join(__dirname, '..', 'dist'), stdio: 'inherit' });
console.log(`Zipped dist/${NAME}`);
