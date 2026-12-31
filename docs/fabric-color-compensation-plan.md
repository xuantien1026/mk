# Fabric color compensation: rewrite plan

Rewrite `fabric_color_compensation/` (Illustrator panel "Bù màu vải", version 3.5) to the
rules `pipeline/` follows:

- **Small primitives, composed.** One small function per job; features only combine them.
- **100% tested.** `npm test` fails below 100% line, branch or function coverage, and every
  source file is loaded by the suite, so an untested file fails too.

The Google Drive sync is removed. Sharing between machines is a later iteration.

This is a port: apart from the sync, the panel behaves as 3.5 does. Behaviour changes are
listed at the end and are made separately, so a difference in output is always a bug.

## What is there now

| File | Holds | Problem |
|------|-------|---------|
| `host.jsx` | everything that runs in Illustrator | `bmReplace` is 110 lines with 7 nested functions; `bmWalk` is shared through a mutable `info` object |
| `panel.js` | all screens, state, search, colour matching | state, HTML and Illustrator calls mixed in the same functions |
| `sync.js` | Drive sync **and the only colour storage** | cannot simply be deleted |
| `data.js`, `pantone.js` | 48 targets, 2,427 chart codes (A-F), 2,585 palette colours, CMYK-to-RGB table, curve fitting | data and logic mixed; palette is one 104 KB line |
| `core.js` | applying a compensation, reading the backup file | also pasted into `host.jsx`, where nothing calls it: that copy is dropped |

## Decisions (confirmed 2026-12-31)

1. **Keep several named colour sets on one machine: yes.** In 3.5 a named set
   exists only as a folder in the shared Drive. Without a replacement, each machine would
   have a single set, but fabrics, printers and temperatures need separate ones.
2. **Keep locking as a plain on/off flag: yes.** It still protects a
   print-tested colour from being overwritten. Owner names and "who locked first" go away.
3. **Two development-only dependencies: yes.** `esbuild` bundles the panel, so
   its source can be CommonJS modules like `pipeline/`. `jsdom` tests the DOM code. Neither
   is shipped. This departs from the pipeline's "no test dependencies".

## Structure

```
fabric_color_compensation/
  package.json          npm test (100% gate) · npm run build
  bin/build.js          src + assets -> dist/com.bumau4.panel (git-ignored)
  installer/            CAI DAT.bat · GO CAI DAT.bat · HUONG DAN.txt
  assets/               manifest.xml · index.html · panel.css · charts/ (the two PDFs)
  src/
    build/              the build itself
    color/              cmyk · display_rgb · lab · distance
    chart/              targets · chart_codes · palette · lookup · nearest   (+ data as JSON)
    compensation/       linear_solve · fit · ink_limit · compensate
    sets/               color_set · library · set_file · store
    panel/
      state/            boxes · drafts · design_colors · palette_browser · common_colors · preferences
      views/            one function per piece of HTML: state in, string out
      screens/          puts the views on the page, one per tab
      controllers/      tabs · design · rows · picking · palette · sets · common · charts
      app.js            the state, saving it, and running actions
      bridge.js         calls to Illustrator
      main.js           wires the above to the page
    host/               ExtendScript (ES3), one job per file; see below
  test/                 mirrors src/; helpers/ has the fake Illustrator document
```

- **`sets/`** replaces `sync.js`. `color_set` is pure: set, remove, lock, unlock and restore
  a colour, each returning a new set. `store` only loads and saves. Later sharing plugs in
  behind `store`; nothing for it is built now.
  - The library is in `%APPDATA%\Bu mau vai\bo-mau.json`, with the one before the last change
    beside it. Not in localStorage: Adobe keeps that in Temp, in a folder per Illustrator
    version, so cleaning up Windows or updating Illustrator loses it.
  - All Illustrator windows share the file. A panel refuses to save over what another saved.
- **`panel/`** splits deciding from drawing: state functions are pure, views return strings,
  and controllers are the only code that touches both the page and Illustrator.
- **The backup file** (`BUMAU1` .txt) keeps its format, so files from 3.5 still open. Until
  sharing is built, it is also how to move colours between machines.

### Illustrator side

Scanning and replacing both start from one primitive, `collectColorUses(items)`. It returns
plain records: which item, fill or stroke, CMYK value, area, and character position.

```
scan    = collectColorUses -> group by colour -> sort
replace = collectColorUses -> keep mapped colours -> apply each -> overlays -> restore locks and selection
```

```
host/  reply · log · document · selection · locks · cmyk · mark
       uses/       gradient · collection · path_uses · appearance_uses · text_uses · collect
       apply/      changes · apply_solid · apply_gradient · apply
       overlay/    covered · raster · trace · clean · cover
       commands/   scan · replace · eyedropper · open_chart · file_dialogs
```

The 3.5 code contains workarounds that look accidental but are not. Each gets a comment and
a test:

- Read every colour before changing any, or a new colour can be replaced a second time.
- Apply in one Illustrator call, so one Ctrl+Z undoes it.
- Copy a gradient before changing it; other artwork may share it.
- Change only one path of a compound path; traced logos can have thousands.
- Remember text by frame and character position, never by character reference.
- Retry reading gradient text, which sometimes fails; try the three ways of setting it.
- Unlock an item and its parents only as needed, then lock them again.

## Testing

