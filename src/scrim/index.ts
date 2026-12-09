import { hexToRgb, labToSrgb, srgbToLab } from '../color/index.ts';
import type { Lab } from '../color/index.ts';
import { encodePng } from './png.ts';
import { byte, checkRaster, clamp, ditherRank, integerSeed, pixelNoise, rasterLength, smoothstep, unit } from './raster.ts';
import type { Raster } from './raster.ts';

export { encodePng } from './png.ts';
export type { PngOptions } from './png.ts';
export type { Raster } from './raster.ts';

export const scrimStyles = ['bottom', 'side', 'corner', 'radial', 'duotone'] as const;
export type ScrimStyle = typeof scrimStyles[number];
export type Corner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

export interface ScrimStop {
  readonly at: number;
  readonly color: string;
  readonly opacity: number;
}

export interface ScrimOptions {
  readonly width: number;
  readonly height: number;
  readonly style: ScrimStyle;
  readonly color?: string;
  readonly endColor?: string;
  readonly strength?: number;
  readonly coverage?: number;
  readonly grain?: number;
  readonly seed?: number;
  readonly edge?: 'left' | 'right';
  readonly corner?: Corner;
  readonly stops?: readonly ScrimStop[];
  readonly dither?: boolean;
}

const rampSteps = 4096;
const corners = ['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const;

function defaultStops(options: ScrimOptions): ScrimStop[] {
  const color = options.color ?? '#000000';
  if (options.style === 'duotone') {
    return [
      { at: 0, color, opacity: 1 },
      { at: 1, color: options.endColor ?? '#f4e4cd', opacity: 1 },
    ];
  }
  return [
    { at: 0, color: options.endColor ?? color, opacity: 0 },
    { at: 0.84, color, opacity: 1 },
    { at: 1, color, opacity: 1 },
  ];
}

function rampFor(options: ScrimOptions, strength: number): Float32Array {
  const stops = options.stops ?? defaultStops(options);
  if (stops.length < 2 || stops[0].at !== 0 || stops.at(-1)?.at !== 1) {
    throw new RangeError('Scrim stops must start at 0 and end at 1.');
  }
  const parsed = stops.map((stop, index) => {
    const at = unit(stop.at, 'Stop position');
    if (index > 0 && at <= stops[index - 1].at) {
      throw new RangeError('Scrim stop positions must increase.');
    }
    return { at, lab: srgbToLab(hexToRgb(stop.color)), opacity: unit(stop.opacity, 'Stop opacity') };
  });
  const ramp = new Float32Array((rampSteps + 1) * 4);
  let stop = 0;
  for (let step = 0; step <= rampSteps; step++) {
    const value = step / rampSteps;
    while (value > parsed[stop + 1].at) stop++;
    const { at, lab, opacity } = parsed[stop];
    const next = parsed[stop + 1];
    const t = smoothstep((value - at) / (next.at - at));
    const mixed: Lab = [
      lab[0] + t * (next.lab[0] - lab[0]),
      lab[1] + t * (next.lab[1] - lab[1]),
      lab[2] + t * (next.lab[2] - lab[2]),
    ];
    const rgb = labToSrgb(mixed);
    const offset = step * 4;
    for (let channel = 0; channel < 3; channel++) ramp[offset + channel] = rgb[channel] * 255;
    ramp[offset + 3] = (opacity + t * (next.opacity - opacity)) * strength;
  }
  return ramp;
}

function positionFor(options: ScrimOptions, coverage: number): (x: number, y: number) => number {
  const falloff = (distance: number) => coverage === 0 ? 0 : clamp(1 - distance / coverage);
  switch (options.style) {
    case 'bottom':
      return (_x, y) => falloff(1 - y);
    case 'side':
      return (x) => falloff(options.edge === 'right' ? 1 - x : x);
    case 'corner': {
      const corner = options.corner ?? 'bottom-left';
      return (x, y) => falloff(Math.hypot(corner.endsWith('right') ? 1 - x : x, corner.startsWith('bottom') ? 1 - y : y));
    }
    case 'radial':
      return (x, y) => falloff(1 - Math.hypot(x - 0.5, y - 0.5) * Math.SQRT2);
    case 'duotone':
      return (x, y) => 0.76 * x + 0.24 * (1 - y);
  }
}

function sourceLightness(data: Raster['data'], offset: number): number {
  return clamp(srgbToLab([data[offset] / 255, data[offset + 1] / 255, data[offset + 2] / 255])[0]);
}

export function renderScrim(options: ScrimOptions, source?: Raster): Raster {
  const { width, height, style, dither = true } = options;
  const length = rasterLength(width, height);
  if (!scrimStyles.includes(style)) throw new RangeError('Unknown scrim style.');
  if (options.edge && options.edge !== 'left' && options.edge !== 'right') throw new RangeError('Unknown scrim edge.');
  if (options.corner && !corners.includes(options.corner)) throw new RangeError('Unknown scrim corner.');
  if (source) {
    checkRaster(source);
    if (source.width !== width || source.height !== height) throw new RangeError('Source and scrim dimensions differ.');
  }
  const strength = unit(options.strength ?? 0.82, 'Strength');
  const coverage = unit(options.coverage ?? 0.62, 'Coverage');
  const grain = unit(options.grain ?? 0, 'Grain');
  const seed = integerSeed(options.seed ?? 0);
  const ramp = rampFor(options, strength);
  const positionAt = positionFor(options, coverage);
  const data = new Uint8Array(length);
  const fromPicture = source && style === 'duotone';
  for (let y = 0; y < height; y++) {
    const py = height === 1 ? 0.5 : y / (height - 1);
    for (let x = 0; x < width; x++) {
      const px = width === 1 ? 0.5 : x / (width - 1);
      const offset = (y * width + x) * 4;
      const position = fromPicture ? sourceLightness(source.data, offset) : positionAt(px, py);
      const rampOffset = Math.round(position * rampSteps) * 4;
      const foregroundAlpha = ramp[rampOffset + 3];
      const threshold = dither ? (ditherRank(x, y) + 0.5) / 64 : 0.5;
      const texture = grain > 0 ? (pixelNoise(x, y, seed) - 0.5) * 16 * grain : 0;
      const backgroundAlpha = source ? source.data[offset + 3] / 255 * (1 - foregroundAlpha) : 0;
      const alpha = foregroundAlpha + backgroundAlpha;
      for (let channel = 0; channel < 3; channel++) {
        const foreground = Math.max(0, Math.min(255, ramp[rampOffset + channel] + texture));
        const blended = source && alpha > 0
          ? (foreground * foregroundAlpha + source.data[offset + channel] * backgroundAlpha) / alpha
          : foreground;
        data[offset + channel] = byte(blended, threshold);
      }
      data[offset + 3] = byte(alpha * 255, threshold);
    }
  }
  return { width, height, data };
}

export function exportScrimPng(options: ScrimOptions, source?: Raster): Uint8Array<ArrayBuffer> {
  return encodePng(renderScrim(options, source));
}

export interface ScrimSampleOptions {
  /** Sample center and radius are normalized to the picture dimensions. */
  readonly x?: number;
  readonly y?: number;
  readonly radius?: number;
}

export function sampleScrimColor(source: Raster, options: ScrimSampleOptions = {}): string {
  checkRaster(source);
  const x = unit(options.x ?? 0.5, 'Sample x');
  const y = unit(options.y ?? 0.5, 'Sample y');
  const radius = unit(options.radius ?? 0.018, 'Sample radius');
  const centerX = Math.round(x * (source.width - 1));
  const centerY = Math.round(y * (source.height - 1));
  const rx = Math.floor(radius * source.width);
  const ry = Math.floor(radius * source.height);
  let total = 0;
  let l = 0;
  let a = 0;
  let b = 0;
  for (let py = Math.max(0, centerY - ry); py <= Math.min(source.height - 1, centerY + ry); py++) {
    for (let px = Math.max(0, centerX - rx); px <= Math.min(source.width - 1, centerX + rx); px++) {
      const offset = (py * source.width + px) * 4;
      const alpha = source.data[offset + 3] / 255;
      if (alpha === 0) continue;
      const lab = srgbToLab([source.data[offset] / 255, source.data[offset + 1] / 255, source.data[offset + 2] / 255]);
      l += lab[0] * alpha;
      a += lab[1] * alpha;
      b += lab[2] * alpha;
      total += alpha;
    }
  }
  if (total === 0) throw new RangeError('Choose a sample area with visible pixels.');
  const rgb = labToSrgb([l / total, a / total, b / total]);
  return `#${rgb.map((value) => byte(value * 255).toString(16).padStart(2, '0')).join('')}`;
}
