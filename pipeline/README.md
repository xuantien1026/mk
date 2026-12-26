# mk pipeline (headless, no Illustrator)

Small, fully tested primitives composed into production workflows. Phases and design
are in [`../docs/production-pipeline-plan.md`](../docs/production-pipeline-plan.md).

Requires Node 26.15.1 or newer (the latest LTS; see `.node-version`).

```
npm test     # runs every test/**/*.test.js and fails below 100% line/branch/function coverage

# size grading (nhay_size): writes "<design> SIZE.pdf" and its JSON manifest beside the design
node bin/nhay_size.js --design S2883.ai --rap "BÓNG ĐÁ - NAM.ai" --sizes S,M,L [--variant TAY=BO] [--font F.otf] [--out out.pdf]
```

```
src/
  geometry/   matrix · bounds · bezier · path · scanline · trace  (pure math on points and paths)
  elements/   element (constructors) · bounds · visible_bounds · transform · walk  (the element tree and its primitives)
  domain/     names · rap_names · garment · units          (the business's naming rules)
  readers/    pdf · ai_private · native_lines · native_path
              rap_geometry · rap_appearance · rap            (rập file -> shapes)
              pdf_content · design                           (design file -> placed parts)
  writer/     format · path_ops · paint_ops · element_ops    (elements -> content-stream lines)
              sources · embed · page · document              (placed pages as forms, PDF bytes)
  text/       font · glyph_path · text_path                  (text as outlines)
  label/      placement · size_label                         (the SIZE label and where it goes)
  layout/     align · stack · sheet · crop                   (rows, columns, the sheet, the page box)
  orders/     csv · fold · print_command · filters · select (the print command CSV -> orders)
  sheets/     spec · products · free_rects · sequential       (print sheets: product packing, layout engine 1)
              print_order · pages                            (print order, one PDF page per sheet)
              nest_shape · nest_job · nest                    (layout engine 2: MK/nester, in-process)
  workflows/
    nhay_size/  options · variants · rap_shapes · part · rows  (size grading, composed from the above)
                nhay_size · manifest · run · cli
bin/          nhay_size.js                                   (the command)
```

Conventions: y-up coordinates in points (like PDF and Illustrator's document space);
elements are immutable plain objects; one small function per job, each with its own
tests in the matching `test/` folder. Tests named `*-real.test.js` read real files
when they are on the machine and are skipped otherwise.
