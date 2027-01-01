# Fabric color compensation (Illustrator panel)

Replaces a design's CMYK colours with the ones that print right on fabric. Design and
decisions are in
[`../docs/fabric-color-compensation-plan.md`](../docs/fabric-color-compensation-plan.md).

Requires Node 26.15.1 or newer (see `.node-version`).

```
npm install
npm test         # fails below 100% line/branch/function coverage
npm run build    # writes the panel, its installer and the guide to dist/
npm run zip      # the same, and dist/bu-mau-vai-v<version>.zip for users (Windows)
```

To try the build, close Illustrator and run `dist/CAI DAT.bat`, then open
Window > Extensions > Bu mau vai 4.

**Testing the shared colour profile (`sets/shared_sync.js`, `panel/net.js`) against
staging or a local printop:** `npm run build` bakes in printop's production URL unless
`API_BASE_URL` says otherwise — set it before building, e.g.:

```
API_BASE_URL=https://op-staging.xuongmaymk.vn/api npm run build    # staging
API_BASE_URL=http://localhost:3000/api npm run build                # local printop
```

It's baked in at build time, not read at run time — install the build, it talks to that
server until you build again (with or without the override) and reinstall.

**Beta versions:** add the label `beta` to a pull request. Each push to it then publishes a
pre-release (`4.0.0-beta.<PR>.<number>`), linked in a comment on the pull request, and
closing the pull request deletes them. See `.github/workflows/fabric-color-compensation-beta.yml`.
A beta installs over 4.x and keeps its colour sets.

**Releases:** change the version in `package.json` and `assets/manifest.xml` in a pull request.
Merging it publishes that version as `bu-mau-vai-v<version>` and updates the users' download
link (`bu-mau-vai-latest/bu-mau-vai.zip`). Merging without a new version publishes nothing.
`v...` tags are for `MK.zip`, a separate product.

- `src/panel/` is the panel, `src/host/` runs inside Illustrator (ExtendScript, 1999
  JavaScript). List new host files in `src/host/files.js`.
- `installer/` has the installer and the user's guide (`HUONG DAN.txt`).
- Version 3.5, which this replaces, is in the commits of pull request 14, not in `main`:
  `git fetch origin pull/14/head`, then `git show 980534c:fabric_color_compensation/com.bumau.panel/`.
  `test/fixtures/v35.json` has its results, which the tests compare with.
