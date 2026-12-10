import assert from 'node:assert/strict';
import test from 'node:test';
import { contrast, toHex } from '../src/color/index.ts';
import { deriveGrid, layoutStage, paperSizes } from '../src/engine/grid.ts';
import { focalCrop, frameAperture, placeImage } from '../src/engine/resolve.ts';

const canvas = { width: 1920, height: 1080 };
const grid = { step: 10, margin: 80, gutter: 40, columns: 12, baseline: 20 };

test('grid columns, pitch and rows derive from the same fine step', () => {
  assert.deepEqual(deriveGrid(canvas, grid), { ...grid, column: 110, pitch: 150, rows: 46 });
  assert.throws(() => deriveGrid({ ...canvas, width: 1910 }, grid), /whole fine-grid steps/);
});

test('a widescreen aperture keeps its exact ratio inside a rectangular grid cell', () => {
  const frame = frameAperture({ x: 80, y: 80, w: 1760, h: 700 }, { aspect: 2.39, align: 'center', anchor: 'top' });
  assert.equal(frame.w / frame.h, 2.39);
  assert.equal(frame.y, 80);
  assert.ok(Math.abs(frame.x + frame.w / 2 - 960) < 1e-8);
});

test('picture crop keeps the focal point centered until the source edge is reached', () => {
  const asset = { width: 900, height: 300 };
  const aperture = { x: 80, y: 80, w: 240, h: 240 };
  assert.deepEqual(focalCrop(asset, aperture, [0.5, 0.5]), { x: 300, y: 0, w: 300, h: 300 });
  assert.deepEqual(focalCrop(asset, aperture, [0.95, 0.5]), { x: 600, y: 0, w: 300, h: 300 });
});

test('neutral palette endpoints and WCAG contrast are stable', () => {
  assert.equal(toHex([0, 0, 0]), '#000000');
  assert.equal(toHex([1, 0, 0]), '#ffffff');
  assert.equal(contrast('#000000', '#ffffff'), 21);
  assert.equal(contrast('#ffffff', '#ffffff'), 1);
});


test('contain keeps the layer aperture anchored and places the full asymmetric source within it', () => {
  const aperture = frameAperture({ x: 200, y: 100, w: 900, h: 600 }, { aspect: 1, align: 'right', anchor: 'bottom' });
  const placed = placeImage({ width: 210, height: 300 }, aperture, [1, 1], 'contain');
  assert.deepEqual(placed.target, { x: 680, y: 100, w: 420, h: 600 });
  assert.deepEqual(placed.source, { x: 0, y: 0, w: 210, h: 300 });
});

test('portrait formats derive whole native grids with accurate paper ratios', () => {
  const a4 = paperSizes.a4;
  const letter = paperSizes.letter;
  assert.equal(a4.canvas.width / a4.canvas.height, 210 / 297);
  assert.equal(letter.canvas.width / letter.canvas.height, 8.5 / 11);
  assert.equal(deriveGrid(a4.canvas, a4.grid).column, 258);
  assert.equal(deriveGrid(letter.canvas, letter.grid).column, 270);
  assert.deepEqual(layoutStage({ paper: 'a4' }, canvas, grid), { x: 0, y: 0, w: 210, h: 297 });
  assert.deepEqual(layoutStage({ paper: 'letter' }, canvas, grid), { x: 0, y: 0, w: 255, h: 330 });
  assert.deepEqual(layoutStage({}, canvas, grid), { x: 0, y: 0, w: 192, h: 108 });
});
