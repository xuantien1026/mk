# nhay_size POC: size grading without Illustrator

Port of `nhay_size.jsx` that runs on plain Node (24+, for built-in zstd). No Illustrator.

```
npm install
node nhay_size.js --design S2883.ai --rap "../../file_rap/BÓNG ĐÁ - NAM - TAY THƯỜNG - FULLSIZE.ai" \
                  --sizes S,M,L --variant TAY=BO [--variant TRUOC=TRON] [--font MyriadPro-Regular.otf] [--out out.pdf]
```

Writes `out.pdf` (the Step-1 layout) and `out.json` (every part instance and its outline box in mm).
Without `--variant`, each type gets the first style found, like the dialog's preselection.

## Design file convention

- Each part (`THAN_TRUOC`, `THAN_SAU`, `TAY_TRAI`, `TAY_PHAI`, `QUAN_TRAI`/`QUAN_PHAI` or
  `QUAN_TRAI1/2` + `QUAN_PHAI1/2`) on its own **top-level layer** with that exact name.
  Sublayers are not visible in the PDF.
- Each part on its own **artboard**. The artboard is the fit box: it is stretched onto the
  rập shape's bounds (replaces "the group's last path"). Art outside it is dropped.
- Optional `SO_AO` / `SO_QUAN` layers, each on its own artboard, are carried over unscaled.
- No other layers with content (hidden layers are still written to the PDF).
- Saved with **Create PDF Compatible File** on.

## How it reads the files

- Design: the `.ai` file's PDF part. Each artboard is a page; each top-level layer is an
  optional content group, which tells which part a page holds. Pages are embedded as form
  XObjects, so gradients, opacity masks, images and text come through as Illustrator drew them.
- Rập: the outline shapes are off the artboard, so they are not in the PDF part. Names,
  geometry and the outline appearance (white + black bands) are read from Illustrator's
  private data (`AIPrivateData*`, zstd), see `src/rap.js`.

## Not done yet (differences from nhay_size.jsx)

- No `LOGO` aspect-ratio correction (needs a `LOGO` layer convention).
- Strokes inside the design scale with it; Illustrator kept stroke widths unchanged.
- SIZE label: Myriad Pro from the local Illustrator install (licence to check for a
  server); stroke assumed black.
- Output is a PDF, not an editable `.ai`. Pages taller than 5080 mm (about 4+ sizes)
  are past Acrobat's page-size limit.
