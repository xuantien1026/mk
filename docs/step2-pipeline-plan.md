# Step 2 without Illustrator: phase 7 plan

Phase 7 of [`production-pipeline-plan.md`](production-pipeline-plan.md). It ports
Step 2: turning an order into print sheets. Today that is four Illustrator scripts:

| Script | Input | What it does |
|---|---|---|
| `nhap_ten_so.jsx` | Step-1 document + print command (CSV), one row per garment | Copies each order's parts, fills in the name (`TEN`) and number (`SO`), packs the products top to bottom onto 159 × 500 cm sheets |
| `xep_nhanh.jsx` | a print page made by the above | Re-packs its parts: shirts and pants on shelves, sleeves into the gaps (MaxRects) |
| `xep_toi_uu.jsx` | a print page | Re-packs its parts with the nester (`nester/`, real outlines, 0°/180°) |
| `xep_don_so_luong.jsx` | Step-1 document + CSV of quantities | Nests every piece straight away, with no names or numbers |

`lib/xep_bo_cuc_in.jsx` reads a `PRINT_OUTPUT` layer that nothing makes any more. It
looks like an earlier version and is not ported.

## What carries over unchanged

These parts are already plain JavaScript with tests under `test/`. They are ported
as they are, into the pipeline's style (small functions, 100% coverage):

- The print command: `parseCsv`, `foldAscii`, `parseOrders`, and the Mẫu / FORM /
  size / quantity filters (`lib/print_command.jsx`).
- The sheet geometry: 159 × 500 cm sheets, 4 mm gaps, `productLayout`, the sheet
  packer, `checkFits` (`lib/sheet_layout.jsx`).
- Layout engine 1: `layoutSequential`, MaxRects (`lib/layout_sequential.jsx`).
- Layout engine 2: `nester/` is called directly as a Node module. There is no
  job.json, polling or .vbs: `nest(job)` returns the result. Kept as they are: the
  job's shape, `soPairs`, `nestStages` and the result-to-layout step.
- Print order: `sortPrintOrder` (`lib/output_parts.jsx`).

## What changes because there is no Illustrator

- **No Large Canvas.** Each sheet is 159 × 500 cm, under the 508 cm page limit, so
  each sheet becomes one PDF page. The template file, the copy and paste, the
  scale-factor checks and the 66-sheet limit all go away.
- **No "rearrange a page in place".** `xep_nhanh` and `xep_toi_uu` exist because
  the page was an Illustrator document that people open and re-run scripts on.
  Headless, the layout engine is an option of the Step-2 command
  (`--layout thu-tu | nhanh | toi-uu`), and the page is built once, already laid
  out.
- **Dialogs become flags.** The CSV file, `--form NAM|NU`, `--mau <value>`, and
  the nester's time, shirts-first and by-size options. A missing choice is an error
  that lists the values found, in Vietnamese, like the dialogs.

## The hard part: names and numbers

`nhap_ten_so` fills in the live text frames `TEN` and `SO` inside each part, then
Illustrator draws them. The headless pipeline draws a part from its design page,
which is a flat PDF drawing. For each field it needs to:

1. remove the placeholder text from the part's drawing;
2. know the field's box, font, size, colour and alignment;
3. draw the order's text there as outlines (opentype.js, as for the SIZE label),
   squeezed to `CUSTOMER_NAME_MAX_WIDTH` for TEN; or, when the design has
   `SO_AO` / `SO_QUAN`, build the number from the vector digits
   (`buildVectorNumber`).

What the one convention-saved design (S2883) shows:

- `SO` ("3") is live text on the back (`THAN_SAU`) and on a pant leg. In the PDF
  it is a plain text object: colour, font `JerseyM54` (embedded as a subset), size
  and position are all readable from the page content.
- There is no marker saying which text object is `SO`. The name exists only in
  the native data, and Illustrator's native text (the AI11 text engine) is a
  separate, much harder format than the paths read in phase 2.
- `JerseyM54` is not installed on this PC. The PDF only carries the glyphs that
  were used (here "3"), so every font a design uses must be available as a file.

## Decisions (settled with the user)

