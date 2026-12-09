import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { layoutExampleCopy } from '../src/engine/layout-example.ts';
import { assignSampleArt } from '../src/engine/sample-art.ts';
import type { SamplePicture } from '../src/engine/sample-art.ts';
import type { Layout, SampleProject } from '../src/engine/types.ts';

const layout: Layout = JSON.parse(readFileSync(new URL('../library/layouts/people/person-in-action.json', import.meta.url), 'utf8'));
const slot = 'working-frame';

function still(src: string, options: Partial<SamplePicture> = {}): SamplePicture {
  return { src, width: 1120, height: 1600, alt: src, beat: 'character', ...options };
}

test('native slot art follows the master through a variant and yields after it is used', () => {
  const generic = still('portrait.jpg');
  const exact = still('working.jpg', { layout: layout.id, slot });
  const variant = { ...layout, id: `${layout.id}.close` };
  assert.equal(assignSampleArt(variant, [generic, exact])[slot], exact);
  assert.equal(assignSampleArt(variant, [generic, exact], { used: new Set([exact.src]) })[slot], generic);
  assert.equal(assignSampleArt(variant, [generic, exact], { preferred: generic.src })[slot], generic);
});

test('an unassigned portrait is chosen by its aperture before a stand-in', () => {
  const photo = still('portrait.jpg');
  const landscape = still('landscape.jpg', { width: 1600, height: 900 });
  const plate = still('stand-in.jpg', { standIn: true });
  assert.equal(assignSampleArt(layout, [plate, landscape, photo])[slot], photo);
});

test('only an explicit whole-and-detail binding can reuse a still within one page', () => {
  const frame = layout.layers.find((layer) => layer.type === 'image');
  assert.ok(frame);
  const detail = { ...frame, id: 'detail' };
  const comparison = { ...layout, layers: [frame, detail] };
  const whole = still('record.jpg');
  const alternate = still('next.jpg');
  const assets = [whole, alternate];
  assert.deepEqual(Object.values(assignSampleArt(comparison, assets)), assets);
  const reused = assignSampleArt(comparison, assets, { slots: { [frame.id]: whole.src, detail: whole.src } });
  assert.deepEqual(Object.values(reused), [whole, whole]);
});

test('sample examples draw different source passages for repeated beats and leave optional fields empty', () => {
  const acts: Layout = JSON.parse(readFileSync(new URL('../library/layouts/story/story-act-escalation.json', import.meta.url), 'utf8'));
  const sample: SampleProject = {
    id: 'scene', title: 'Scene', deckType: 'short', genre: 'drama', raw: '', rawExpected: [],
    blocks: [
      { id: 'one', beat: 'story', text: 'The lock opens.', words: 3 },
      { id: 'two', beat: 'story', text: 'The pool drains.', words: 3 },
    ],
  };
  const { copy, illustrative } = layoutExampleCopy(acts, sample, {
    sample: sample.id, copy: { 'act-three': 'She keeps the key.' }, pictures: {}, illustrative: true,
  });
  assert.equal(copy['act-one'], 'The lock opens.');
  assert.equal(copy['act-two'], 'The pool drains.');
  assert.equal(copy['act-three'], 'She keeps the key.');
  assert.equal(illustrative, true);
  assert.equal(layoutExampleCopy(layout, sample).copy['character-name'], undefined);
});
