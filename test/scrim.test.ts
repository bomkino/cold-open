import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { inflateSync } from 'node:zlib';
import { hexToRgb, labToSrgb, srgbToLab } from '../src/color/index.ts';
import { encodePng, exportScrimPng, renderScrim, sampleScrimColor, scrimStyles } from '../src/scrim/index.ts';
import type { Raster, ScrimOptions } from '../src/scrim/index.ts';

function solid(width: number, height: number, rgba: [number, number, number, number]): Raster {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let index = 0; index < data.length; index += 4) data.set(rgba, index);
  return { width, height, data };
}

function pixel(raster: Raster, x: number, y: number): number[] {
  const offset = (y * raster.width + x) * 4;
  return [...raster.data.subarray(offset, offset + 4)];
}

const base = { width: 65, height: 41, color: '#000000', strength: 0.8, coverage: 0.51, dither: false };

test('scrim geometry places strength at the selected edge, corner or vignette perimeter', () => {
  const bottom = renderScrim({ ...base, style: 'bottom' });
  const left = renderScrim({ ...base, style: 'side' });
  const right = renderScrim({ ...base, style: 'side', edge: 'right' });
  const corner = renderScrim({ ...base, style: 'corner', corner: 'top-right' });
  const radial = renderScrim({ ...base, style: 'radial' });
  assert.equal(pixel(bottom, 19, 40)[3], 204);
  assert.equal(pixel(bottom, 19, 0)[3], 0);
  assert.equal(pixel(left, 0, 13)[3], 204);
  assert.equal(pixel(right, 64, 13)[3], 204);
  assert.equal(pixel(right, 0, 13)[3], 0);
  assert.equal(pixel(left, 17, 13)[3], pixel(right, 47, 13)[3]);
  assert.equal(pixel(corner, 64, 0)[3], 204);
  assert.equal(pixel(corner, 0, 0)[3], 0);
  assert.equal(pixel(corner, 64, 40)[3], 0);
  assert.equal(pixel(radial, 32, 20)[3], 0);
  assert.equal(pixel(radial, 0, 0)[3], 204);
  assert.equal(pixel(radial, 64, 40)[3], 204);
});

test('custom stops ease between positions and interpolate colors in OKLab', () => {
  const red = srgbToLab(hexToRgb('#cc4185'));
  const blue = srgbToLab(hexToRgb('#2883c9'));
  const midway = labToSrgb([(red[0] + blue[0]) / 2, (red[1] + blue[1]) / 2, (red[2] + blue[2]) / 2]);
  const settings: ScrimOptions = {
    width: 9, height: 1, style: 'side', coverage: 1, edge: 'right', dither: false, strength: 1,
    stops: [{ at: 0, color: '#cc4185', opacity: 0 }, { at: 1, color: '#2883c9', opacity: 1 }],
  };
  const raster = renderScrim(settings);
  assert.deepEqual(pixel(raster, 4, 0), [...midway.map((value) => Math.round(value * 255)), 128]);
  assert.ok(pixel(raster, 1, 0)[3] < 0.125 * 255);
  assert.ok(pixel(raster, 7, 0)[3] > 0.875 * 255);
  const tight = renderScrim({ ...settings, stops: [
    { at: 0, color: '#000000', opacity: 0 },
    { at: 0.000001, color: '#222222', opacity: 0.1 },
    { at: 0.000002, color: '#333333', opacity: 0.2 },
    { at: 0.000003, color: '#444444', opacity: 0.3 },
    { at: 1, color: '#ffffff', opacity: 1 },
  ] });
  assert.deepEqual(pixel(tight, 8, 0), [255, 255, 255, 255]);
});

test('source-over composition handles translucent input and leaves source data alone', () => {
  const source = solid(3, 3, [100, 200, 240, 128]);
  const settings = { ...base, width: 3, height: 3, style: 'bottom', strength: 0.5 } as const;
  const result = renderScrim(settings, source);
  assert.deepEqual(pixel(result, 1, 0), [100, 200, 240, 128]);
  assert.deepEqual(pixel(result, 1, 2), [33, 67, 80, 192]);
  assert.deepEqual(pixel(source, 1, 2), [100, 200, 240, 128]);
  assert.deepEqual(pixel(renderScrim(settings), 1, 2), [0, 0, 0, 128]);
});

