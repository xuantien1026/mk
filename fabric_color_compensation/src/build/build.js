// Builds the installable panel folder from src/ and assets/, and what goes beside it.
// "{{version}}" in the texts users see becomes the version being built.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');
const { SHARED, HOST_FILES } = require('../host/files');
const { requireLegacySyntax } = require('./legacy_syntax');
const { requireOldBuiltIns } = require('./old_built_ins');

const ASSETS = Object.freeze({
    'manifest.xml': 'CSXS/manifest.xml',
    'index.html': 'index.html',
    'panel.css': 'panel.css',
    'charts/Mau chuan 48 mau.pdf': 'charts/Mau chuan 48 mau.pdf',
    'charts/PANTONE 14 TRANG.pdf': 'charts/PANTONE 14 TRANG.pdf'
});
const OLDEST_PANEL_BROWSER = 'chrome74';   // CEP 10, in Illustrator 2021
// What goes beside the panel for the user, who installs it by double-clicking.
const INSTALLER = Object.freeze(['CAI DAT.bat', 'GO CAI DAT.bat', 'HUONG DAN.txt']);
const BOM = '\uFEFF';

function writeFile(file, text) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
}

function hostSource(root, name) {
    return SHARED.includes(name) ? path.join(root, '..', 'lib', name) : path.join(root, 'src', 'host', name);
}

// ExtendScript reads a file as UTF-8 only when it starts with a byte order mark.
function hostCode(file) {
    const code = fs.readFileSync(file, 'utf8').replace(BOM, '');
    requireLegacySyntax(code, file);
    return BOM + code;
}

function copyHost(root, out) {
    for (const name of HOST_FILES) writeFile(path.join(out, 'host', name), hostCode(hostSource(root, name)));
}

function withVersion(text, version) {
    return text.replace(/\{\{version\}\}/g, version);
}

function readAsset(file, version) {
    return file.endsWith('.html') ? withVersion(fs.readFileSync(file, 'utf8'), version) : fs.readFileSync(file);
}

function copyAssets(root, out, version) {
    for (const [from, to] of Object.entries(ASSETS)) writeFile(path.join(out, to), readAsset(path.join(root, 'assets', from), version));
}

// One script that defines the global `Panel`, which index.html starts. `process.env...` is
// always substituted away, even when API_BASE_URL isn't set (an empty string, which
// net.js's own `||` then falls back from) — the built panel.js must never reference
// `process`, which does not exist inside Illustrator's CEP webview.
function bundlePanel(root, out) {
    esbuild.buildSync({
        entryPoints: [path.join(root, 'src', 'panel', 'main.js')],
        outfile: path.join(out, 'panel.js'),
        bundle: true, format: 'iife', globalName: 'Panel', charset: 'utf8',
        target: OLDEST_PANEL_BROWSER, logLevel: 'silent',
        define: { 'process.env.API_BASE_URL': JSON.stringify(process.env.API_BASE_URL || '') }
    });
    requireOldBuiltIns(fs.readFileSync(path.join(out, 'panel.js'), 'utf8'));
}

// Windows runs a .bat reliably only with its own line ends, whatever git checked out.
function withWindowsLines(text) {
    return text.replace(/\r?\n/g, '\r\n');
}

function copyInstaller(root, out, version) {
    for (const name of INSTALLER) {
        const text = fs.readFileSync(path.join(root, 'installer', name), 'utf8');
        writeFile(path.join(out, name), withWindowsLines(withVersion(text, version)));
    }
}

// Replaces the folder `out` with a fresh build and returns it.
function build(root, out, version) {
    fs.rmSync(out, { recursive: true, force: true });
    copyAssets(root, out, version);
    copyHost(root, out);
    bundlePanel(root, out);
    return out;
}

module.exports = { hostSource, hostCode, copyInstaller, build };