1. **Parts are rebuilt from the design and rập files** named in the Step-1
   manifest, with its sizes and variants. The long-term direction is no hand edits
   after nhay_size, so the whole pipeline runs headless. Per-order changes (TEN,
   SO, the " NU" label) happen while each part is built.
2. **New design rule: TEN and SO text frames go on top-level layers named `TEN`
   and `SO`.** Each is one layer across all artboards, so in the PDF every
   page carries them as their own layers. The pipeline finds each field there,
   reads its font, size, colour and position, and leaves it out of the part's
   drawing.
3. **Fonts live in one configured directory** (`--fonts <dir>` or `$MK_FONTS`),
   matched by PostScript name. A missing font stops the run and names the font.
4. **TEN and SO keep their position relative to the whole design**, as the jsx
   does: Illustrator keeps the text frame where it is and changes only its
   contents. They are not always centred (a pant leg's number usually is not).
   - The field's anchor is read from the placeholder and is stretched with the
     design onto each size.
   - The new text is centred on the placeholder's horizontal centre and keeps its
     baseline. This assumes centre alignment for simplicity (agreed with the user);
     left- or right-aligned frames would need alignment read from the native text
     data later.
   - For SO with vector digits (SO_AO / SO_QUAN) the jsx fits the number inside
     the placeholder's glyph box, centred. That is kept as is.
5. **Output: PDF, and TIFF as an option.** See "TIFF output" below; the open
   questions there need answers before phase 7.8.

## TIFF output

Producing TIFF means rendering each sheet to pixels. Spike results with MuPDF
(`mupdf` 1.28.6 on npm, WebAssembly, no native install), run on the phase 6
output:

- It renders straight to CMYK, honours UserUnit, and renders any region of a page,
  so a sheet can be rendered strip by strip.
- A 159 × 50 cm strip takes 2.6 s at 150 dpi and 4.5 s at 300 dpi. A full
  159 × 500 cm sheet is about 26 s / 1.1 GB of raw CMYK at 150 dpi, and 45 s /
  4.4 GB at 300 dpi.
- So the TIFF is written strip by strip, compressed, and never held in memory
  whole. A small TIFF writer of our own (CMYK, LZW or Deflate, strips) is tested
  like everything else. Files over 4 GB would need BigTIFF.

Decisions (phase 7.8):

- **Resolution:** chosen per run, `--dpi` (72–1200, default 150).
- **Colour:** CMYK, the designs' own values.
- **Compression:** LZW.
- **Licence:** MuPDF (AGPL-3.0) is used, for internal use only. If the pipeline
  were ever offered to outside users, the AGPL would require publishing our
  source, or buying Artifex's commercial licence.

## Phases

Each phase is reviewed before the next, as in phases 1–6.

- **7.1 Orders.** The print command → orders, plus the Mẫu / FORM / size /
  quantity filters and the choices as flags. Needs none of the decisions above.
- **7.2 Sheets and layout engine 1.** *(done, under review)*
  - `sheets/spec`: 159 × 500 cm, 4 mm gap, `checkFits`. The jsx comment
    says 5 mm, but its value was 4 mm, which is kept.
  - `sheets/products`: nhap_ten_so's layout. `productLayout` keeps the Step-1
    arrangement or wraps it into rows; `packBlocks` stacks products down the
    sheets; `layoutProducts` centres each block.
  - `sheets/free_rects` and `sheets/sequential`: layout engine 1 (shelves, then
    sleeves into MaxRects free space). It returns new lists instead of changing
    them in place.
  - `sheets/print_order`: the sides and `sortPrintOrder`.
  - `sheets/pages`: a layout → one PDF page per sheet (01, 02, …). Parts are
    placed by their visible box and turned first when rot is 180; the sheet bottom
    is optionally trimmed to the lowest part.
  - `elements/visible_bounds` (bounds including half the stroke, like Illustrator's
    visibleBounds, which Step 2 measures parts by) and `elements/transform`
    `rotate180`.
  - Writer: sources are embedded once per document and shared by every page
    (`embedForms` + `registerForms`). A 2-sheet S2883 order went from 30.5 MB
    to 15.3 MB.
  - Checked against the jsx: 30 random orders through the old and new
    `layoutSequential`, `productLayout` and packer give the same sheets and
    placements, within 1e-12 pt. A real S2883 order (S×2, M×2, L×1) renders
    correctly with both layouts.
- **7.3 Layout engine 2.** *(done, under review)*
  - `geometry/trace`: subpaths as rings. Straight edges keep their corners, and
    curves are cut into chords of at most 2 mm, as in `export_shapes.jsx`.
  - `sheets/nest_shape`: a part → the nester's `{ w, h, pad, rings }` in its
    visible-box frame. Exact, not measured: `pad` is half the outline's stroke as
    drawn. A rập outline that is a filled ring (the real files' outlines are) has
    pad 0, because its outer edge already is the ink's edge.
  - `sheets/nest_job`: shared shapes per `{size}_{side}`, `soPairs` (from each
    front item's `numbered`, which 7.5 will set), `nestStages`, and the result
    → layout.
  - `sheets/nest`: `layoutNest` calls `MK/nester`'s `nest()` in-process
    (worker threads still used), with no job files and no polling. The nester
    itself is unchanged and keeps its own tests in `MK/test`.
  - Not done: the planned golden test on `shirt-shorts-SML.job.json`. That job was
    exported by the jsx from a Step-1 document we don't have, so the pipeline can't
    rebuild it. Instead, a real S2883 order (S×2, M×2, L×1, 30 parts) was nested and
    checked independently: no two parts' ink comes closer than the 4 mm gap (less
    0.5 mm). It made 2 sheets, the last 109 cm long (engine 1: 220 cm).
  - Timing: each no-fit polygon takes about 40 ms on these outlines, so the first
    generations pay for the shapes' NFPs (382 after two layouts). With a 30 s
    limit, that order only finished the first generation. The jsx flow has the
    same cost.
- **7.4 Quantity orders (`xep_don_so_luong`).** *(done, under review)*
  - The command `bin/xep_don_so_luong.js <manifest> <lệnh in.csv>` runs headlessly from
    nhay_size's manifest. It reads the design (next to the manifest, or
    `--design`) and the rập file (`--rap`, `$MK_RAP_DIR`, or `MK/file_rap`), then
    rebuilds each size's parts with nhay_size's own code (decision 1).
  - Per size, every piece's shirt parts come first, then every piece's pant parts.
    The parts are nested (7.3) and written one trimmed page per sheet (7.2).
    `--form`/`--mau` replace the dialogs; `--time`, `--shirts-first` and
    `--by-size` replace the nest options dialog. Progress is printed for each
    generation.
  - The design's TEN and SO layers (decision 2; the design reader now accepts them
    over a part) are cut out of the design's content streams at load
    (`readers/strip_layers`), so no viewer or RIP can print them. A quantity order
    prints neither.
  - Sizes ordered but not prepared in Step 1 are skipped as in the jsx, but now
    reported.
  - Real run: S2883 S–5XL manifest + `lenhsoluong.csv` (NAM): XL×5 and 2XL×5, 60
    parts on 4 sheets in 62 s with `--time 60`. The 5–13 KID rows were skipped
    and reported. S2883 predates decision 2: its SO is drawn inside the part
    layers, so its numbers still print. A design with SO on its own layer loses
    them (tested on a fixture).