- **Runner:** `node:test` with built-in coverage, on the Node version `pipeline/` pins.
- **ExtendScript counts too.** Tests run `.jsx` files with `vm`, as the root `test/` does. A
  probe confirmed Node reports their coverage when the script's filename is a `file://` URL.
- **Same results as 3.5.** Before rewriting, the old code's outputs are saved as fixtures:
  curve fitting, compensated colours, screen colours, nearest colours, code lookup and
  backup files. The new code must match them.
- **What this cannot prove:** that Illustrator behaves like the fake document. Each host
  phase therefore ends with a short check in Illustrator on a small sample file: paths,
  compound paths, text, text coloured in Appearance, gradients, locked items and an image.

## Phases

Each phase ends with green tests at 100% and stops for review. The new code grows beside
`com.bumau.panel/`, which stays usable until phase 7.

1. **Foundation.** *(done)* `package.json`, coverage gate, load-every-file test, 3.5 fixtures
   (`tools/record_v35.js` -> `test/fixtures/v35.json`), build, and the bridge to Illustrator.
   - Host tests remove the built-ins ExtendScript lacks, and the build refuses newer syntax.
   - Host files are loaded one by one from `src/host/files.js`; `lib/json.jsx` is shared.
   - The new panel has its own id (`com.bumau4.panel`), so it installs beside 3.5.
   - Checked in Illustrator 27.1.1: the built host files load and answer in Vietnamese.
2. **Colour and chart.** *(done)* `color/` and `chart/`.
   - The palette, the targets and the CMYK-to-RGB table are indented JSON; the six numbered
     charts are built from their levels, not listed.
   - Same results as 3.5, checked by the fixture and, once, against its source: 3,000 colours
     and every name on the chart.
3. **Compensation and sets.** *(done)* `compensation/` and `sets/`.
   - Same results as 3.5, checked by the fixture and, once, against its source: 20 random
     colour sets, 10,000 colours, and backup files identical in both directions.
   - A machine always has a set in use: the first is "Mặc định".
   - Saved data that cannot be read is put aside before a new library starts.
   - The build refuses built-ins that Illustrator's older browser engine lacks.
4. **Host: scan and replace.** *(done)* `uses/`, `apply/` and their commands.
   - Same results as 3.5 on 3,000 random fake designs and, in Illustrator 27.1.1, on a small
     sample file: paths, a compound path, text, Appearance text, gradients on paths and text,
     a locked layer and group, a hidden layer and an image. One undo restores everything.
   - Results are data; the panel writes the messages (phase 6).
   - Fixed on the way: layers stay unlocked when 3.5 finds nothing to replace, and for a
     compound path with a pattern 3.5 takes its first path for the whole.
5. **Host: the rest.** *(done)* Overlay, eyedropper, charts, file dialogs.
   - Checked in Illustrator 27.1.1: the overlays on an image and a symbol are pixel for
     pixel those of 3.5; the one on a pattern is the same object, but the sample's pattern
     was blank, so its look is unchecked. The eyedropper's steps and the 14 artboards work.
   - The charts are in `assets/charts/`. The file dialogs, opening a chart and a real click
     with the eyedropper are to be tried from the panel in phase 6.
6. **Panel.** *(done, to be tried in Illustrator)* State, views, controllers, for all three
   tabs, without the Drive screens.
   - `app.js` holds the state. Every action goes through it: what the action returns, or the
     error it fails with, is the message shown. After every change `screens/` shows the state
     again and leaves alone what is the same.
   - New: the set in use can be renamed, and deleted after a second click; the last set stays.
   - Checked against 3.5's own panel, side by side in jsdom: the palette (overview, families,
     searches), typing in the design rows, and the 48 common colours show the same.
   - Not checked yet, since only a real panel can: a click with the eyedropper, the file
     dialogs, opening the charts.
7. **Switch over.** *(done, except the check on real work)* The 3.5 source and its recorder
   are deleted (still in the commits of pull request 14, up to `980534c`), and `npm run zip` makes the 4.0 package:
   panel, installer and a new `HUONG DAN.txt`.
   - 4.0 keeps its own id, so it installs beside 3.5, which stays usable.
   - **Still to do:** trying 4.0 on real designs. Put off by decision on 2026-12-31, together
     with the comparison with 3.5 on copies of them.

**Moving colours from 3.5:** export each set with "Lưu bộ màu ra
file", then import it. Colours carry over; locks, names and history do not. 4.0 saves under a
new key and leaves the 3.5 data alone, so going back stays possible.

## Risks

- **Old Illustrator versions.** The manifest allows Illustrator 2021, whose panels run on an
  older browser engine. The build targets it, but 3.5 was only used for real on 2025.
- **Overlay tracing** depends on Illustrator's Image Trace, so unit tests only cover the
  steps around it. It needs a check by eye.

## Not in this rewrite

Found while reading 3.5; to decide once the port is done:

- "Bù màu" does not mark the file as compensated, so "Bù mọi màu" can then correct it twice.
- The white overlay is on by default.
- Replacing a spot colour turns it into plain CMYK.
- (Kept as in 3.5 for now, decided 2026-12-31.) Text with several colours in one frame is not
  replaced, without a warning, and scanning lists it as "0-0-0-0". Illustrator gives white as
  the current fill of such text, which 3.5 takes for an Appearance colour. The fix also needs the character-by-character replacing
  checked in Illustrator: nothing has reached it there yet.
- Sharing between machines. (The panel is released apart from `MK.zip`, with `bu-mau-vai-v` tags.)
