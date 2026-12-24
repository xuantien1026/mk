# Migrating mk's pipeline off Adobe Illustrator, to run headless on a server

## Context

The goal is to run mk's size-grading/personalization/nesting pipeline on a server instead
of manually on a desk PC. An earlier plan was a licensed Windows VM running Illustrator via
COM, driven by the agent built in mk PRs #9/#10 and printop PR #193. That's off the table:
there's no Adobe license, and buying/maintaining per-seat Illustrator licensing on a VM is
exactly what we want to avoid. The real target is a full migration off Adobe — a
server-side Node.js pipeline with no Illustrator dependency, no licensing cost, no
Windows, no GUI-session fragility.

This is a bigger engineering project than deploying a VM, but exploration of this repo
shows it's far more tractable than it first looks, because **most of the pipeline is
already written as Illustrator-agnostic code**, and the one scary unknown (reading native
`.ai` files) turns out to be reading a well-formed PDF, not reverse-engineering a binary
format.

### What exploration found (de-risking the unknowns)

- **`nester/`** (the layout-optimization engine behind `xep_toi_uu.jsx`) is **already a
  standalone Node.js package with zero Illustrator dependency** — genetic-algorithm search
  (`ga.js`), no-fit-polygon math on `clipper-lib` (`geometry.js`), bottom-left placement
  (`place.js`). It already runs headless today, shelled out to from ExtendScript only
  because ExtendScript can't block on a subprocess (`lib/nester_bridge.jsx`: write
  `job.json` → spawn `node nester/cli.js` → poll `progress.json`/`result.json`). Its JSON
  job contract (`{sheet, shapes, parts, rings: [flat x,y,...]}`) is already
  Illustrator-agnostic — any outline source works.
- **`xep_nhanh.jsx`**'s shelf/MaxRects packer (`layoutSequential`, `occupyFreeRect`) is
  **already plain JS**, unit-tested under plain `node --test` with zero Illustrator calls.
- **`nhay_size.jsx`** (size grading) is **~90% plain geometry** — Bézier flattening and a
  scanline inside/outside test for label placement (`bezierPoint`, `flattenSegments`,
  `intervalsAtY`) are ordinary vector math, portable to any vector lib. The two genuinely
  Illustrator-specific bits are (a) `createOutline()`, used only to *measure* glyph bounds
  for the `SIZE` label (replaceable with `opentype.js`/HarfBuzz), and (b) Illustrator's
  ~575cm artboard-size ceiling, which forces a clipboard-copy workaround
  (`lib/large_canvas.jsx`) into a special "Large Canvas" document — **this entire problem
  disappears outside Illustrator**, since nothing else imposes that canvas limit.
- **Base design files (`file_rap/*.ai`) are PDF-compatible** — confirmed by a literal
  `%PDF-1.6` header and standard PDF object structure. No Pantone/spot colors, no pattern
  swatches, no live effects, no mesh, no embedded raster art — plain CMYK vector paths,
  named groups (`THAN_TRUOC`, `SO`, `LOGO`, etc.), and live `TextFrame`s for name/number
  fields. Any competent PDF library can read the visible vector content; the open question
  is whether Illustrator's named-group/layer structure is recoverable from the PDF (layers
  map to real PDF OCGs, which are readable by any PDF library; sub-group *names* may live
  in Illustrator-private marked-content tags, which need a small custom parser — see Phase
  0 below).
- **Nothing downstream requires genuine Illustrator fidelity.** printop's upload validator
  (`AiAttachment`) checks only the `.ai` **filename extension** — a string check, not
  binary validation (comment explicitly notes this is because browsers report inconsistent
  MIME types for `.ai` uploads). The actual downstream consumer at stage p6 is third-party
  RIP software ("Maintop"), which ingests vector/PDF-family files — it does not require
  the file to have been authored by Illustrator.

So the real remaining risk is narrow and already identified: (1) does Maintop actually RIP
a well-formed PDF-with-`.ai`-extension that wasn't produced by Illustrator, and (2) can we
reliably recover named-group structure from the base design PDFs. Both are cheap to test
before committing to the full rewrite — that's Phase 0.

## Recommended approach: phased replacement, validated against the current output at each step

Rather than a big-bang rewrite, build each pipeline stage as a standalone, testable Node
module (same pattern as `nester/`), validate it against real fixtures compared to what
Illustrator currently produces, and cut over stage by stage — keeping the current
Illustrator/desk-PC flow as the fallback until each replaced stage is trusted.

### Phase 0 — two cheap spikes before committing (do these first, they can invalidate the plan)

1. **Maintop acceptance spike.** Take one real print page, save a copy as a plain PDF
   *without* Illustrator's private data (e.g. flatten/print-to-PDF, or construct one by
   hand with `pdf-lib`), rename it to `.ai`, and get it through printop's upload +
   Maintop's RIP stage on a test/staging order. If Maintop rejects non-Illustrator-authored
   PDFs despite the `.ai` extension, the whole "no Adobe anywhere" plan needs to fall back
   to at least keeping Illustrator (or another real `.ai`-writing tool) as a final export
   step. If it accepts, the output side of the migration is unblocked.
