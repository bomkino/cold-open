import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { backdropLooks, exportBackdropPng, renderBackdrop } from '../src/backdrop/index.ts';

const settings = { width: 119, height: 71, colors: ['#162533', '#7e6974', '#d9bb86'], seed: 71 } as const;
const fingerprint = (bytes: Uint8Array | Uint8ClampedArray) => createHash('sha256').update(bytes).digest('hex');

test('the twelve backdrop looks are distinct, opaque, and deterministic', () => {
  assert.equal(backdropLooks.length, 12);
  const looks = backdropLooks.map((look) => {
    const options = { ...settings, look };
    const raster = renderBackdrop(options);
    const hash = fingerprint(raster.data);
    assert.equal(hash, fingerprint(renderBackdrop(options).data));
    assert.notEqual(hash, fingerprint(renderBackdrop({ ...options, seed: settings.seed + 1 }).data));
    assert.equal(raster.data.length, settings.width * settings.height * 4);
    assert.ok(raster.data.every((value, index) => index % 4 !== 3 || value === 255));
    return hash;
  });
  assert.equal(new Set(looks).size, 12);
});

test('changing palette or grain changes the backdrop independently of the seed', () => {
  const options = { ...settings, look: 'paper' } as const;
  const plain = renderBackdrop({ ...options, grain: 0 });
  const grainy = renderBackdrop({ ...options, grain: 0.8 });
  assert.notEqual(fingerprint(plain.data), fingerprint(grainy.data));
  const blank = renderBackdrop({ ...options, colors: ['#b16069', '#b16069', '#b16069'] });
  assert.deepEqual([...blank.data.subarray(0, 4)], [177, 96, 105, 255]);
  assert.ok(blank.data.every((value, index) => value === blank.data[index % 4]));
  const png = exportBackdropPng(options);
  assert.equal(Buffer.from(png).readUInt32BE(16), settings.width);
  assert.equal(Buffer.from(png).readUInt32BE(20), settings.height);
  assert.deepEqual(png, exportBackdropPng(options));
  assert.throws(() => renderBackdrop({ ...options, seed: Number.NaN }), /seed/);
  assert.throws(() => renderBackdrop({ ...options, colors: ['bad', '#000000', '#000000'] }), /hex/);
});

test('each sample film has an original still with matching CC0 provenance and hash', async () => {
  const library = new URL('../library/plates/', import.meta.url);
  const manifest = JSON.parse(await readFile(new URL('manifest.json', library), 'utf8'));
  assert.equal(manifest.stills.length, 8);
  const hashes = new Set<string>();
  const assets = manifest.stills.map(async (entry: { id: string; file: string; source: string; license: string;
    settings: { seed: number; width: number; height: number }; seed: number; bytes: number; sha256: string }) => {
    assert.equal(entry.license, 'CC0-1.0');
    assert.equal(entry.source, 'src/backdrop/index.ts');
    assert.equal(entry.seed, entry.settings.seed);
    assert.equal(entry.file, `stills/${entry.id}.png`);
    const [sample, bytes] = await Promise.all([
      readFile(new URL(`../library/samples/${entry.id}.json`, import.meta.url), 'utf8'),
      readFile(new URL(entry.file, library)),
    ]);
    assert.equal(JSON.parse(sample).id, entry.id);
    assert.equal(bytes.length, entry.bytes);
    assert.ok(bytes.length <= 400_000);
    assert.ok(Math.max(entry.settings.width, entry.settings.height) <= 1920);
    assert.equal(bytes.readUInt32BE(16), entry.settings.width);
    assert.equal(bytes.readUInt32BE(20), entry.settings.height);
    assert.equal(entry.sha256, fingerprint(bytes));
    hashes.add(entry.sha256);
  });
  await Promise.all(assets);
  assert.equal(hashes.size, 8);
});
