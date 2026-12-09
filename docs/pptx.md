# PowerPoint export

Cold Open writes `.pptx` files from the same positioned boxes as the HTML preview. Each slot becomes one editable text box. Fitted lines use soft breaks, and each text box carries its font, size, tracking, line spacing, color, and alignment. Autofit is off. The picture frames, background plates, rectangles, ellipses, and speaker notes are native presentation elements.

## Export

`renderPptx(slides, options)` returns a promise for a `Uint8Array`. All slides use one canvas size. Pass resolved sRGB palette colors and display and body family names in `options.theme` to set the deck's editing theme. Existing slide elements carry their colors and font families directly.

Supply PNG or JPEG bytes in `options.images`, keyed by each image's `asset.src`, or return them from `options.resolveImage(src)`. The writer embeds each referenced source once. Frames with an asset retain a native crop or contain the entire picture, as specified by the layout. An empty frame becomes an editable rectangle with the art direction as alternative text.

## Import

Fonts are referenced by family name. The destination editor supplies the font. It may substitute a family and change line widths and placement. The file preserves regular and bold. Each editor can handle tabs, letter spacing, and edge smoothing differently.

The one-photo deck was also opened in a clean LibreOffice installation without its named fonts. It substituted Instrument Serif and changed several line breaks. The browser PDF keeps the exported page appearance when the reader needs a fixed reference.

| Editor | What the file supplies | Status |
| --- | --- | --- |
| PowerPoint | Editable text, shapes, picture crops, a theme, and speaker notes | Desktop behavior unverified |
| Keynote | Individual text, shape, and picture objects for PowerPoint import | Editability, crops, theme, and notes unverified |
| Google Slides | Individual text, shape, and picture objects for PowerPoint import | Editability, crops, theme, and notes unverified |
| Canva | One independent text box per slot, plain picture shapes, and explicit geometry and styles on each slide. The configured Canva family name goes into each text box. | Import, editability, crop fidelity, free-plan font availability, and preservation of notes and theme unverified |

## Verify locally

```sh
npm run check
node tools/verify-pptx-fixture.ts
python3 tools/verify-pptx.py build/pptx-fixture/fixture.pptx --expect build/pptx-fixture/expected.json --render build/pptx-fixture
node tools/verify-pptx-contact-sheet.mjs
```

The verification uses `unzip`, python-pptx, LibreOffice, `pdftoppm`, and Playwright. Set `CHROMIUM_PATH` to a local Chromium executable when using a system installation. The fixture checks native editable text and notes, XML and package integrity, PNG and JPEG pictures, crop and contain geometry, and determinism. The contact sheet compares the HTML and LibreOffice renders at the same slide size.

Run `node tools/verify-pptx-matrix.mjs` to plan and export all ten deck types with two palette and mode combinations at each of the three sizes. The check uses the sample raw writing, the bundled font metrics, and CC0 pictures from the library. It compares the complete export bytes across Chromium and Node and checks editable text runs and speaker notes against the plan. It saves the report, HTML previews, and decks under `build/pptx-matrix/`. The five-page comparison of *The Pool at Six* uses the bundled fonts in both renderers and includes a full-size side-by-side PNG.
