# Production pipeline (no Illustrator): phases

The POC (`poc/nhay_size/`) proved that `nhay_size.jsx` can run headless: it reads the
design's PDF part (one artboard per part, one top-level layer per part) and the rập
file's zstd native data, and writes the Step-1 layout as a PDF. The production code
lives in `pipeline/` and follows two rules:

- **Small primitives, composed.** Reading, moving, scaling, mirroring, clipping,
  measuring and writing are separate small functions on one immutable element tree.
  Workflows (nhay_size, and later xep_*, nhap_ten_so) only combine them.
- **100% tested.** `npm test` (in `pipeline/`) fails below 100% line, branch or
  function coverage. Every file under `src/` is loaded by the suite, so an untested
  module fails too.

Stack: Node 26 (latest LTS, pinned in `pipeline/.node-version`), CommonJS, `node:test` and Node's built-in coverage (no test
dependencies). Runtime dependencies are added only in the phase that needs them.

## Element model (Phase 1)

Every element is a plain object `{ kind, name, matrix, ... }`. `matrix` is a PDF-style
affine `[a b c d e f]` placing it in its parent; primitives stack a new matrix on top
and return a new element.

| kind     | fields               | is                                                  |
|----------|----------------------|-----------------------------------------------------|
| `shape`  | `path`, `paint`      | a vector path, CMYK fill/stroke, even-odd or not     |
| `group`  | `children`           | elements drawn bottom first                          |
| `clip`   | `mask`, `children`   | children clipped to a path (Illustrator clip group)  |
| `placed` | `source`, `width`, `height` | an external drawing, e.g. a design artboard page     |

## Phases

Each phase ends with green tests at 100% and stops for review.

1. **Foundation: geometry and element primitives.** *(done, under review)*
   - `geometry/`: matrix, bounds, Bézier (exact curve bounds), path (build,
     transform, bounds, flatten), and scanline (nhay_size's label room search,
     unchanged).
   - `elements/`: constructors, `elementBounds`, and `translate`, `scale`,
     `mirrorHorizontal`, `moveTo`, `fitTo`.
2. **Readers.** These turn files into elements; no drawing or layout.
   - The .ai private-data reader (zstd).
   - The rập parser: the real path plus its outline appearance, giving a `shape`
     plus outline `shape`s.
   - Rập name parsing (`{size}_{position}_{style}`) and variant discovery.
   - The design reader: one `placed` element per part artboard, with layer checks
     and clear Vietnamese error messages.
   - Fixtures: tiny synthetic PDFs and native-text snippets built in the tests, plus
     one small real file.
   - Adds `pdf-lib`.
3. **Writer.** Turns elements into PDF operators.
   - One function per kind: paths, paint (fill, stroke, even-odd), clip, placed
     pages as Form XObjects, and the matrix (`cm`).
   - Also page and document assembly, and cropping to the used area.
   - Tested by parsing the produced content streams back.
4. **Text.** Font loading, text to path (opentype.js), and the SIZE label as a
   `shape`. Also label placement, built on the scanline functions. Adds
   `opentype.js`. The font file becomes a configured path instead of the Illustrator
   install folder.
5. **Layout.** Row and column primitives (place side by side, stack, centre within a
   width), canvas wrapping (`fitRow`), and the output size limits.
6. **nhay_size workflow and CLI.**
   - The workflow is composed from phases 1–5: size, then parts, then
     `fitTo` + `clip` + label + outline, then layout, then write.
   - It also writes a JSON manifest.
   - Golden test: the S2883 output geometry must match the POC manifest. Plus a
     visual check against an Illustrator run of the same input.
7. **Next workflows** (separate plans): `xep_*` and `xep_don_so_luong` (reading
   Step-1 output and the `nester/` bridge), and `nhap_ten_so` (name/number
   compositing). Then the server worker (see `adobe-free-migration-plan.md` Phase 3).

## Known gaps carried from the POC (to settle in the phase noted)

- Phase 2: kid sizes are named `1_SAU` in the rập file but `1 KID` in `SIZES`. The
  POC skips them, as `nhay_size.jsx` likely does too; decide the mapping.
- Phase 2: LOGO-layer aspect correction from `nhay_size.jsx` is not ported yet.
- Phase 3: strokes inside the design scale with it (Illustrator's resize kept stroke
  widths). This is visible only on stroked art; decide whether it matters.
- Phase 6: the output is a PDF; whether Maintop accepts it as `.ai` is the plan's
  Phase 0 spike 1, still open.
