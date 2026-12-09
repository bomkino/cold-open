function invalid(label) {
    throw new Error(`Invalid or unsupported TrueType ${label}.`);
}
class Table {
    bytes;
    view;
    tag;
    constructor(bytes, tag) {
        this.bytes = bytes;
        this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        this.tag = tag;
    }
    get length() {
        return this.bytes.length;
    }
    need(offset, length) {
        if (offset < 0 || length < 0 || offset + length > this.length)
            invalid(this.tag);
    }
    u16(offset) {
        this.need(offset, 2);
        return this.view.getUint16(offset);
    }
    i16(offset) {
        this.need(offset, 2);
        return this.view.getInt16(offset);
    }
    u32(offset) {
        this.need(offset, 4);
        return this.view.getUint32(offset);
    }
    name(offset) {
        this.need(offset, 4);
        return String.fromCharCode(...this.bytes.subarray(offset, offset + 4));
    }
    slice(offset, length = this.length - offset, tag = this.tag) {
        this.need(offset, length);
        return new Table(this.bytes.subarray(offset, offset + length), tag);
    }
    offsets(start, count) {
        this.need(start, count * 2);
        return Array.from({ length: count }, (_, index) => this.u16(start + index * 2));
    }
}
function lowerBound(count, value, keyAt) {
    let lo = 0;
    let hi = count;
    while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (keyAt(mid) < value)
            lo = mid + 1;
        else
            hi = mid;
    }
    return lo;
}
function cmap4(cmap) {
    const table = cmap.slice(0, cmap.u16(2));
    const doubled = table.u16(6);
    if (!doubled || doubled % 2)
        invalid('cmap format 4 segment count');
    const count = doubled / 2;
    const ends = 14;
    const starts = ends + doubled + 2;
    const deltas = starts + doubled;
    const ranges = deltas + doubled;
    const glyphs = ranges + doubled;
    table.need(0, glyphs);
    let lastEnd = -1;
    for (let i = 0; i < count; i++) {
        const start = table.u16(starts + i * 2);
        const end = table.u16(ends + i * 2);
        const address = ranges + i * 2;
        const offset = table.u16(address);
        if (start <= lastEnd || end < start || (offset && (offset % 2 || address + offset < glyphs))) {
            invalid('cmap format 4 segment');
        }
        if (offset)
            table.need(address + offset, (end - start + 1) * 2);
        lastEnd = end;
    }
    if (lastEnd !== 0xffff)
        invalid('cmap format 4 sentinel');
    return (codePoint) => {
        if (codePoint >= 0xffff)
            return 0;
        const index = lowerBound(count, codePoint, (i) => table.u16(ends + i * 2)) * 2;
        const start = table.u16(starts + index);
        if (codePoint < start)
            return 0;
        const delta = table.i16(deltas + index);
        const address = ranges + index;
        const offset = table.u16(address);
        if (!offset)
            return (codePoint + delta) & 0xffff;
        const glyph = table.u16(address + offset + (codePoint - start) * 2);
        return glyph ? (glyph + delta) & 0xffff : 0;
    };
}
function cmap12(cmap, glyphCount) {
    const table = cmap.slice(0, cmap.u32(4));
    const count = table.u32(12);
    table.need(16, count * 12);
    let lastEnd = -1;
    for (let i = 0; i < count; i++) {
        const group = 16 + i * 12;
        const start = table.u32(group);
        const end = table.u32(group + 4);
        if (start <= lastEnd || end < start || end > 0x10ffff || table.u32(group + 8) + end - start >= glyphCount) {
            invalid('cmap format 12 group');
        }
        lastEnd = end;
    }
    return (codePoint) => {
        const index = lowerBound(count, codePoint, (i) => table.u32(20 + i * 12));
        if (index === count)
            return 0;
        const group = 16 + index * 12;
        const start = table.u32(group);
        return codePoint < start ? 0 : table.u32(group + 8) + codePoint - start;
    };
}
function glyphMap(cmap, glyphCount) {
    if (cmap.u16(0) !== 0)
        invalid('cmap version');
    const count = cmap.u16(2);
    cmap.need(4, count * 8);
    let best;
    for (let i = 0; i < count; i++) {
        const record = 4 + i * 8;
        const platform = cmap.u16(record);
        const encoding = cmap.u16(record + 2);
        if (platform !== 0 && (platform !== 3 || (encoding !== 1 && encoding !== 10)))
            continue;
        const table = cmap.slice(cmap.u32(record + 4));
        const format = table.u16(0);
        if (format !== 4 && format !== 12)
            continue;
        const priority = (format === 12 ? 2 : 0) + (platform === 3 ? 1 : 0);
        if (!best || priority > best.priority)
            best = { table, priority, format };
    }
    if (!best)
        invalid('cmap Unicode format (expected 4 or 12)');
    return best.format === 12 ? cmap12(best.table, glyphCount) : cmap4(best.table);
}
function coverage(table) {
    const format = table.u16(0);
    const count = table.u16(2);
    if (format === 1) {
        const glyphs = table.offsets(4, count);
        return (glyph) => {
            const index = lowerBound(count, glyph, (i) => glyphs[i]);
            return glyphs[index] === glyph ? index : -1;
        };
    }
    if (format !== 2)
        invalid('GPOS coverage format');
    table.need(4, count * 6);
    return (glyph) => {
        const index = lowerBound(count, glyph, (i) => table.u16(6 + i * 6));
        if (index === count)
            return -1;
        const range = 4 + index * 6;
        const start = table.u16(range);
        return glyph < start ? -1 : table.u16(range + 4) + glyph - start;
    };
}
function classDefinition(table) {
    const format = table.u16(0);
    if (format === 1) {
        const start = table.u16(2);
        const classes = table.offsets(6, table.u16(4));
        return (glyph) => classes[glyph - start] ?? 0;
    }
    if (format !== 2)
        invalid(`${table.tag} class format`);
    const count = table.u16(2);
    table.need(4, count * 6);
    return (glyph) => {
        const index = lowerBound(count, glyph, (i) => table.u16(6 + i * 6));
        if (index === count)
            return 0;
        const range = 4 + index * 6;
        return glyph < table.u16(range) ? 0 : table.u16(range + 4);
    };
}
function valueLayout(format) {
    if (format & 0xff00)
        invalid('GPOS value format');
    let width = 0;
    let advance;
    for (let bit = 1; bit <= 0x80; bit <<= 1) {
        if (!(format & bit))
            continue;
        if (bit === 4)
            advance = width;
        width += 2;
    }
    return { width, advance };
}
function pairPositioning(table) {
    const covered = coverage(table.slice(table.u16(2)));
    const first = valueLayout(table.u16(4));
    const second = valueLayout(table.u16(6));
    const recordSize = first.width + second.width;
    const adjustment = (records, offset) => (first.advance === undefined ? 0 : records.i16(offset + first.advance)) +
        (second.advance === undefined ? 0 : records.i16(offset + first.width + second.advance));
    const format = table.u16(0);
    if (format === 1) {
        const sets = table.offsets(10, table.u16(8)).map((offset) => {
            const set = table.slice(offset);
            const count = set.u16(0);
            set.need(2, count * (2 + recordSize));
            return { set, count };
        });
        return (left, right) => {
            const group = sets[covered(left)];
            if (!group)
                return undefined;
            const size = 2 + recordSize;
            const { set, count } = group;
            const index = lowerBound(count, right, (i) => set.u16(2 + i * size));
            const position = 2 + index * size;
            return index < count && set.u16(position) === right ? adjustment(set, position + 2) : undefined;
        };
    }
    if (format !== 2)
        invalid('GPOS pair position format');
    const class1 = classDefinition(table.slice(table.u16(8)));
    const class2 = classDefinition(table.slice(table.u16(10)));
    const count1 = table.u16(12);
    const count2 = table.u16(14);
    table.need(16, count1 * count2 * recordSize);
    return (left, right) => {
        if (covered(left) < 0)
            return undefined;
        const row = class1(left);
        const column = class2(right);
        if (row >= count1 || column >= count2)
            invalid('GPOS pair position class');
        return adjustment(table, 16 + (row * count2 + column) * recordSize);
    };
}
function taggedEntries(table) {
    const count = table.u16(0);
    table.need(2, count * 6);
    return Array.from({ length: count }, (_, i) => ({
        tag: table.name(2 + i * 6),
        offset: table.u16(6 + i * 6),
    }));
}
function gposKerning(gpos, gdef) {
    const version = gpos.u32(0);
    if (version !== 0x00010000 && version !== 0x00010001)
        invalid('GPOS version');
    if (version === 0x00010001 && gpos.u32(10))
        invalid('GPOS feature variations');
    const scripts = gpos.slice(gpos.u16(4));
    const features = gpos.slice(gpos.u16(6));
    const lookups = gpos.slice(gpos.u16(8));
    const entries = taggedEntries(scripts);
    const script = entries.find(({ tag }) => tag === 'latn') ?? entries.find(({ tag }) => tag === 'DFLT');
    if (!script)
        return [];
    const selected = scripts.slice(script.offset);
    const defaultSystem = selected.u16(0);
    if (!defaultSystem)
        return [];
    const lang = selected.slice(defaultSystem);
    const active = new Set(lang.offsets(6, lang.u16(4)));
    const required = lang.u16(2);
    if (required !== 0xffff)
        active.add(required);
    const featureRecords = taggedEntries(features);
    const indices = new Set();
    for (const index of active) {
        const record = featureRecords[index];
        if (!record)
            invalid('GPOS language feature index');
        if (record.tag !== 'kern')
            continue;
        const feature = features.slice(record.offset);
        for (const lookup of feature.offsets(4, feature.u16(2)))
            indices.add(lookup);
    }
    const offsets = lookups.offsets(2, lookups.u16(0));
    const classesOffset = gdef?.u16(4);
    const glyphClass = gdef && classesOffset ? classDefinition(gdef.slice(classesOffset)) : () => 0;
    return [...indices].sort((a, b) => a - b).flatMap((index) => {
        if (index >= offsets.length || offsets[index] < 2 + offsets.length * 2)
            invalid('GPOS feature lookup index');
        const lookup = lookups.slice(offsets[index]);
        const type = lookup.u16(0);
        const flag = lookup.u16(2);
        if (type < 1 || type > 9)
            invalid('GPOS kerning lookup type');
        const count = lookup.u16(4);
        const headerSize = 6 + count * 2 + (flag & 0x10 ? 2 : 0);
        lookup.need(0, headerSize);
        let extensionType;
        const subtables = lookup.offsets(6, count).flatMap((offset) => {
            if (offset < headerSize)
                invalid('GPOS kerning subtable offset');
            const subtable = lookup.slice(offset);
            let target = subtable;
            let targetType = type;
            if (type === 9) {
                const format = subtable.u16(0);
                targetType = subtable.u16(2);
                const targetOffset = subtable.u32(4);
                if (format !== 1 || targetType < 1 || targetType > 8 || targetOffset < 8 ||
                    (extensionType !== undefined && targetType !== extensionType))
                    invalid('GPOS kerning extension');
                extensionType = targetType;
                target = subtable.slice(targetOffset);
            }
            if (targetType === 2)
                return [pairPositioning(target)];
            const format = target.u16(0);
            const maxFormat = targetType >= 7 ? 3 : targetType === 1 ? 2 : 1;
            if (format < 1 || format > maxFormat)
                invalid('GPOS kerning subtable format');
            return [];
        });
        if (!subtables.length)
            return [];
        if (flag & 0xff10)
            invalid('GPOS kerning mark filtering');
        const ignored = (glyph) => {
            const glyphType = glyphClass(glyph);
            return glyphType >= 1 && glyphType <= 3 && Boolean(flag & (1 << glyphType));
        };
        return [(left, right) => {
                if (ignored(left) || ignored(right))
                    return undefined;
                for (const pair of subtables) {
                    const value = pair(left, right);
                    if (value !== undefined)
                        return value;
                }
            }];
    });
}
function legacyKerning(kern) {
    const apple = kern.u32(0) === 0x00010000;
    if (!apple && kern.u16(0) !== 0)
        invalid('kern version');
    const count = apple ? kern.u32(4) : kern.u16(2);
    let offset = apple ? 8 : 4;
    const adjusters = [];
    for (let i = 0; i < count; i++) {
        const table = kern.slice(offset, apple ? kern.u32(offset) : kern.u16(offset + 2));
        table.need(0, apple ? 8 : 6);
        offset += table.length;
        const flags = table.u16(4);
        const horizontal = apple ? !(flags & 0xe000) : (flags & 7) === 1;
        if (!horizontal)
            continue;
        const data = apple ? 8 : 6;
        const format = apple ? flags & 0xff : flags >>> 8;
        if (format !== 0)
            invalid('horizontal kern format');
        const pairs = table.u16(data);
        table.need(data, 8 + pairs * 6);
        const keyAt = (index) => table.u32(data + 8 + index * 6);
        const pair = (left, right) => {
            const key = left * 65536 + right;
            const index = lowerBound(pairs, key, keyAt);
            return index < pairs && keyAt(index) === key ? table.i16(data + 12 + index * 6) : undefined;
        };
        adjusters.push({ pair, override: !apple && Boolean(flags & 8) });
    }
    return (left, right) => {
        let value = 0;
        for (const adjustment of adjusters) {
            const pair = adjustment.pair(left, right);
            if (pair !== undefined)
                value = adjustment.override ? pair : value + pair;
        }
        return value;
    };
}
/** Read horizontal metrics from one static TrueType sfnt. Keep the input bytes unchanged. */
export function readFontMetrics(bytes) {
    const font = new Table(bytes, 'sfnt');
    const signature = font.u32(0);
    if (signature !== 0x00010000 && signature !== 0x74727565)
        invalid('sfnt signature');
    const count = font.u16(4);
    font.need(12, count * 16);
    const tables = new Map();
    for (let i = 0; i < count; i++) {
        const record = 12 + i * 16;
        const tag = font.name(record);
        if (tables.has(tag))
            invalid(`duplicate ${tag} table`);
        tables.set(tag, font.slice(font.u32(record + 8), font.u32(record + 12), tag));
    }
    if (tables.has('fvar'))
        invalid('variable font');
    const required = (name) => tables.get(name) ?? invalid(`missing ${name} table`);
    const head = required('head');
    const unitsPerEm = head.u16(18);
    if (unitsPerEm < 16 || unitsPerEm > 16384 || head.u32(12) !== 0x5f0f3cf5)
        invalid('head');
    const hhea = required('hhea');
    const glyphCount = required('maxp').u16(4);
    const longMetrics = hhea.u16(34);
    if (!longMetrics || longMetrics > glyphCount)
        invalid('hhea numberOfHMetrics');
    const hmtx = required('hmtx');
    hmtx.need(0, longMetrics * 4 + (glyphCount - longMetrics) * 2);
    const advance = Array.from({ length: longMetrics }, (_, i) => hmtx.u16(i * 4));
    const map = glyphMap(required('cmap'), glyphCount);
    const gpos = tables.get('GPOS');
    const pairs = gpos ? gposKerning(gpos, tables.get('GDEF')) : [];
    const kern = tables.get('kern');
    const legacy = !pairs.length && kern ? legacyKerning(kern) : undefined;
    return {
        unitsPerEm,
        weightClass: tables.get('OS/2')?.u16(4),
        ascender: hhea.i16(4),
        descender: hhea.i16(6),
        lineGap: hhea.i16(8),
        glyphCount,
        glyphForCodePoint(codePoint) {
            if (!Number.isInteger(codePoint) || codePoint < 0 || codePoint > 0x10ffff)
                return 0;
            const glyph = map(codePoint);
            if (glyph >= glyphCount)
                invalid('cmap glyph index');
            return glyph;
        },
        glyphAdvance(glyph) {
            if (!Number.isInteger(glyph) || glyph < 0 || glyph >= glyphCount)
                invalid('glyph index');
            return advance[Math.min(glyph, longMetrics - 1)];
        },
        kerning(left, right) {
            if (!left || !right)
                return 0;
            if (legacy)
                return legacy(left, right) ?? 0;
            return pairs.reduce((sum, pair) => sum + (pair(left, right) ?? 0), 0);
        },
    };
}
