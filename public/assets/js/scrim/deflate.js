// RFC 1950 zlib wrapper and RFC 1951 fixed-Huffman DEFLATE block.
const lengthBases = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const lengthExtra = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const distanceBases = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
function reverseBits(value, width) {
    let result = 0;
    for (let bit = 0; bit < width; bit++) {
        result = (result << 1) | ((value >>> bit) & 1);
    }
    return result;
}
const fixed = Array.from({ length: 288 }, (_, symbol) => {
    if (symbol < 144)
        return { bits: reverseBits(0x30 + symbol, 8), width: 8 };
    if (symbol < 256)
        return { bits: reverseBits(0x190 + symbol - 144, 9), width: 9 };
    if (symbol < 280)
        return { bits: reverseBits(symbol - 256, 7), width: 7 };
    return { bits: reverseBits(0xc0 + symbol - 280, 8), width: 8 };
});
const lengthCodes = new Uint8Array(259);
for (let index = 0; index < lengthBases.length; index++) {
    lengthCodes.fill(index, lengthBases[index], lengthBases[index + 1]);
}
const distanceCodes = new Uint8Array(32769);
for (let index = 0; index < distanceBases.length; index++) {
    distanceCodes.fill(index, distanceBases[index], distanceBases[index + 1]);
}
const distanceBits = distanceBases.map((_, index) => reverseBits(index, 5));
function adler32(input) {
    let a = 1;
    let b = 0;
    for (let offset = 0; offset < input.length; offset += 5552) {
        const end = Math.min(input.length, offset + 5552);
        for (let i = offset; i < end; i++) {
            a += input[i];
            b += a;
        }
        a %= 65521;
        b %= 65521;
    }
    return (b << 16) | a;
}
export function deflate(input) {
    const result = new Uint8Array(Math.ceil(input.length * 9 / 8) + 8);
    result.set([0x78, 0x01]);
    let offset = 2;
    let pending = 0;
    let bitCount = 0;
    const writeBits = (value, width) => {
        pending |= value << bitCount;
        bitCount += width;
        while (bitCount >= 8) {
            result[offset++] = pending & 255;
            pending >>>= 8;
            bitCount -= 8;
        }
    };
    const writeSymbol = (symbol) => {
        const { bits, width } = fixed[symbol];
        writeBits(bits, width);
    };
    writeBits(0b011, 3);
    const recent = new Int32Array(65536).fill(-1);
    const end = input.length - 2;
    const hashAt = (index) => (Math.imul(input[index], 0x1e35a7bd) ^ Math.imul(input[index + 1], 0x9e3779b1) ^ Math.imul(input[index + 2], 0x85ebca77)) >>> 16;
    let index = 0;
    while (index < end) {
        const hash = hashAt(index);
        const previous = recent[hash];
        recent[hash] = index;
        const distance = index - previous;
        let length = 0;
        if (previous >= 0 && distance <= 32768) {
            const limit = Math.min(258, input.length - index);
            while (length < limit && input[previous + length] === input[index + length])
                length++;
        }
        if (length < 3) {
            writeSymbol(input[index++]);
            continue;
        }
        const lengthCode = lengthCodes[length];
        writeSymbol(257 + lengthCode);
        writeBits(length - lengthBases[lengthCode], lengthExtra[lengthCode]);
        const distanceCode = distanceCodes[distance];
        writeBits(distanceBits[distanceCode], 5);
        writeBits(distance - distanceBases[distanceCode], Math.max(0, (distanceCode >>> 1) - 1));
        for (let next = index + 1; next < Math.min(index + length, end); next++) {
            recent[hashAt(next)] = next;
        }
        index += length;
    }
    while (index < input.length)
        writeSymbol(input[index++]);
    writeSymbol(256);
    if (bitCount > 0)
        result[offset++] = pending;
    new DataView(result.buffer).setUint32(offset, adler32(input));
    return result.subarray(0, offset + 4);
}
