import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import test from 'node:test';

type Block = { id: string; beat: string; text: string; words: number };
type RawBlock = Block & { label: string | null };
type Sample = {
  id: string;
  deckType: string;
  genre: string;
  title: string;
  blocks: Block[];
  raw: string;
  rawExpected: RawBlock[];
  stories?: { lean: Block[]; expansive: Block[] };
};

const directory = new URL('../library/samples/', import.meta.url);
const files = (await readdir(directory)).filter(file => file.endsWith('.json')).sort();
const samples = await Promise.all(files.map(async file => {
  const sample = JSON.parse(await readFile(new URL(file, directory), 'utf8')) as Sample;
  assert.equal(file, `${sample.id}.json`);
  return sample;
}));

const sharedBeats = [
  'cover', 'logline', 'creator-note', 'synopsis', 'facts', 'character', 'relationships',
  'tone', 'world', 'themes', 'sound', 'visual', 'why-now', 'comps', 'ask', 'team', 'contact',
];
const specialBeats: Record<string, string[]> = {
  'short:drama': ['story', 'festival', 'grant'],
  'feature:thriller': ['story'],
  'series:comedy': ['episode', 'series-engine', 'future-seasons'],
  'documentary:documentary': ['story', 'access', 'ethics'],
  'limited-series:period': ['episode'],
  'animation:family': ['story', 'style-frame'],
  'feature:romance': ['story'],
  'series:sci-fi': ['pilot', 'story', 'series-engine', 'future-seasons'],
};

function prefixes(label: string | null): string[] {
  if (label === null) return [''];
  assert.ok(label.trim());
  return [
    `${label}: `,
    `${label}\n`,
    `${label}\n---\n`,
    `## ${label}\n`,
    `**${label}**: `,
  ];
}

test('the library covers the eight requested format and genre combinations', () => {
  assert.deepEqual(
    samples.map(sample => `${sample.deckType}:${sample.genre}`).sort(),
    Object.keys(specialBeats).sort(),
  );
  assert.ok(samples.some(sample => /\nINT\. [A-Z]/u.test(sample.raw)), 'Fountain input');
  assert.ok(samples.some(sample => /^Subject: /u.test(sample.raw)), 'pasted email');
  assert.ok(samples.some(sample => sample.rawExpected.some(
    (block, index) => block.beat === 'logline' && block.label === null && index > 1,
  )), 'unlabeled logline following prose');
  assert.ok(samples.some(sample => sample.rawExpected.filter(
    block => block.beat === 'character' && block.label === null,
  ).length >= 4), 'unlabeled character notes');
});

for (const sample of samples) {
  test(`${sample.title} has complete pitch copy and exact block counts`, () => {
    const variants = sample.stories ? [...sample.stories.lean, ...sample.stories.expansive] : [];
    const allBlocks = [...sample.blocks, ...sample.rawExpected, ...variants];
    const ids = new Set<string>();
    for (const block of allBlocks) {
      assert.match(block.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/u);
      assert.match(block.beat, /^[a-z0-9]+(?:-[a-z0-9]+)*$/u);
      assert.ok(!ids.has(block.id), `duplicate block ID ${block.id}`);
      ids.add(block.id);
      assert.ok(block.text.trim(), `empty ${block.id}`);
      assert.equal(block.words, block.text.trim().split(/\s+/u).length, block.id);
      assert.doesNotMatch(block.text, /\blorem ipsum\b|\bin a world where\b|\bTBD\b|[—!]/iu);
      for (const address of block.text.match(/[\w.+-]+@[\w.-]+\.[a-z]+/giu) ?? []) {
        assert.match(address, /^[\w.+-]+@example\.com$/iu);
      }
    }
    assert.equal(sample.blocks.find(block => block.beat === 'cover')?.text, sample.title);

    const required = [...sharedBeats, ...(specialBeats[`${sample.deckType}:${sample.genre}`] ?? [])];
    for (const beat of required) {
      assert.ok(sample.blocks.some(block => block.beat === beat), `missing deck beat ${beat}`);
      assert.ok(sample.rawExpected.some(block => block.beat === beat), `missing raw beat ${beat}`);
    }
    for (const blocks of [sample.blocks, sample.rawExpected]) {
      const mainCharacters = blocks.filter(block => block.beat === 'character');
      assert.ok(mainCharacters.length >= 4 && mainCharacters.length <= 6);
    }

    const synopsis = sample.blocks.filter(block => block.beat === 'synopsis');
    assert.equal(synopsis.length, 2);
    assert.ok(synopsis[0]!.words < synopsis[1]!.words);
    const facts = sample.blocks.find(block => block.beat === 'facts')?.text ?? '';
    for (const field of ['Format', 'Runtime', 'Genre', 'Stage', 'Budget band', 'Locations']) {
      assert.ok(facts.includes(`${field}: `), `missing facts field ${field}`);
    }
    if (sample.deckType === 'limited-series') {
      assert.equal(sample.blocks.filter(block => block.beat === 'episode').length, 6);
      assert.equal(sample.rawExpected.filter(block => block.beat === 'episode').length, 6);
    }
  });

  test(`${sample.title} accounts for every character of pasted input`, () => {
    let offset = 0;
    for (const [index, block] of sample.rawExpected.entries()) {
      const separator = index === sample.rawExpected.length - 1 ? '' : '\n\n';
      const matching = prefixes(block.label)
        .map(prefix => prefix + block.text + separator)
        .find(section => sample.raw.startsWith(section, offset));
      assert.ok(matching, `raw occurrence ${block.id} differs at offset ${offset}`);
      offset += matching.length;
    }
    assert.equal(offset, sample.raw.length, 'unaccounted raw source text');
  });
}

test('each lean and expansive story page sits near its intended word budget', () => {
  const ranged = samples.filter(sample => sample.stories);
  assert.equal(ranged.length, 1);
  const sample = ranged[0]!;
  const { lean, expansive } = sample.stories!;
  const primaryPages = sample.blocks.filter(block => block.beat === 'story');
  assert.equal(lean.length, primaryPages.length);
  assert.equal(expansive.length, primaryPages.length);
  for (const [index, base] of primaryPages.entries()) {
    const short = lean[index]!;
    const long = expansive[index]!;
    assert.equal(short.id, `${base.id}-lean`);
    assert.equal(long.id, `${base.id}-expansive`);
    assert.equal(short.beat, 'story');
    assert.equal(long.beat, 'story');
    assert.ok(short.words >= 60 && short.words <= 70, short.id);
    assert.ok(long.words >= 95 && long.words <= 105, long.id);
  }
});
