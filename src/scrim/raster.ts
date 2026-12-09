export interface Raster {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8Array | Uint8ClampedArray;
}

export function rasterLength(width: number, height: number): number {
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1 || width * height > 16_777_216) {
    throw new RangeError('Use positive integer raster dimensions totaling at most 16,777,216 pixels.');
  }
  return 4 * width * height;
}

export function checkRaster(raster: Raster): void {
  if (raster.data.length !== rasterLength(raster.width, raster.height)) {
    throw new RangeError('RGBA data length does not match the dimensions.');
  }
}

export function clamp(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function unit(value: number, name: string): number {
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    throw new RangeError(`${name} must be between 0 and 1.`);
  }
  return value;
}

export function smoothstep(value: number): number {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
}

export function pixelNoise(x: number, y: number, seed: number): number {
  let hash = Math.imul(x ^ seed, 0x9e3779b1) ^ Math.imul(y ^ (seed >>> 1), 0x85ebca77);
  hash = Math.imul(hash ^ (hash >>> 16), 0x7feb352d);
  hash = Math.imul(hash ^ (hash >>> 15), 0x846ca68b);
  return ((hash ^ (hash >>> 16)) >>> 0) / 0x1_0000_0000;
}

export function integerSeed(seed: number): number {
  if (!Number.isSafeInteger(seed)) throw new RangeError('Use a safe integer seed.');
  return (seed | 0) ^ Math.imul(Math.floor(seed / 0x1_0000_0000), 0xc2b2ae35);
}

// A dispersed 8 × 8 rank matrix. Values are centered within each threshold interval.
const bayerRanks = new Uint8Array([
  0, 48, 12, 60, 3, 51, 15, 63,
  32, 16, 44, 28, 35, 19, 47, 31,
  8, 56, 4, 52, 11, 59, 7, 55,
  40, 24, 36, 20, 43, 27, 39, 23,
  2, 50, 14, 62, 1, 49, 13, 61,
  34, 18, 46, 30, 33, 17, 45, 29,
  10, 58, 6, 54, 9, 57, 5, 53,
  42, 26, 38, 22, 41, 25, 37, 21,
]);

export function ditherRank(x: number, y: number): number {
  return bayerRanks[((y & 7) << 3) + (x & 7)];
}

export function byte(value: number, threshold = 0.5): number {
  return Math.max(0, Math.min(255, Math.floor(value + threshold)));
}
