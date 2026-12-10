# Author a Cold Open master

A master gives an editable page one specific job. Choose the beat from the source and write one sentence about what the reader should understand by the end of the page. Use `purpose` for that job, `rationale` for the reason behind the reading order, and `soul` for the particular gesture that makes the page belong to its material. Record a use case, an avoid case, and the pages that naturally sit beside it. Keep the ID and layer IDs stable once the page is in use. [Layout schema](../library/schema/layout.schema.json) · [Layout guide](LAYOUT_GUIDE.md)

## Set the format and the writing slots

Each `box` uses whole fine-grid units. `x` and `y` start at the top left of the page. A picture's cell sits on that grid. Its `aspect`, `align`, and `anchor` place a proportional aperture inside the cell, and its `focal` guides the crop. Use `contain` when a record, map, or diagram needs to be visible in full.

| Format | Native size | Grid step | Working field |
| --- | --- | --- | --- |
| Landscape | 1920 × 1080 px | 10 px | 192 × 108 |
| A4 | 1260 × 1782 px | 6 px | 210 × 297 |
| US Letter | 1275 × 1650 px | 5 px | 255 × 330 |

For portrait, set `paper` to `a4` or `letter` and use the One-sheet deck type. Use the `one-sheet` beat for the first sheet and `other-notes` for a same-paper continuation. Read the proof at the physical paper size you intend to share. [Grid implementation](../src/engine/grid.ts) · [A4 decision master](../library/layouts/one-sheet-portrait/one-sheet-a4-decision.json)

Give each text layer a beat, a type role, a color role, and a clear place in the reading order. Write a useful prompt for an empty slot and a different filled example where the distinction helps. Let `teaching.minWords` and `teaching.maxWords` describe what the slot can usefully hold. Use `hideWhenEmpty` with a zero minimum when the reader can do without the slot. Wrap long copy by giving it room or using a continuation. [Type roles](../library/tokens/type-roles.json) · [Text fitting](text-fit.md)

## Worked master · Where the camera can go

The documentary page pairs a place the crew could observe with the terms that still need checking. The `page-heading` and `main-copy` layers share a left edge. The short `access-boundary` mark sits alongside the first lines, and the `threshold` image begins beside the reading area. Its grid cell is 82 × 51 units with a 1.85:1 top-anchored aperture. That keeps the wet handrail and landing visible together. [Master JSON](../library/layouts/documentary/access-at-the-threshold.json)

The gallery page is titled **Access from shore**. Under `access-at-the-threshold` in the example file, `main-copy` points to the `access` block from *The Tide Has a Timetable* and uses its exact words. That text describes public observation and explicitly asks the crew to verify operator permission, safety windows, and filming requirements. In an example binding, use `block` for supplied source and add `text` only to select an exact excerpt. Use a clearly proposed illustration for invented material. [Example binding](../library/layout-examples/practical.json) · [Fictional sample](../library/samples/the-tide-has-a-timetable.json)

The rail picture, `next-tide-public-bank-working-frame`, is an original generated illustration from the same fictional sample. It illustrates the viewpoint. The written terms carry the permission status. For a new image, write what the viewpoint must show at the intended aperture. Record the source, license, prompt and tool for generated work, date, alt text, dimensions, and SHA-256 in the image manifest. Keep a picture brief keyed to the layout and slot. [Picture brief registry](../library/images/prompts.json) · [Image manifest](../library/images/manifest.json)

## Build alternatives that earn their place

The same page can serve a different reading order. `terms-before-view` lets someone read the limits before looking down to the location. `boundary-small-view` gives a longer permission statement more width while keeping the approach nearby. Compare both against the original wording at full size. Keep an arrangement when the changed measure, reading order, or crop serves a real choice the editor must make. Cull arrangements once their use and visual result coincide with another kept option. [Authored arrangements](../library/layouts/documentary/access-at-the-threshold.json)

## Check and read the proof

From the repository root, run the focused check and use `--proof` for the rendered base in its supported modes. Use Chromium installed through Playwright for the proof command.

```sh
node tools/check-layout.mjs library/layouts/documentary/access-at-the-threshold.json
node tools/check-layout.mjs library/layouts/documentary/access-at-the-threshold.json --proof
```

The first command checks schema, native geometry, teaching word budgets, exact gallery bindings, text fit across the active faces and sizes, and flat text contrast across the palette library. It also checks authored arrangements. `--proof` writes native PNGs to `build/renders/check-layout/access-at-the-threshold/`, reports Chromium text overset, and samples contrast where bound photographs sit under text. Review reported image guides, layered text, and crop decisions against the intended material. [Stand-alone checker](../tools/check-layout.mjs)

Once the master is in `library/layouts/`, generate and review its scoped bank. The first command writes its scoped cull. The second writes native renders in `build/renders/bank/variants-access-at-the-threshold/` and contact sheets in `codex/reviews/bank/variants-access-at-the-threshold/`.

```sh
npm run variants -- access-at-the-threshold
npm run contacts -- variants access-at-the-threshold --scoped
```

Open the wall at thumbnail scale for balance and repetition, then read each retained alternative at native size. Try the short and long source wording, both modes, and the cropped picture. Share the proof that lets someone judge the page’s job in context.
