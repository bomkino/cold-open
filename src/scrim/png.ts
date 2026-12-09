import { deflate } from './deflate.ts';
import { checkRaster } from './raster.ts';
import type { Raster } from './raster.ts';

const signature = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
const crcTable = new Uint32Array(256);
for (let index = 0; index < crcTable.length; index++) {
  let value = index;
  for (let bit = 0; bit < 8; bit++) {
    value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
  }
  crcTable[index] = value;
}

function chunk(name: string, bytes: Uint8Array): Uint8Array {
  const result = new Uint8Array(bytes.length + 12);
  const view = new DataView(result.buffer);
  view.setUint32(0, bytes.length);
  for (let i = 0; i < 4; i++) result[i + 4] = name.charCodeAt(i);
  result.set(bytes, 8);
  let crc = 0xffff_ffff;
  for (let i = 4; i < result.length - 4; i++) {
    crc = (crc >>> 8) ^ crcTable[(crc ^ result[i]) & 255];
  }
  view.setUint32(result.length - 4, crc ^ 0xffff_ffff);
  return result;
}

function paeth(left: number, above: number, corner: number): number {
  const estimate = left + above - corner;
  const leftDistance = Math.abs(estimate - left);
  const aboveDistance = Math.abs(estimate - above);
  const cornerDistance = Math.abs(estimate - corner);
  if (leftDistance <= aboveDistance && leftDistance <= cornerDistance) return left;
  return aboveDistance <= cornerDistance ? above : corner;
}

function filteredRows(raster: Raster, channels: 3 | 4): Uint8Array {
  const stride = raster.width * channels;
  const result = new Uint8Array((stride + 1) * raster.height);
  const scratch = Array.from({ length: 5 }, () => new Uint8Array(stride));
  const costs = new Uint32Array(5);
  for (let y = 0; y < raster.height; y++) {
    costs.fill(0);
    for (let x = 0; x < raster.width; x++) {
      for (let channel = 0; channel < channels; channel++) {
        const src = (y * raster.width + x) * 4 + channel;
        const value = raster.data[src];
        const left = x > 0 ? raster.data[src - 4] : 0;
        const above = y > 0 ? raster.data[src - raster.width * 4] : 0;
        const corner = x > 0 && y > 0 ? raster.data[src - raster.width * 4 - 4] : 0;
        const dest = x * channels + channel;
        scratch[0][dest] = value;
        scratch[1][dest] = value - left;
        scratch[2][dest] = value - above;
        scratch[3][dest] = value - ((left + above) >>> 1);
        scratch[4][dest] = value - paeth(left, above, corner);
        for (let mode = 0; mode < scratch.length; mode++) {
          const residual = scratch[mode][dest];
          costs[mode] += Math.min(residual, 256 - residual);
        }
      }
    }
    let best = 0;
    for (let mode = 1; mode < costs.length; mode++) {
      if (costs[mode] < costs[best]) best = mode;
    }
    const start = y * (stride + 1);
    result[start] = best;
    result.set(scratch[best], start + 1);
  }
  return result;
}

export interface PngOptions {
  /** Supply a zlib encoder for build-time assets. The default is a built-in fixed-Huffman encoder. */
  compress?: (input: Uint8Array) => Uint8Array;
}

export function encodePng(raster: Raster, options: PngOptions = {}): Uint8Array<ArrayBuffer> {
  checkRaster(raster);
  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, raster.width);
  view.setUint32(4, raster.height);
  header[8] = 8;
  let channels: 3 | 4 = 3;
  for (let pixel = 3; pixel < raster.data.length; pixel += 4) {
    if (raster.data[pixel] !== 255) {
      channels = 4;
      break;
    }
  }
  header[9] = channels === 3 ? 2 : 6;
  const filtered = filteredRows(raster, channels);
  const chunks = [
    signature,
    chunk('IHDR', header),
    chunk('sRGB', new Uint8Array([0])),
    chunk('IDAT', (options.compress ?? deflate)(filtered)),
    chunk('IEND', new Uint8Array()),
  ];
  const output = new Uint8Array(chunks.reduce((size, current) => size + current.length, 0));
  let offset = 0;
  for (const bytes of chunks) {
    output.set(bytes, offset);
    offset += bytes.length;
  }
  return output;
}
