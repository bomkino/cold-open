import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { assignSampleArt } from '../src/engine/sample-art.ts';
import type { SamplePicture } from '../src/engine/sample-art.ts';
import type { Layout } from '../src/engine/types.ts';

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