- **7.5 Fields.** *(done, under review, except the vector digits)*
  - Reading PDF content: `readers/content_lexer` and `content_ops` (tokens →
    operations) and `readers/page_drawing`, a small interpreter. It reports every
    painted path and shown text with its colours, line width, matrix, font and
    top-level layer, and takes 0.2 s on S2883's 2 MB back page.
  - Fonts: `readers/page_fonts` (PostScript name without the subset tag, ToUnicode)
    and `text/char_codes` (ToUnicode or WinAnsi → text). `text/font_dir` holds
    the fonts folder of decision 3: `--fonts`, `$MK_FONTS`, or `MK/fonts`. A
    missing font stops the run and names it.
  - `fields/read_fields`: a TEN or SO field is read from its layer. Its geometry
    (font, size, scaling, rise, matrix) comes from the first text object and its
    placeholder text. Its appearance is every fill and stroke the layer paints, in
    order. Illustrator writes a multi-fill text as one text object per fill, plus
    the strokes as paths: S2883's number is black fill, a 30 pt navy stroke, then
    white fill, and all three are kept. Colours are CMYK; gray is converted; RGB or
    spot colours are refused, naming the layer.
  - `fields/draw_field`: the value as outlines in the field's font, centred on the
    placeholder's horizontal centre and on its baseline (decision 4), once per
    paint. TEN is squeezed horizontally about that centre to
    `domain/fields`'s TEN_MAX_WIDTH, converted through the part's fit.
  - `fields/overlay` + `buildPart({ overlay, label })`: the fields are drawn over
    the design in the design's coordinates and stretched with it, as Illustrator
    stretched the text frame in Step 1. `elements/transform` `fitMatrix` is the
    shared fit. The label carries " NU" for NỮ orders (`sizeLabelText`).
  - Real check: S2883 with its back "3" moved onto an SO layer and a TEN copy
    added (no design follows decision 2 yet). Built backs for "27", "3" and
    "108"; the numbers keep their look and centre. A long Vietnamese name is
    squeezed to the S limit. Myriad stood in for JerseyM54, which is not on this PC.
  - **Warped names (Effect > Warp: Arc).** Designers curve TEN with a live Warp
    effect, and Illustrator writes such text into the PDF as outlines only. The user
    chose to keep that workflow, so the text comes from Illustrator's own data:
    `readers/ascii85`, `text_document` (the AI11TextDocument tree, numeric keys) and
    `native_doc` (top-level layers and their texts, each text's art style and its
    Adobe Deform settings, artboards). `fields/native_fields` turns a story into a
    field anchored at its centre (centre alignment and an unrotated frame required);
    page coordinates are the artboard's: x − RulerOrigin.x, height − (y −
    RulerOrigin.y), checked on S2883's back and pant numbers to 0.001 pt.
    `read_fields` uses it only for a field layer that draws outlines and no text; the
    appearance is the outlines' paints, one per run.
  - The Arc: `geometry/arc_warp` (bottom edge → an arc of bend × 180° through the
    bottom corners, top edge concentric one box-height out, each one cubic Bézier;
    a point goes to its fraction along both and between them) and
    `geometry/warp_path` (segments cut into ≤ 5 pt pieces, control points mapped).
    Measured against Illustrator's own outlines of S2883's "ĐẠI PHÚ GIA FC" (bend
    34%): 0.013 pt worst over 135 points; the whole chain (native read → field →
    drawing → warp) lands Illustrator's 151 outline points within 0.009 pt.
    `fields/warp_field`: a warped field travels as a group carrying its warp and is
    bent in `buildPart` after the part's fit, as Illustrator re-applies a live
    effect after a resize. Only Arc, horizontal, bending up, no distortion; others
    stop with an error naming the layer.
  - Fonts are matched without spaces, hyphens or case ("UTM-HelvetIns" finds the
    file "UTM HelvetIns"). `MK/fonts` holds UTM HelvetIns and Jersey M54 (checked
    against embedded copies; ignored by git). On this PC Illustrator lacks them and
    drew S2883.ai's name and number in Myriad Pro.
  - **Vector digits (SO_AO / SO_QUAN)** *(done, under review)*: designers keep
    the jsx convention, ten groups named 0–9 on the set's own layer and artboard.
    The names and each digit's box come from Illustrator's data
    (`native_doc.layerItems`, placed on the page by the artboard's box); the
    shapes and colours from the PDF (`readers/page_paths`); each shape goes to
    the digit whose box holds its centre (`fields/digit_set`). A clip that is
    only the artboard is allowed; a clip inside the set, an image or a gradient
    stops with an error, as do a missing or repeated digit and a stray shape.
    The number (`fields/vector_number`) follows the jsx: digits side by side,
    bottoms aligned, 0.1 × height apart, as tall as the placeholder's ink box,
    centred on it. It is built where it prints (after the part's stretch), so it
    is never distorted, and a shirt's is squeezed to the shirt's width less
    20 cm with a warning. Shirts use SO_AO, pants SO_QUAN; a design without the
    set, or a number with a non-digit (warned), is typed in the field's font.
- **7.6 Named orders (`nhap_ten_so`).** *(done, under review)*
  - `bin/nhap_ten_so.js <manifest> <lệnh in.csv>`: one garment per row, each part
    rebuilt (decision 1) with the row's TEN and SO drawn in and " NU" on a NỮ
    row's label. The fields are read from the design, then its TEN/SO layers are
    cut out; their fonts come from the fonts folder (`--fonts`, `$MK_FONTS`,
    `MK/fonts`).
  - Print order as the jsx: size by size, every row's shirt, then every row's
    pants (`pieces`).
  - `--layout toi-uu` (default, the nester), `nhanh` (shelves + sleeves into the
    gaps) or `thu-tu` (whole garments stacked, nhap_ten_so.jsx's own page). The
    nester's options (`--time`, `--shirts-first`, `--by-size`) are refused with
    the other two. Every layout's sheets are trimmed to their lowest part.
  - `--form` / `--mau` as in 7.4: an order mixing NAM and NỮ is run once per form.
  - Shared with 7.4: nhay_size's `specShape`, xep_don_so_luong's `rowParts`,
    manifest/path helpers and the progress line.
  - Real run: S2883 S–2XL + `lenhsanxuat.csv`, NAM (15 garments, 90 parts):
    thu-tu 7 sheets, nhanh 5, toi-uu 5 (60 s); NỮ (5 garments): 2 sheets each.
  - Caught up with `main`'s later jsx changes (801cd80, d336263, 867583b; the
    port had started from the 27 Oct copy). 3eda618 fixes an Illustrator-only
    stroke bug and needs nothing here.
    - A shirt's number is capped at the front's cut outline less 20 cm
      (`SO_SHIRT_MARGIN`) and squeezed horizontally about its centre; the jsx did
      this for the vector set only, the pipeline also for typed numbers (agreed
      with the user). Pant numbers have no limit. A numbered shirt under 20 cm
      wide is an error.
    - Warnings after the run, every part listed by sheet and name: numbers
      squeezed, and numbers with characters other than 0–9 (`checks`).
    - An order with numbers but a garment kind with no SO field stops the run
      before building, unless `--allow-missing-so` (the jsx asked).
    - Step 1's order code (`nhay_size --order-code`) goes on every SIZE label
      ("S - MK2611-1", then " NU"), is saved in the manifest, and Step 2 prints
      it again in both commands.
    - Real run, S2883 NAM thu-tu: L_6_BACK "33333" squeezed and reported; "8X"
      reported on its back and pant.
- **7.7 Checks against Illustrator.** The same order through both pipelines,
  compared part by part (positions, sheet counts) and by rendering.
- **7.8 TIFF output.** *(done, under review)*
  - `--tiff [--dpi 150]` on both Step-2 commands: besides the PDF, one CMYK LZW
    TIFF per sheet, "<name> 01.tif"... next to it.
  - `tiff/lzw`: TIFF's LZW, written to match libtiff step by step; byte-identical
    to libtiff on inputs covering every code width and table reset (golden
    hashes in the tests).
  - `tiff/tiff`: baseline TIFF 6.0, little-endian, 8-bit CMYK (InkSet CMYK),
    about 1 MB strips, resolution tags; streamed: header, strips, then the tag
    directory, patched into the header. Over 4 GB stops with an error asking
    for a lower dpi (classic TIFF's limit).
  - `tiff/render`: MuPDF (`mupdf` 1.28.6, WebAssembly) records each sheet once,
    then draws it band by band (about 64 MB) into CMYK on white, so a sheet is
    never held whole. UserUnit sheets render at full size.
  - Checked on S2883 NAM (thu-tu, 7 sheets, 150 dpi): about 15–20 s and 10–26 MB
    per sheet; Pillow/libtiff opens the files (CMYK, 9390 × 26804, 150 dpi,
    LZW) and they match MuPDF's own render of the PDF.

Then the server worker (`adobe-free-migration-plan.md` phase 3).
