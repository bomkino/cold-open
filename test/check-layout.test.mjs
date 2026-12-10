import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { checkLayoutFile } from '../tools/check-layout.mjs';
import { compileLayoutExamples } from '../tools/layout-examples.mjs';
import { readJson } from '../tools/schema.mjs';

const [documentary, portrait] = await Promise.all([
  readJson('library/layouts/documentary/access-at-the-threshold.json'),
  readJson('library/layouts/one-sheet-portrait/one-sheet-a4-decision.json'),
]);

async function draft(t, data) {
  const folder = await mkdtemp(join(tmpdir(), 'cold-open-layout-'));
  t.after(() => rm(folder, { recursive: true, force: true }));
  const path = join(folder, 'draft.json');
  await writeFile(path, JSON.stringify(data));
  return path;
}

test('the CLI checks a new layout outside the bank and flags the unbound picture', async (t) => {
  const file = await draft(t, { ...documentary, id: 'test-layout-from-draft' });
  const result = spawnSync(process.execPath, ['tools/check-layout.mjs', file], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /1920 × 1080 px · 10 px grid/);
  assert.match(result.stdout, /Checked 8 authored arrangements/);
  assert.match(result.stdout, /Gallery images to bind for threshold/);
});

test('the CLI reports a native paper edge and teaching budget with the offending slots', async (t) => {
  const layout = structuredClone(portrait);
  const title = layout.layers.find(({ id }) => id === 'film-title');
  title.box.x = 208;
  title.teaching.minWords = title.teaching.maxWords;
  const file = await draft(t, layout);
  const result = spawnSync(process.execPath, ['tools/check-layout.mjs', file], { encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.match(result.stdout, /1260 × 1782 px · 6 px grid/);
  assert.match(result.stderr, /draft\.json · film-title clips the stage/);
  assert.match(result.stderr, /draft\.json · film-title\/teaching\.example has \d+ words/);
});

test('a failed text measure, contrast ratio and arrangement each point to their source', async (t) => {
  const layout = structuredClone(documentary);
  const heading = layout.layers.find(({ id }) => id === 'page-heading');
  heading.color = layout.background;
  heading.box.h = 1;
  layout.axes.arrangements[0].layers[0].box.x = 190;
  const report = await checkLayoutFile(await draft(t, layout));
  const issues = report.issues.join('\n');
  assert.match(issues, /page-heading · gallery example · [\w-]+\/[SML] exceeds the box by/);
  assert.match(issues, /page-heading · [\w-]+\/(?:day|night) · Contrast is 1\.00 to 1/);
  assert.match(issues, /axes\.arrangements\/boundary-image · page-heading clips the stage/);
});

test('a scoped gallery example still checks sample, exact words, budget and picture source', async () => {
  const [sample, images] = await Promise.all([
    readJson('library/samples/the-tide-has-a-timetable.json'), readJson('library/images/manifest.json'),
  ]);
  const scope = new Set([documentary.id]);
  const example = async (layout, samples, pictures = images) => compileLayoutExamples([layout], samples, pictures, scope);
  const bound = (await example(documentary, [sample]))[documentary.id];
  assert.equal(bound.copy['main-copy'].replace(/\s+/gu, ' '), 'Public landings stay available for independent observation. Verify operator permission, safety windows, and local filming requirements before scheduling.');
  assert.equal(bound.pictures.threshold, 'next-tide-public-bank-working-frame');
  await assert.rejects(example(documentary, []), /needs a known master and sample/);
  const wrongCopy = structuredClone(sample);
  wrongCopy.blocks.find(({ id }) => id === 'access').text = 'Filming status under review.';
  await assert.rejects(example(documentary, [wrongCopy]), /access-at-the-threshold\/main-copy needs copy from its own sample/);
  const tight = structuredClone(documentary);
  tight.layers.find(({ id }) => id === 'main-copy').teaching.maxWords = 15;
  await assert.rejects(example(tight, [sample]), /access-at-the-threshold\/main-copy has \d+ words outside/);
  const wrongPictures = images.map((image) => image.id === bound.pictures.threshold ? { ...image, film: 'other-film' } : image);
  await assert.rejects(example(documentary, [sample], wrongPictures), /access-at-the-threshold\/threshold needs a picture from the-tide-has-a-timetable/);
});
