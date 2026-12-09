export function imageSize(data, extension) {
  if (extension === '.png') return [data.readUInt32BE(16), data.readUInt32BE(20)];
  if (extension === '.webp') {
    switch (data.toString('ascii', 12, 16)) {
      case 'VP8X': return [1 + data.readUIntLE(24, 3), 1 + data.readUIntLE(27, 3)];
      case 'VP8L': {
        const packed = data.readUInt32LE(21);
        return [1 + (packed & 16383), 1 + ((packed >>> 14) & 16383)];
      }
      case 'VP8 ': return [data.readUInt16LE(26) & 16383, data.readUInt16LE(28) & 16383];
      default: throw new Error('Unsupported WebP image.');
    }
  }
  if (data.length < 2 || data.readUInt16BE(0) !== 0xffd8) throw new Error('Invalid JPEG header.');
  let cursor = 2;
  while (cursor + 9 < data.length) {
    const marker = data[cursor + 1];
    const length = data.readUInt16BE(cursor + 2);
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return [data.readUInt16BE(cursor + 7), data.readUInt16BE(cursor + 5)];
    }
    if (length < 2) break;
    cursor += 2 + length;
  }
  throw new Error('Could not determine JPEG size.');
}
