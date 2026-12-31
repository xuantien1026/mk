# Fabric color compensation (Illustrator panel)

Replaces a design's CMYK colours with the ones that print right on fabric. Being rewritten;
design and phases are in
[`../docs/fabric-color-compensation-plan.md`](../docs/fabric-color-compensation-plan.md).

- `com.bumau.panel/` is version 3.5, the one in use. It is not edited, and goes away in phase 7.
- `src/`, `assets/` and `test/` are version 4.

Requires Node 26.15.1 or newer (see `.node-version`).

```
npm install
npm test         # fails below 100% line/branch/function coverage
npm run build    # writes the panel to dist/com.bumau4.panel
```

To try the build, copy `dist/com.bumau4.panel` into `%APPDATA%\Adobe\CEP\extensions\` and
restart Illustrator: Window > Extensions > Bu mau vai 4 (thu nghiem).

Files in `src/host/` run inside Illustrator (ExtendScript, 1999 JavaScript). List new ones in
`src/host/files.js`.
