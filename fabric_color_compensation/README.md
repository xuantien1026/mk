# Fabric color compensation (Illustrator panel)

Replaces a design's CMYK colours with the ones that print right on fabric. Design and
decisions are in
[`../docs/fabric-color-compensation-plan.md`](../docs/fabric-color-compensation-plan.md).

Requires Node 26.15.1 or newer (see `.node-version`).

```
npm install
npm test         # fails below 100% line/branch/function coverage
npm run build    # writes the panel, its installer and the guide to dist/
npm run zip      # the same, and dist/Bu mau vai 4.0.zip for users (Windows)
```

To try the build, close Illustrator and run `dist/CAI DAT.bat`, then open
Window > Extensions > Bu mau vai 4.

- `src/panel/` is the panel, `src/host/` runs inside Illustrator (ExtendScript, 1999
  JavaScript). List new host files in `src/host/files.js`.
- `installer/` has the installer and the user's guide (`HUONG DAN.txt`).
- Version 3.5, which this replaces, is in git up to commit `980534c`, in `com.bumau.panel/`.
  `test/fixtures/v35.json` has its results, which the tests compare with.