test('duotone uses picture lightness, and picture color sampling ignores transparent pixels', () => {
  const source = { width: 4, height: 1, data: new Uint8Array([255, 255, 255, 255, 0, 0, 0, 255, 211, 17, 83, 255, 82, 51, 220, 0]) };
  const options = { ...base, width: 4, height: 1, style: 'duotone', color: '#19465a', endColor: '#ffd68a', strength: 1 } as const;
  const result = renderScrim(options, source);
  assert.deepEqual(pixel(result, 0, 0), [255, 214, 138, 255]);
  assert.deepEqual(pixel(result, 1, 0), [25, 70, 90, 255]);
  assert.equal(sampleScrimColor(source, { x: 2 / 3, radius: 0.25 }), sampleScrimColor({
    width: 2, height: 1, data: source.data.subarray(4, 12),
  }, { radius: 1 }));
  assert.equal(sampleScrimColor(source, { x: 2 / 3, radius: 0 }), '#d31153');
  assert.throws(() => sampleScrimColor(source, { x: 1, radius: 0 }), /visible pixels/);
  assert.deepEqual(renderScrim(options), renderScrim(options));
});

test('seeded grain is repeatable for all five scrims', () => {
  for (const style of scrimStyles) {
    const options = { ...base, style, color: '#283240', grain: 0.6, seed: 12 };
    const raster = renderScrim(options);
    assert.deepEqual(raster, renderScrim(options));
    assert.notDeepEqual(raster.data, renderScrim({ ...options, seed: 18 }).data);
    assert.notDeepEqual(raster.data, renderScrim({ ...options, grain: 0 }).data);
  }
});

test('ordered dither distributes adjacent shades on a shallow 1024-step ramp', () => {
  const width = 1024;
  const height = 16;
  const source = solid(width, height, [17, 17, 17, 255]);
  const options = { width, height, style: 'side', edge: 'right', coverage: 1, color: '#ffffff', strength: 0.07 } as const;
  const dithered = renderScrim(options, source);
  const rounded = renderScrim({ ...options, dither: false }, source);
  const histogram = (raster: Raster) => {
    const counts = new Map<number, number>();
    for (let offset = 0; offset < raster.data.length; offset += 4) {
      const shade = raster.data[offset];
      counts.set(shade, (counts.get(shade) ?? 0) + 1);
      assert.equal(raster.data[offset + 3], 255);
    }
    return counts;
  };
  assert.deepEqual([...histogram(dithered).keys()].sort((a, b) => a - b), Array.from({ length: 18 }, (_, n) => 17 + n));
  assert.notDeepEqual(histogram(dithered), histogram(rounded));
  const localMeans = (raster: Raster) => {
    const means = new Set<number>();
    for (let x = 0; x < 856; x += 8) {
      let sum = 0;
      for (let dy = 0; dy < 8; dy++) {
        for (let dx = 0; dx < 8; dx++) sum += raster.data[(dy * width + x + dx) * 4];
      }
      means.add(sum / 64);
    }
    return means;
  };
  assert.ok(localMeans(dithered).size > localMeans(rounded).size * 2);
});

test('raster and scrim validation rejects mismatches and invalid controls', () => {
  assert.throws(() => renderScrim({ ...base, width: 0, style: 'bottom' }), /dimensions/);
  assert.throws(() => renderScrim({ ...base, style: 'bottom', grain: 1.01 }), /Grain/);
  assert.throws(() => renderScrim({ ...base, style: 'bottom', color: '#000' }), /hex/);
  assert.throws(() => renderScrim({ ...base, style: 'bottom', stops: [{ at: 0, color: '#000000', opacity: 1 }] }), /stops/);
  assert.throws(() => renderScrim({ ...base, style: 'bottom' }, solid(1, 1, [0, 0, 0, 255])), /dimensions differ/);
  assert.throws(() => encodePng({ width: 3, height: 2, data: new Uint8Array(3) }), /data length/);
});

