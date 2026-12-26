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

1. **Foundation: geometry and element primitives.** *(done)*
   - `geometry/`: matrix, bounds, Bézier (exact curve bounds), path (build,
     transform, bounds, flatten), and scanline (nhay_size's label room search,
     unchanged).
   - `elements/`: constructors, `elementBounds`, and `translate`, `scale`,
     `mirrorHorizontal`, `moveTo`, `fitTo`.
2. **Readers.** *(done)* These turn files into elements; no drawing
   or layout. Adds `pdf-lib`.
   - `readers/ai_private`: the .ai private data (zstd or plain) as native text.
   - `readers/native_lines`, `native_path`: single native lines (ids, segments,
     paint operators, colours) and paths built from them.
   - `readers/rap_geometry`, `rap_appearance`, `rap`: each named shape's real
     path plus its outline look as `shape` elements. Checked on all four rập
     files: shape counts match the POC, every name parses, and all 610 shapes get
     an outline that encloses the cut line.
   - `readers/pdf_content`, `design`: one `placed` element per part artboard,
     with layer checks and Vietnamese error messages.
   - `domain/`: names (sizes, parts, positions), rập name parsing and variant
     discovery, and garment detection.
   - Fixtures: tiny PDFs built in the tests, a real shape block cut from a rập
     file, and two real-file tests that run when the files are present (`file_rap/`
     and `~/Downloads/S2883.ai`).
3. **Writer.** *(done)* Turns elements into PDF.
   - `writer/format`, `path_ops`, `paint_ops`, `element_ops`: pure functions
     from elements to content-stream lines. Each element is `q`, its matrix as
     `cm`, its body, then `Q`. Bodies: path + CMYK fill/stroke (`f`, `f*`,
     `S`, `B`, `B*`, `n`); clip path `W n` + children; `/Fm Do` for placed.
   - `writer/sources`, `embed`: placed design pages become Form XObjects. Each
     source document's pages are embedded in one call, so the resources they share
     are copied once (3 parts of S2883 went from 32.7 MB to 12.9 MB). A page whose
     MediaBox does not start at (0, 0) is still placed at (0, 0)-(w, h).
   - `writer/page`, `document`: a page per element tree with a given box, then
     the PDF bytes. Cropping is `expandBounds(elementBounds(tree), margin)`.
   - Tests read the written PDFs back. A real-data smoke run (S2883 + rập, M size,
     composed from the primitives only) renders correctly: fit, clip, fade, mirror
     and outline bands.
4. **Text and the SIZE label.** *(done)* Adds `opentype.js`.
   - `text/font`, `glyph_path`, `text_path`: fonts from files or bytes, and text as
     outlines (Illustrator's createOutline): y flipped up, quadratic curves turned
     into exact cubics.
   - `label/size_label`: the label as a `shape`, 5 mm tall on its ink, white
     with a 0.2 mm black outline. It is baked (see `bakeShape`), so the outline
     is not scaled up with the glyphs.
   - `label/placement`: nhay_size.jsx's search (hem centre, step up 0.5 mm until
     the label plus 1 mm fits), with one fix. A scanline exactly on the bottom edge
     cuts the hem at every vertex and reads nonsense intervals, so the lowest
     scanline is kept 1e-6 pt inside. Without it, the result depended on float
     rounding. On one rập file (221 shapes) the POC put about 50 labels 50–100 mm
     off the hem centre and about 80 one step (0.5 mm) higher; the new placement
     centres every one on its hem, 1 mm above the cut line. `nhay_size.jsx` runs
     the same arithmetic, so Illustrator output likely has the same off-centre
     labels.
   - `domain/units`: millimetres and points.
   - `elements/transform`: new `bakeShape` primitive.
   - Tests use fonts built in memory. A Myriad Pro check runs when Illustrator's
     copy is present. The font path is configured in phase 6.
5. **Layout.** *(done, under review)*
   - `layout/align`: where an item sits in a larger span (left/top, center,
     right/bottom).
   - `layout/stack`: `row` (side by side, aligned top, center or bottom) and
     `column` (stacked, aligned left, center or right). Each returns a group with
     its top-left at (0, 0), so they nest: the shirt row is
     `row([front, back, column([leftSleeve, rightSleeve])])`. A test checks this
     against nhay_size.jsx's own arithmetic.
   - `layout/sheet`: the jsx numbers (575 cm sheet, 160 cm columns 10 cm apart,
     3 mm spacing, 1.5 mm row padding, 10 mm crop margin) and `flowRows`, the
     jsx's `fitRow`. Rows go down a column, centred in it (or padding in from its
     left edge, for SO_AO / SO_QUAN). A row that would cross the bottom starts a
     new column, and running out of columns gives the jsx's Vietnamese error. The
     first row of a column always stays, as in the jsx.
   - `layout/crop`: the used box plus a margin, and the 14400 pt viewer-limit check.
   - Smoke run (S2883 + BÓNG ĐÁ NAM, S–5XL, right sleeve built from the mirrored
     rập shape): S–4XL fill the first column, 5XL starts the second. The page is
     3531 × 5474 mm (15 MB), and "5XL" reads correctly on the mirrored sleeve.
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

- Settled in phase 2: kid sizes are written `{n}_KID` in shape names (`1_KID_SAU`,
  `11_KID_QUAN1_THUONG`). This is the only accepted spelling. (`nhay_size.jsx` looked
  for `1 KID_SAU`, so kid sizes never worked there.) Rập files still using `1_SAU`
  need their kid shapes renamed: 104 in "BÓNG ĐÁ - NAM - TAY THƯỜNG - FULLSIZE",
  62 in "BÓNG ĐÁ - NAM CỔ TIM + NGANG - TAY RAPLAN - FULLSIZE".
- Phase 6: mirror the rập shape before building the part, as nhay_size.jsx does,
  not the finished part. Otherwise the SIZE label is mirrored too ("XL" reads
  backwards).
- Phase 6: LOGO aspect correction from `nhay_size.jsx` is not ported. A logo is
  merged into its part's page in the PDF, so this needs a design convention first
  (e.g. logos on their own artboard).
- BÓNG RỖ has a stray `M_QUAN_DAIROI_4_` shape (a duplicate, with an outline on
  the cut line). The file should be cleaned up.
- Strokes inside the design scale with it (Illustrator's resize kept stroke widths):
  a placed page is drawn through one matrix, so its strokes stretch too. This is
  visible only on stroked art; decide whether it matters.
- Phase 6: rows wider than the 160 cm column overflow it on both sides, as in the
  jsx. For S2883, rows from XL up are wider (4XL is 178 cm, so it starts 9 cm left
  of the sheet). If two neighbouring columns both start with a row more than 10 cm
  too wide, the rows overlap. Decide whether the column width is a hard limit (the
  fabric roll?) or whether columns should be as wide as their widest row.
- Phase 6: PDF viewers such as Acrobat limit pages to 14400 pt (5.08 m) per side
  unless the page sets a UserUnit. The 575 cm canvas is larger, so the cropped output
  must stay under that, or the page writer must add UserUnit scaling.
- Phase 6: the output is a PDF; whether Maintop accepts it as `.ai` is the plan's
  Phase 0 spike 1, still open.