2. **`.ai` structure read spike.** Pick one `file_rap/*.ai` fixture and write a throwaway
   script (pikepdf or qpdf for raw object/content-stream access, since it exposes marked
   content and OCGs more directly than most JS PDF libs) to recover: layer names, group
   names (`THAN_TRUOC` etc.), path point data, and `TextFrame` positions/fonts. This tells
   us whether a custom `.ai`/PDF reader is a weekend's work or a multi-week one.

Only proceed to Phase 1+ once both spikes look workable; otherwise come back and pick a
narrower scope (e.g. keep Illustrator only for the base-design authoring/export step, and
remove it everywhere else).

### Phase 1 — pick the replacement libraries (all Node, no native Illustrator calls)

- **PDF/`.ai` reading**: a thin wrapper (reuse the Phase 0 spike) around `pikepdf`/`qpdf`
  (or `pdf-lib` if it proves sufficient) to extract named groups/layers, path geometry, and
  text field positions+fonts from base design files — the input side of `export_shapes.jsx`
  and `nhay_size.jsx`.
- **Geometry/boolean ops**: `clipper-lib` — already a dependency of `nester/`, and already
  proven for offset/union/NFP math. Reuse it for `nhay_size.jsx`'s clipping-mask logic
  instead of Illustrator's `clipped` GroupItem.
- **Text → outlines**: `opentype.js` to render `TEN`/`SO` live-text fields to real glyph
  paths using the same font files currently used — a direct replacement for
  `createOutline()`. (Designs with pre-vectorized `SO_AO`/`SO_QUAN` digit sets need no
  change at all — they're already vector shapes.)
- **PDF writing**: `pdf-lib` to assemble the final print page (vector paths + outlined
  text, CMYK fills) as a real PDF, saved with a `.ai` extension — replacing
  `doc.saveAs()`.
- **Nesting**: `nester/` as-is, no changes needed.

### Phase 2 — build and validate each stage as a standalone module

Mirror the existing `lib/*.jsx` split (most of it is already written against plain
DOM-*shaped* data, per the existing fake-DOM unit tests in `test/helpers/helper.js` — that
pattern carries over almost directly):

1. `.ai` reader → part outlines + named groups + text field specs (new)
2. Size grading (`nhay_size` logic) on extracted outlines, using Clipper for masks and
   `opentype.js` for label placement (port of existing scanline/bbox math — reuse directly)
3. Name/number compositing (`applyField`/vector-digit logic from `lib/print_pages.jsx` —
   reuse directly, point font-outline calls at `opentype.js`)
4. Nesting (`nester/` — reuse as-is)
5. PDF writer for the final print page (new)

For each stage, validate against real fixtures by comparing output geometry (and/or a
rendered rasterization) to what the current Illustrator pipeline produces on the same
input, before trusting it with real orders.

### Phase 3 — infra: this becomes much simpler than the VM plan

Once the pipeline is pure Node.js, it's a normal Linux service — no Windows, no GUI
session, no per-seat licensing, no autologon fragility. It fits mk-infra's existing
DigitalOcean + Kamal pattern exactly (same deploy model as `mkb2b`/`printop`):

- Run it as a worker process/container next to printop, or as its own small droplet.
- printop's existing Agent API (claim/heartbeat/progress/result, from PR #193) can likely
  be **retired/simplified** rather than ported — it exists specifically to reach a PC
  across the office network. A server-side worker can just pull jobs via an in-process
  queue (Sidekiq/ActiveJob) or a simple internal HTTP call, no polling/heartbeat protocol
  needed. Worth revisiting PRs #9/#10/#193 scope once this direction is confirmed, since
  parts of that work (the job queue/model in printop, the progress-reporting UI) are still
  useful; the PC-agent/COM-bridge parts (`agent/agent.js`, `agent/run_jsx.ps1`,
  `start_agent.vbs`) become unnecessary.
- Scaling is just more worker containers/droplets — no per-machine Illustrator seat
  constraint.

### Phase 4 — rollout order

Cut over in order of how Illustrator-free each stage already is, so early wins are cheap:

1. `xep_toi_uu`/`xep_nhanh` (nesting-only orders) — nesting is already headless; only the
   `.ai` read/write ends are new. Lowest risk, do first.
2. `xep_don_so_luong` (quantity orders, no names) — same shape, adds the quantity-order
   driver logic (already mostly pure per exploration).
3. `nhap_ten_so`/named orders — adds name/number compositing (`opentype.js` path).
4. `nhay_size` (size grading) — adds the clipping-mask port last, since it's the most
   Illustrator-API-touching script, even though most of its logic is plain geometry.

Run new and old in parallel (shadow mode) on real orders at each stage before fully
retiring the Illustrator/desk-PC path for that order type.

## Verification

- Each new module gets `node --test` coverage against synthetic fixtures, following the
  existing pattern in `test/*.test.js` (fake-DOM-shaped inputs).
- Cross-check against real fixtures: run both the current Illustrator pipeline and the new
  headless pipeline on the same base design + order, diff the resulting geometry/rendered
  output.
- End-to-end: a staging printop order run through the new worker, through to a Maintop RIP
  test (per the Phase 0 spike), before any production cutover.

## Open items to resolve as this proceeds

- Phase 0 spike results will likely reshape scope — treat Phase 1+ as provisional until
  those land.
- Decide whether to keep printop's Agent API (PR #193) as-is for less churn, or simplify it
  away once there's no PC/VM to poll from.
