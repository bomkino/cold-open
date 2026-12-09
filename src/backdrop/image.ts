import { hexToRgb, labToSrgb, srgbToLab } from '../color/index.ts';
import type { Lab } from '../color/index.ts';
import { clamp, ditherRank, integerSeed, pixelNoise, rasterLength, smoothstep, unit } from '../scrim/raster.ts';
import type { Raster } from '../scrim/raster.ts';
import { backdropLooks, lookFor } from './looks.ts';
import type { BackdropLook } from './looks.ts';

export interface BackdropOptions {
  readonly width: number;
  readonly height: number;
  readonly look: BackdropLook;
  /** Six-digit sRGB hex stops for shadows, middle tones, and highlights. */
  readonly colors: readonly [string, string, string];
  readonly seed?: number;
  readonly grain?: number;
}

export interface BackdropImage {
  readonly width: number;
  readonly height: number;
  readonly field: Uint16Array<ArrayBuffer>;
  readonly palette: Uint16Array<ArrayBuffer>;
}

export const paletteWidth = 256;
export const paletteHeight = 16;
const toneMax = paletteWidth * paletteHeight - 1;
const paletteMid = 0.55;
const baseGrain: Record<BackdropLook, number> = {
  grain: 0.72, paper: 0.25, 'light-leak': 0.26, 'gradient-mesh': 0.16, halftone: 0.16,
  scanlines: 0.18, 'film-base': 0.56, horizon: 0.23, mist: 0.22, water: 0.25, prism: 0.18, 'contact-print': 0.40,
};

function buildPalette(colors: BackdropOptions['colors']): Uint16Array<ArrayBuffer> {
  if (colors.length !== 3) throw new RangeError('A backdrop needs three hex colors.');
  const [dark, mid, light] = colors.map((color) => srgbToLab(hexToRgb(color)));
  const result = new Uint16Array((toneMax + 1) * 4);
  for (let tone = 0; tone <= toneMax; tone++) {
    const t = tone / toneMax;
    const left = t <= paletteMid ? dark : mid;
    const right = t <= paletteMid ? mid : light;
    const u = t <= paletteMid ? t / paletteMid : (t - paletteMid) / (1 - paletteMid);
    const mixed: Lab = [
      left[0] + u * (right[0] - left[0]),
      left[1] + u * (right[1] - left[1]),
      left[2] + u * (right[2] - left[2]),
    ];
    const rgb = labToSrgb(mixed);
    for (let channel = 0; channel < 3; channel++) {
      result[tone * 4 + channel] = Math.round(rgb[channel] * 255 * 64);
    }
  }
  return result;
}

export function buildBackdrop(options: BackdropOptions): BackdropImage {
  const { width, height, look } = options;
  const pixels = rasterLength(width, height) / 4;
  if (!backdropLooks.includes(look)) throw new RangeError('Unknown backdrop look.');
  const seed = integerSeed(options.seed ?? 0);
  const grain = unit(options.grain ?? baseGrain[look], 'Grain');
  const palette = buildPalette(options.colors);
  const lookAt = lookFor(look, seed, width, height);
  const field = new Uint16Array(pixels);
  for (let y = 0; y < height; y++) {
    const py = (y + 0.5) / height;
    for (let x = 0; x < width; x++) {
      const px = (x + 0.5) / width;
      const radial = smoothstep(((2 * px - 1) ** 2 + (2 * py - 1) ** 2) * 0.53);
      const value = clamp(lookAt({ x: px, y: py, radial }));
      const texture = grain > 0 ? (pixelNoise(x, y, seed + 111) - 0.5) * 0.20 * grain * (0.55 + 1.8 * value * (1 - value)) : 0;
      field[y * width + x] = Math.round(clamp(value + texture) * toneMax);
    }
  }
  return { width, height, field, palette };
}

export function colorBackdrop(image: BackdropImage): Raster {
  const { width, height, field, palette } = image;
  const data = new Uint8Array(field.length * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pixel = y * width + x;
      const tone = field[pixel] * 4;
      const rank = ditherRank(x, y);
      for (let channel = 0; channel < 3; channel++) {
        data[pixel * 4 + channel] = (palette[tone + channel] + rank) >>> 6;
      }
      data[pixel * 4 + 3] = 255;
    }
  }
  return { width, height, data };
}