function decodePng(png: Uint8Array): Raster {
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  const width = view.getUint32(16);
  const height = view.getUint32(20);
  const channels = view.getUint8(25) === 6 ? 4 : 3;
  const compressed = [];
  let offset = 8;
  while (offset < png.length) {
    const length = view.getUint32(offset);
    const name = String.fromCharCode(...png.subarray(offset + 4, offset + 8));
    if (name === 'IDAT') compressed.push(png.subarray(offset + 8, offset + 8 + length));
    offset += 12 + length;
  }
  const scanlines = inflateSync(Buffer.concat(compressed));
  const rgb = new Uint8Array(width * height * channels);
  const result = new Uint8Array(width * height * 4);
  const stride = width * channels;
  for (let y = 0; y < height; y++) {
    const scanline = y * (stride + 1);
    for (let x = 0; x < stride; x++) {
      const at = y * stride + x;
      const left = x >= channels ? rgb[at - channels] : 0;
      const above = y > 0 ? rgb[at - stride] : 0;
      const diagonal = x >= channels && y > 0 ? rgb[at - stride - channels] : 0;
      const estimate = left + above - diagonal;
      const paeth = [left, above, diagonal].sort((a, b) => Math.abs(a - estimate) - Math.abs(b - estimate))[0];
      const predictor = [0, left, above, Math.floor((left + above) / 2), paeth][scanlines[scanline]];
      rgb[at] = scanlines[scanline + 1 + x] + predictor;
    }
  }
  for (let pixel = 0; pixel < width * height; pixel++) {
    result.set(rgb.subarray(pixel * channels, (pixel + 1) * channels), pixel * 4);
    if (channels === 3) result[pixel * 4 + 3] = 255;
  }
  return { width, height, data: result };
}

test('transparent and composited PNGs decode to the original pixel bytes', () => {
  const options = { ...base, style: 'radial', color: '#e7fcd1', endColor: '#442133', grain: 0.71, dither: true } as const;
  const source = solid(options.width, options.height, [106, 73, 24, 255]);
  for (const background of [undefined, source]) {
    const png = exportScrimPng(options, background);
    assert.deepEqual(decodePng(png), renderScrim(options, background));
  }
  const opaque = solid(109, 113, [255, 72, 128, 255]);
  assert.deepEqual(decodePng(encodePng(opaque)).data, new Uint8Array(opaque.data));
  const field = solid(343, 137, [0, 1, 2, 255]);
  let state = 53213;
  for (let offset = 0; offset < field.data.length; offset++) {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    field.data[offset] = state & 255;
  }
  assert.deepEqual(decodePng(encodePng(field)).data, new Uint8Array(field.data));
});

test('the overlay pack has 40 neutral HD assets with matching CC0 provenance and hashes', async () => {
  const library = new URL('../library/plates/', import.meta.url);
  const manifest = JSON.parse(await readFile(new URL('manifest.json', library), 'utf8'));
  assert.equal(manifest.overlays.length, 40);
  assert.equal(manifest.license, 'CC0-1.0');
  assert.equal(new Set(manifest.overlays.map(({ id }: { id: string }) => id)).size, 40);
  assert.equal(new Set(manifest.overlays.map(({ sha256 }: { sha256: string }) => sha256)).size, 40);
  let total = 0;
  for (const entry of manifest.overlays) {
    assert.equal(entry.source, 'src/scrim/index.ts');
    assert.equal(entry.license, 'CC0-1.0');
    assert.equal(entry.seed, entry.settings.seed);
    assert.ok(['#000000', '#ffffff'].includes(entry.settings.color));
    const bytes = await readFile(new URL(entry.file, library));
    assert.equal(entry.bytes, bytes.length);
    assert.equal(entry.sha256, createHash('sha256').update(bytes).digest('hex'));
    assert.equal(bytes.readUInt32BE(16), 1920);
    assert.equal(bytes.readUInt32BE(20), 1080);
    assert.equal(bytes[25], 6);
    total += bytes.length;
  }
  assert.equal(total, manifest.overlayBytes);
  assert.ok(total < 25_000_000);
});
