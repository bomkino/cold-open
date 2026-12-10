import assert from 'node:assert/strict';
import test from 'node:test';
import { contrast, toHex } from '../src/color/index.ts';
import { paletteContrastPairs, paletteFromStill } from '../src/color/still-palette.ts';

test('a recurring still color wins over a small saturated highlight', () => {
  const width = 64;
  const height = 48;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const color = y < 4 || y > 43 ? [8, 8, 8, 255]
        : x < 4 && y < 8 ? [245, 174, 12, 255]
        : x < 38 ? [65, 110, 143, 255]
        : x < 61 ? [145, 140, 132, 255] : [0, 0, 0, 0];
      data.set(color, (y * width + x) * 4);
    }
  }
  const raster = { width, height, data };
  const palette = paletteFromStill(raster);
  assert.deepEqual(paletteFromStill(raster), palette);
  assert.ok(palette.colors.day.accent[2] > 220 && palette.colors.day.accent[2] < 270);
  assert.ok(palette.colors.day.paper[1] <= .012);
  assert.notEqual(toHex(palette.colors.day.paper), toHex(palette.colors.night.paper));
});

test('a gray still stays neutral and an empty still reports what it needs', () => {
  const gray = paletteFromStill({ width: 1, height: 1, data: Uint8Array.of(150, 150, 150, 255) });
  assert.equal(gray.colors.day.accent[1], 0);
  assert.throws(() => paletteFromStill({ width: 1, height: 1, data: Uint8Array.of(255, 255, 255, 0) }), /visible pixels/);
  assert.throws(() => paletteFromStill({ width: 1, height: 1, data: Uint8Array.of(0) }), /RGBA data length/);
});

test('both editions meet role contrast floors even for saturated source colors', () => {
  for (const red of [0, 64, 128, 192, 255]) {
    for (const green of [0, 64, 128, 192, 255]) {
      for (const blue of [0, 64, 128, 192, 255]) {
        const palette = paletteFromStill({ width: 1, height: 1, data: Uint8Array.of(red, green, blue, 255) });
        for (const mode of Object.values(palette.colors)) {
          for (const [foreground, background, floor] of paletteContrastPairs) {
            assert.ok(contrast(toHex(mode[foreground]), toHex(mode[background])) >= floor);
          }
          assert.ok(contrast(toHex(mode.accent), toHex(mode.paper)) >= 4.5);
        }
      }
    }
  }
});
