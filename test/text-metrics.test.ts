import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { readFontMetrics } from '../src/engine/text-metrics.ts';

const fonts = new URL('../fonts/', import.meta.url);
const load = (name: string) => readFileSync(new URL(`${name}/regular.ttf`, fonts));

function withTable(source: Uint8Array, tag: string, data: Uint8Array, newTag = tag): Uint8Array {
  const bytes = new Uint8Array(source.length + data.length);
  bytes.set(source);
  bytes.set(data, source.length);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < view.getUint16(4); i++) {
    const record = 12 + i * 16;
    if (String.fromCharCode(...bytes.subarray(record, record + 4)) !== tag) continue;
    bytes.set(new TextEncoder().encode(newTag), record);
    view.setUint32(record + 8, source.length);
    view.setUint32(record + 12, data.length);
    return bytes;
  }
  assert.fail(`Fixture has no ${tag} table.`);
}

test('reads the bundled TrueType advances and both GPOS pair formats', () => {
  const cases = [
    { font: 'barlow-condensed', advance: 410, pairs: { AV: -56, 'A”': -26 } },
    { font: 'dm-sans', advance: 665, pairs: { AV: -97, 'V,': -71 } },
    { font: 'ibm-plex-mono', advance: 600, pairs: { AV: 0, 'T.': 0 } },
    { font: 'instrument-serif', advance: 457, pairs: { AV: -68, To: -64 } },
    { font: 'source-serif-4', advance: 664, pairs: { AV: -119, 'V,': -140 } },
    { font: 'work-sans', advance: 660, pairs: { AV: -60, To: -110 } },
  ];
  for (const { font, advance, pairs } of cases) {
    const metrics = readFontMetrics(load(font));
    const glyph = (letter: string) => metrics.glyphForCodePoint(letter.codePointAt(0)!);
    assert.equal(metrics.unitsPerEm, 1000);
    assert.equal(metrics.glyphAdvance(glyph('A')), advance, font);
    assert.ok(glyph('é') > 0, font);
    for (const [[a, b], expected] of Object.entries(pairs)) {
      assert.equal(metrics.kerning(glyph(a), glyph(b)), expected, `${font} ${a}${b}`);
    }
    assert.equal(glyph('🛰'), 0);
  }
});

test('opens every bundled TTF preview', () => {
  const files = readdirSync(fonts, { encoding: 'utf8', recursive: true }).filter((file) => file.endsWith('.ttf'));
  assert.ok(files.length > 0);
  for (const file of files) {
    const metrics = readFontMetrics(readFileSync(new URL(file, fonts)));
    const a = metrics.glyphForCodePoint(65);
    assert.ok(a > 0 && metrics.glyphAdvance(a) > 0, file);
  }
});

test('reads supplementary-plane mappings in Unicode cmap format 12', () => {
  const source = load('dm-sans');
  const original = readFontMetrics(source);
  const glyph = original.glyphForCodePoint(65);
  const cmap = new Uint8Array(40);
  const view = new DataView(cmap.buffer);
  view.setUint16(2, 1);
  view.setUint16(4, 3);
  view.setUint16(6, 10);
  view.setUint32(8, 12);
  view.setUint16(12, 12);
  view.setUint32(16, 28);
  view.setUint32(24, 1);
  view.setUint32(28, 0x1f6f0);
  view.setUint32(32, 0x1f6f0);
  view.setUint32(36, glyph);
  const metrics = readFontMetrics(withTable(source, 'cmap', cmap));
  assert.equal(metrics.glyphForCodePoint(0x1f6f0), glyph);
  assert.equal(metrics.glyphAdvance(glyph), 665);
  assert.equal(metrics.glyphForCodePoint(0x1f6f1), 0);
  assert.equal(metrics.glyphForCodePoint(65), 0);
});

test('uses a format 0 legacy kern table when applicable GPOS kerning is absent', () => {
  const source = load('dm-sans');
  const original = readFontMetrics(source);
  const a = original.glyphForCodePoint(65);
  const v = original.glyphForCodePoint(86);
  const kern = new Uint8Array(24);
  const view = new DataView(kern.buffer);
  view.setUint16(2, 1);
  view.setUint16(6, 20);
  view.setUint16(8, 1);
  view.setUint16(10, 1);
  view.setUint16(12, 6);
  view.setUint16(18, a);
  view.setUint16(20, v);
  view.setInt16(22, -43);
  assert.equal(readFontMetrics(withTable(source, 'GPOS', kern, 'kern')).kerning(a, v), -43);
  assert.equal(readFontMetrics(withTable(source, 'post', kern, 'kern')).kerning(a, v), -97);
});

test('uses the final long horizontal metric for the glyphs with bearings only', () => {
  const source = load('dm-sans');
  const { glyphCount } = readFontMetrics(source);
  const hhea = new Uint8Array(36);
  const hmtx = new Uint8Array(4 + (glyphCount - 1) * 2);
  new DataView(hhea.buffer).setUint16(34, 1);
  new DataView(hmtx.buffer).setUint16(0, 745);
  const metrics = readFontMetrics(withTable(withTable(source, 'hhea', hhea), 'hmtx', hmtx));
  assert.equal(metrics.glyphAdvance(glyphCount - 1), 745);
});

test('rejects unsupported or truncated font data and reads offset byte views', () => {
  const source = load('dm-sans');
  const offset = new Uint8Array(source.length + 4);
  offset.set(source, 4);
  assert.equal(readFontMetrics(offset.subarray(4)).ascender, 992);
  assert.throws(() => readFontMetrics(source.subarray(0, 100)), /TrueType sfnt/);
  assert.throws(() => readFontMetrics(new TextEncoder().encode('wOF2')), /sfnt signature/);
  assert.throws(() => readFontMetrics(withTable(source, 'cmap', new Uint8Array([0, 0, 0, 0]))), /cmap Unicode format/);
  assert.throws(() => readFontMetrics(withTable(source, 'post', new Uint8Array(4), 'fvar')), /variable font/);
});

test('rejects malformed GPOS extension targets', () => {
  const bytes = load('work-sans');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let gpos: number | undefined;
  for (let i = 0; i < view.getUint16(4); i++) {
    const record = 12 + i * 16;
    if (String.fromCharCode(...bytes.subarray(record, record + 4)) === 'GPOS') gpos = view.getUint32(record + 8);
  }
  assert.ok(gpos);
  const lookups = gpos + view.getUint16(gpos + 8);
  let pairExtension: number | undefined;
  for (let i = 0; i < view.getUint16(lookups); i++) {
    const lookup = lookups + view.getUint16(lookups + 2 + i * 2);
    if (view.getUint16(lookup) !== 9) continue;
    const extension = lookup + view.getUint16(lookup + 6);
    if (view.getUint16(extension + 2) === 2) {
      pairExtension = extension;
      break;
    }
  }
  assert.ok(pairExtension);
  view.setUint32(pairExtension + 4, view.byteLength);
  assert.throws(() => readFontMetrics(bytes), /TrueType GPOS/);
  view.setUint32(pairExtension + 4, 0);
  assert.throws(() => readFontMetrics(bytes), /GPOS kerning extension/);
});
