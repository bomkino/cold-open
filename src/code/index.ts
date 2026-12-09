import type { DeckType, Mode, Size } from '../engine/types.ts';

export interface SharePage {
  masterId: string;
  variantId?: string;
}

export interface ShareChoices {
  libraryVersion: number;
  deckType: DeckType;
  genre: string;
  palette: string;
  pair: string;
  size: Size;
  mode: Mode;
  pages: SharePage[];
}

export interface ShareCatalog {
  libraryVersion: number;
  deckTypes: readonly DeckType[];
  genres: readonly string[];
  palettes: readonly string[];
  pairs: readonly string[];
  masters: readonly { id: string; variants?: readonly string[] }[];
}

export interface ShareCodec {
  encode(choices: ShareChoices): string;
  decode(code: string): ShareChoices;
}

export class ShareCodeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ShareCodeError';
  }
}

const header = 'CO1-';
// The payload uses neither letter/number lookalikes nor the zero and one used by the fixed header.
const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ34679';
const radix = alphabet.length;
const sizes: readonly Size[] = ['S', 'M', 'L'];
const modes: readonly Mode[] = ['day', 'night'];

function fail(message: string): never {
  throw new ShareCodeError(message);
}

function checksum(bytes: Uint8Array): number {
  let crc = 0xffff;
  for (const byte of bytes) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit++) crc = ((crc << 1) ^ ((crc & 0x8000) ? 0x1021 : 0)) & 0xffff;
  }
  return crc;
}

function encodePayload(bytes: Uint8Array): string {
  const groups: string[] = [];
  for (let i = 0; i < bytes.length; i += 3) {
    const length = Math.min(3, bytes.length - i);
    let value = 0;
    for (let offset = 0; offset < length; offset++) value = value * 256 + bytes[i + offset];
    let group = '';
    const width = length === 3 ? 5 : length * 2;
    for (let index = 0; index < width; index++) {
      group = alphabet[value % radix] + group;
      value = Math.floor(value / radix);
    }
    groups.push(group);
  }
  return groups.join('');
}

function decodePayload(payload: string): Uint8Array {
  const bytes: number[] = [];
  for (let i = 0; i < payload.length; i += 5) {
    const width = Math.min(5, payload.length - i);
    const length = width === 5 ? 3 : width / 2;
    if (!Number.isInteger(length)) fail('This share code is incomplete. Copy the full code and try again.');
    let value = 0;
    for (let offset = 0; offset < width; offset++) {
      const digit = alphabet.indexOf(payload[i + offset]);
      if (digit < 0) fail('This share code has an unexpected character. Copy the full code and try again.');
      value = value * radix + digit;
    }
    if (value >= 256 ** length) fail('This share code has a damaged group. Copy the full code and try again.');
    for (let offset = length - 1; offset >= 0; offset--) {
      bytes.push(Math.floor(value / 256 ** offset) % 256);
    }
  }
  return Uint8Array.from(bytes);
}

function writeInteger(bytes: number[], number: number): void {
  if (!Number.isSafeInteger(number) || number < 0 || number > 0xffffffff) {
    fail('This deck has a value the share code cannot record.');
  }
  let value = number;
  while (value >= 128) {
    bytes.push(value % 128 + 128);
    value = Math.floor(value / 128);
  }
  bytes.push(value);
}

function readIntegers(bytes: Uint8Array) {
  let next = 0;
  return {
    get remaining() { return bytes.length - next; },
    take(): number {
      let value = 0;
      let step = 1;
      for (let count = 0; count < 5; count++) {
        const byte = bytes[next++];
        if (byte === undefined) fail('This share code ended early. Copy the full code and try again.');
        const digit = byte % 128;
        value += digit * step;
        if (byte < 128) {
          if ((count > 0 && digit === 0) || value > 0xffffffff) break;
          return value;
        }
        step *= 128;
      }
      fail('The share code contains a damaged value.');
    },
  };
}

function catalogIds<T extends string>(ids: readonly T[], kind: string): T[] {
  const sorted = [...ids].sort();
  if (sorted.some((id, index) => !id || id === sorted[index - 1])) fail(`The library has a missing or repeated ${kind} ID.`);
  return sorted;
}

function indexOf<T>(options: readonly T[], value: T, kind: string): number {
  const index = options.indexOf(value);
  if (index < 0) fail(`The library does not have this ${kind}.`);
  return index;
}

function at<T>(options: readonly T[], index: number, kind: string): T {
  const value = options[index];
  if (value === undefined) fail(`This code refers to a ${kind} this library does not have.`);
  return value;
}

