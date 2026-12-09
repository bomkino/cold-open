const utf8 = new TextEncoder();
const maxUint32 = 0xffffffff;
const utf8Flag = 0x0800;
const dosDate = 0x0021; // 1980-01-01, the first DOS date.
const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
    for (let bit = 0; bit < 8; bit++) {
        value = (value & 1) === 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }
    return value;
});
function crc32(bytes) {
    let crc = maxUint32;
    for (const byte of bytes)
        crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 0xff];
    return (crc ^ maxUint32) >>> 0;
}
/** Write a deterministic ZIP archive using the store method. */
export function storeZip(entries) {
    let localSize = 0;
    let directorySize = 0;
    const files = Array.from(entries, ([path, data]) => {
        const name = utf8.encode(path);
        const bytes = typeof data === 'string' ? utf8.encode(data) : data;
        if (name.length === 0 || name.length > 0xffff)
            throw new RangeError('Invalid ZIP entry name length.');
        const offset = localSize;
        localSize += 30 + name.length + bytes.length;
        directorySize += 46 + name.length;
        return { name, bytes, offset };
    });
    const archiveSize = localSize + directorySize + 22;
    if (files.length >= 0xffff || archiveSize >= maxUint32) {
        throw new RangeError('PPTX exceeds the size of a standard ZIP archive.');
    }
    const archive = new Uint8Array(archiveSize);
    const view = new DataView(archive.buffer);
    const u16 = (offset, value) => view.setUint16(offset, value, true);
    const u32 = (offset, value) => view.setUint32(offset, value, true);
    let directory = localSize;
    for (const { name, bytes, offset } of files) {
        const crc = crc32(bytes);
        u32(offset, 0x04034b50);
        u16(offset + 4, 20);
        u16(offset + 6, utf8Flag);
        u16(offset + 12, dosDate);
        u32(offset + 14, crc);
        u32(offset + 18, bytes.length);
        u32(offset + 22, bytes.length);
        u16(offset + 26, name.length);
        archive.set(name, offset + 30);
        archive.set(bytes, offset + 30 + name.length);
        u32(directory, 0x02014b50);
        u16(directory + 4, 20);
        u16(directory + 6, 20);
        u16(directory + 8, utf8Flag);
        u16(directory + 14, dosDate);
        u32(directory + 16, crc);
        u32(directory + 20, bytes.length);
        u32(directory + 24, bytes.length);
        u16(directory + 28, name.length);
        u32(directory + 42, offset);
        archive.set(name, directory + 46);
        directory += 46 + name.length;
    }
    u32(directory, 0x06054b50);
    u16(directory + 8, files.length);
    u16(directory + 10, files.length);
    u32(directory + 12, directorySize);
    u32(directory + 16, localSize);
    return archive;
}
