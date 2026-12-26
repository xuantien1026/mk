# mk pipeline (headless, no Illustrator)

Small, fully tested primitives composed into production workflows. Phases and design
are in [`../docs/production-pipeline-plan.md`](../docs/production-pipeline-plan.md).

Requires Node 26.15.1 or newer (the latest LTS; see `.node-version`).

```
npm test     # runs every test/**/*.test.js and fails below 100% line/branch/function coverage

# size grading (nhay_size): writes "<design> SIZE.pdf" and its JSON manifest beside the design
node bin/nhay_size.js --design S2883.ai --rap "BÓNG ĐÁ - NAM.ai" --sizes S,M,L [--variant TAY=BO] [--order-code MK2611-1] [--font F.otf] [--out out.pdf]

# quantity orders (xep_don_so_luong): rebuilds the parts from the design and rập files the
# manifest names (rập from --rap, $MK_RAP_DIR or MK/file_rap), nests them, writes
# "<print command> XEP.pdf", one page per 159 × 500 cm sheet
node bin/xep_don_so_luong.js "S2883 SIZE.json" lenhsoluong.csv [--form NAM|NU] [--mau 1] [--time 60] [--shirts-first] [--by-size] [--tiff [--dpi 150]]

# named orders (nhap_ten_so): one garment per row with its name and number (fonts from
# --fonts, $MK_FONTS or MK/fonts), laid out nested (default), on shelves or in order
node bin/nhap_ten_so.js "S2883 SIZE.json" lenhsanxuat.csv --form NAM [--layout toi-uu|nhanh|thu-tu] [--fonts DIR] [--allow-missing-so] [--tiff [--dpi 150]]
```

```
src/
  geometry/   matrix · bounds · bezier · path · scanline · trace  (pure math on points and paths)
              warp_path · arc_warp                            (envelope warps: Illustrator's Warp: Arc)
  elements/   element (constructors) · bounds · visible_bounds · transform · walk  (the element tree and its primitives)
  domain/     names · rap_names · garment · units · fields          (the business's naming rules)
  readers/    pdf · ai_private · native_lines · native_path
              rap_geometry · rap_appearance · rap            (rập file -> shapes)
              pdf_content · design · strip_layers            (design file -> placed parts)
              content_lexer · content_ops · page_drawing · page_paths · page_fonts  (what a page draws)
              ascii85 · text_document · native_doc            (Illustrator's live text: text document, layers, warp, artboards)
  writer/     format · path_ops · paint_ops · element_ops    (elements -> content-stream lines)
              sources · embed · page · document              (placed pages as forms, PDF bytes)
  text/       font · glyph_path · text_path · char_codes · font_dir  (text as outlines)
  label/      placement · size_label                         (the SIZE label and where it goes)
  layout/     align · stack · sheet · crop                   (rows, columns, the sheet, the page box)
  orders/     csv · fold · print_command · filters · select (the print command CSV -> orders)
  fields/     read_fields · native_fields · draw_field · warp_field · overlay  (TEN / SO: read from their layers, drawn as outlines, warped)
              digit_set · vector_number  (SO from a pre-drawn digit set: SO_AO for shirts, SO_QUAN for pants)
  tiff/       lzw · tiff · render · export · file_sink · options  (--tiff: each sheet as a CMYK LZW TIFF, rendered by MuPDF)
  sheets/     spec · products · free_rects · sequential       (print sheets: product packing, layout engine 1)
              print_order · pages                            (print order, one PDF page per sheet)
              nest_shape · nest_job · nest                    (layout engine 2: MK/nester, in-process)
  workflows/
    nhay_size/  options · variants · rap_shapes · part · rows  (size grading, composed from the above)
                nhay_size · manifest · run · cli
    xep_don_so_luong/  pieces · xep_don_so_luong · options · run · cli  (quantity orders)
    nhap_ten_so/  pieces · layouts · checks · nhap_ten_so · options · run · cli  (named orders)
bin/          nhay_size.js · xep_don_so_luong.js · nhap_ten_so.js  (the commands)
```

Conventions: y-up coordinates in points (like PDF and Illustrator's document space);
elements are immutable plain objects; one small function per job, each with its own
tests in the matching `test/` folder. Tests named `*-real.test.js` read real files
when they are on the machine and are skipped otherwise.