export function createShareCodec(catalog: ShareCatalog): ShareCodec {
  const deckTypes = catalogIds(catalog.deckTypes, 'deck type');
  const genres = catalogIds(catalog.genres, 'genre');
  const palettes = catalogIds(catalog.palettes, 'palette');
  const pairs = catalogIds(catalog.pairs, 'font pair');
  const masterIds = catalogIds(catalog.masters.map(master => master.id), 'layout');
  const byId = new Map(catalog.masters.map(master => [master.id, master]));
  const choices: SharePage[] = [];
  const indices = new Map<string, Map<string | undefined, number>>();
  for (const masterId of masterIds) {
    const choiceIndices = new Map<string | undefined, number>([[undefined, choices.length]]);
    indices.set(masterId, choiceIndices);
    choices.push({ masterId });
    const variants = catalogIds(byId.get(masterId)?.variants ?? [], 'variant');
    for (const variantId of variants) {
      choiceIndices.set(variantId, choices.length);
      choices.push({ masterId, variantId });
    }
  }

  const key = JSON.stringify([deckTypes, genres, palettes, pairs, choices]);
  const librarySignature = checksum(new TextEncoder().encode(key));

  function encode(deck: ShareChoices): string {
    if (deck.libraryVersion !== catalog.libraryVersion) fail('This deck needs a different version of the Cold Open library.');
    const bytes: number[] = [];
    writeInteger(bytes, deck.libraryVersion);
    writeInteger(bytes, librarySignature);
    writeInteger(bytes, indexOf(deckTypes, deck.deckType, 'deck type'));
    writeInteger(bytes, indexOf(genres, deck.genre, 'genre'));
    writeInteger(bytes, indexOf(palettes, deck.palette, 'palette'));
    writeInteger(bytes, indexOf(pairs, deck.pair, 'font pair'));
    writeInteger(bytes, indexOf(sizes, deck.size, 'size') * modes.length + indexOf(modes, deck.mode, 'mode'));
    writeInteger(bytes, deck.pages.length);
    for (const page of deck.pages) {
      const master = indices.get(page.masterId);
      if (!master) fail('The library does not have one of the selected layouts.');
      const index = master.get(page.variantId);
      if (index === undefined) fail('The library does not have one of the selected variants.');
      writeInteger(bytes, index);
    }
    const sum = checksum(Uint8Array.from(bytes));
    bytes.push(sum >> 8, sum & 255);
    return header + encodePayload(Uint8Array.from(bytes));
  }

  function decode(code: string): ShareChoices {
    const supplied = code.trim();
    if (!/^[A-Za-z0-9-]+$/.test(supplied)) fail('This share code has an unexpected character. Copy the full code and try again.');
    const normalized = supplied.toUpperCase();
    if (!normalized.startsWith(header)) {
      if (/^CO\d+-/.test(normalized)) fail('This share code uses a format this version of Cold Open cannot read.');
      fail('A Cold Open share code begins with CO1-.');
    }
    const bytes = decodePayload(normalized.slice(header.length));
    if (bytes.length < 10) fail('This share code is incomplete. Copy the full code and try again.');
    const content = bytes.subarray(0, -2);
    if (checksum(content) !== bytes.at(-2)! * 256 + bytes.at(-1)!) {
      fail('This share code did not pass its checksum. Copy the full code and try again.');
    }
    const fields = readIntegers(content);
    const libraryVersion = fields.take();
    if (libraryVersion !== catalog.libraryVersion || fields.take() !== librarySignature) {
      fail('This share code needs a different version of the Cold Open library.');
    }
    const deckType = at(deckTypes, fields.take(), 'deck type');
    const genre = at(genres, fields.take(), 'genre');
    const palette = at(palettes, fields.take(), 'palette');
    const pair = at(pairs, fields.take(), 'font pair');
    const flags = fields.take();
    const size = at(sizes, Math.floor(flags / modes.length), 'size');
    const mode = at(modes, flags % modes.length, 'mode');
    const pageCount = fields.take();
    if (pageCount > fields.remaining) fail('The share code does not contain all the pages it lists.');
    const pages: SharePage[] = [];
    for (let i = 0; i < pageCount; i++) pages.push({ ...at(choices, fields.take(), 'layout or variant') });
    if (fields.remaining) fail('This share code has extra data after the last page.');
    return { libraryVersion, deckType, genre, palette, pair, size, mode, pages };
  }

  return { encode, decode };
}

export function encodeShareCode(choices: ShareChoices, catalog: ShareCatalog): string {
  return createShareCodec(catalog).encode(choices);
}

export function decodeShareCode(code: string, catalog: ShareCatalog): ShareChoices {
  return createShareCodec(catalog).decode(code);
}
