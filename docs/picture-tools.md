# Picture tools

Scrim and Backgrounds work with six-digit sRGB hex colors and RGBA rasters. They run locally in the browser and use the deck’s palette. Settings and seeds reproduce the same pixels.

## Scrim

`renderScrim(options, source?)` returns a raster. `exportScrimPng(options, source?)` returns PNG bytes. Pass image pixels from `getImageData()` to composite the scrim. Omit the source to export a transparent overlay. `sampleScrimColor(source, { x, y, radius })` picks a color from a normalized area of the image.

- `style` accepts `bottom`, `side`, `corner`, `radial`, or `duotone`. Set `edge` for a side fade or `corner` for a corner fade.
- `color` sets the strongest color. `endColor` can tint the far end. With `duotone`, the two colors grade shadows and highlights by the source’s OKLab lightness. A duotone overlay uses the same colors in a diagonal fade across the frame.
- `strength`, `coverage`, and `grain` range from 0 to 1. Coverage extends the geometric fade. The strength control also sets the amount of duotone grading.
- Pass `stops` as a list of `{ at, color, opacity }` objects for a custom fade. Positions increase from 0 to 1. Stops are eased and interpolated in OKLab. Ordered dithering preserves shallow fades at 8-bit output. Seeded grain adds optional texture.

## Backgrounds

`backdropLooks` lists the 12 looks. Pass `{ width, height, look, colors, seed, grain }` to `renderBackdrop()` for RGBA pixels, or to `exportBackdropPng()` for PNG bytes. Supply three palette colors in shadow, middle-tone, and highlight order. Each look has a default grain level and accepts a grain setting from 0 to 1.

`drawBackdrop(canvas, options)` tries WebGL2 for palette mapping and dithering, then falls back to Canvas 2D. Both paths start from the same seeded tone field and use the same integer palette and dither thresholds. PNG export uses that same field through the CPU renderer.

## Plate library

`library/plates/manifest.json` lists the original procedural assets, settings, sizes, and SHA-256 hashes under CC0 1.0. It covers 40 transparent 1920 × 1080 overlays and eight 832 × 468 stand-in pictures graded for the sample films. Regenerate them with `node tools/asset-generators/plates.mjs`. Add `--review` to write a contact sheet at `build/reviews/picture-tools/index.html` with the full look set and a 400% view of the dark ramp.
