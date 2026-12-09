import assert from 'node:assert/strict';
import test from 'node:test';
import { createShareCodec, decodeShareCode, encodeShareCode, ShareCodeError } from '../src/code/index.ts';
import type { ShareCatalog, ShareChoices } from '../src/code/index.ts';
import type { Mode, Size } from '../src/engine/types.ts';
import { genres } from '../src/planner/index.ts';

const catalog: ShareCatalog = {
  libraryVersion: 9,
  deckTypes: ['short', 'feature', 'series', 'limited-series', 'documentary', 'animation', 'lookbook', 'festival', 'proof-of-concept', 'one-sheet'],
  genres: genres.map(genre => genre.id),
  palettes: Array.from({ length: 32 }, (_, index) => `palette-${index}`),
  pairs: Array.from({ length: 24 }, (_, index) => `pair-${index}`),
  masters: Array.from({ length: 150 }, (_, master) => ({
    id: `master-${master}`,
    variants: Array.from({ length: 9 }, (_, variant) => `master-${master}.variant-${variant}`),
  })),
};

const choices: ShareChoices = {
  libraryVersion: catalog.libraryVersion,
  deckType: 'short',
  genre: 'drama',
  palette: catalog.palettes[0],
  pair: catalog.pairs[0],
  size: 'M',
  mode: 'night',
  pages: [{ masterId: catalog.masters[0].id }, { masterId: catalog.masters[1].id, variantId: catalog.masters[1].variants?.[0] }],
};

test('versioned codes are short, case-insensitive, and avoid lookalikes in the payload', () => {
  const code = encodeShareCode(choices, catalog);
  assert.match(code, /^CO1-[ABCDEFGHJKMNPQRSTUVWXYZ34679]+$/);
  assert.ok(code.length < 34, code);
  assert.deepEqual(decodeShareCode(`  ${code.toLowerCase()}\n`, catalog), choices);
});

test('four thousand seeded combinations round-trip across a full size catalog', () => {
  const codec = createShareCodec(catalog);
  let state = 0xdec9;
  function next(limit: number) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state / 2 ** 32) * limit);
  }
  function pick<T>(values: readonly T[]): T {
    return values[next(values.length)];
  }
  for (let iteration = 0; iteration < 4000; iteration++) {
    const deck: ShareChoices = {
      libraryVersion: catalog.libraryVersion,
      deckType: pick(catalog.deckTypes),
      genre: pick(catalog.genres),
      palette: pick(catalog.palettes),
      pair: pick(catalog.pairs),
      size: pick<Size>(['S', 'M', 'L']),
      mode: pick<Mode>(['day', 'night']),
      pages: Array.from({ length: 1 + next(65) }, () => {
        const layout = pick(catalog.masters);
        return next(3) && layout.variants?.length
          ? { masterId: layout.id, variantId: pick(layout.variants) }
          : { masterId: layout.id };
      }),
    };
    const code = codec.encode(deck);
    assert.deepEqual(codec.decode(code), deck);
    assert.equal(codec.encode(codec.decode(code)), code);
  }
});

test('catalog ordering yields the same code and catalog changes are detected', () => {
  const reversed = {
    ...catalog,
    deckTypes: catalog.deckTypes.toReversed(),
    genres: catalog.genres.toReversed(),
    palettes: catalog.palettes.toReversed(),
    pairs: catalog.pairs.toReversed(),
    masters: catalog.masters.toReversed().map(master => ({ ...master, variants: master.variants?.toReversed() })),
  };
  const code = encodeShareCode(choices, catalog);
  assert.equal(encodeShareCode(choices, reversed), code);
  assert.deepEqual(decodeShareCode(code, reversed), choices);
  assert.throws(() => decodeShareCode(code, { ...catalog, libraryVersion: 10 }), /different version/);
  assert.throws(() => decodeShareCode(code, { ...catalog, genres: catalog.genres.slice(1) }), /different version/);
});

test('corrupted share codes and unavailable choices explain the failure', () => {
  const codec = createShareCodec(catalog);
  const code = codec.encode(choices);
  assert.throws(() => codec.decode('CO2-' + code.slice(4)), /format/);
  assert.throws(() => codec.decode('CO1-A'), /incomplete/);
  assert.throws(() => codec.decode(code.slice(0, -1) + '1'), ShareCodeError);
  assert.throws(() => codec.decode(code.slice(0, -1) + 'ſ'), /unexpected character/);
  const last = code.at(-1);
  assert.throws(() => codec.decode(code.slice(0, -1) + (last === 'A' ? 'B' : 'A')), /checksum/);
  assert.throws(() => codec.encode({ ...choices, palette: 'absent' }), /palette/);
  assert.throws(() => codec.encode({ ...choices, pages: [{ masterId: 'absent' }] }), /layout/);
  assert.throws(() => codec.encode({ ...choices, pages: [{ masterId: catalog.masters[0].id, variantId: 'absent' }] }), /variant/);
});
