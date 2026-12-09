import assert from 'node:assert/strict';
import test from 'node:test';
import { auditLayout, auditPalettes, auditTypeScales } from '../tools/check-library.mjs';
import { readJson } from '../tools/schema.mjs';

const canvas = { width: 1920, height: 1080 };
const grid = { step: 10, margin: 80, gutter: 40, columns: 12, baseline: 20 };
const sample = await readJson('library/examples/layout.json');

test('the library audit catches invalid grid edges, overlaps and out-of-bounds layers', () => {
  const layout = structuredClone(sample);
  const text = layout.layers.find((layer) => layer.type === 'text');
  text.box.x += 0.5;
  layout.layers.push({ ...text, id: 'second-title', box: { ...text.box, y: text.box.y + 4 } });
  layout.layers.push({ id: 'outside', type: 'shape', shape: 'rect', color: 'ink', box: { x: 180, y: 15, w: 22, h: 5 } });
  const issues = auditLayout(layout, canvas, grid).join('\n');
  assert.match(issues, /film-title is off the fine grid/);
  assert.match(issues, /film-title collides with second-title/);
  assert.match(issues, /outside clips the stage/);
});

test('body below the type floor and dark accent on dark paper fail their gates', async () => {
  const scale = await readJson('library/scales/S.json');
  const roles = await readJson('library/tokens/type-roles.json');
  scale.roles.body.size = 23;
  assert.deepEqual(auditTypeScales([scale], roles), ['S/body misses its type floor (24px).']);
  const palette = await readJson('library/palettes/pool-light.json');
  palette.colors.night.accent = palette.colors.night.paper;
  assert.ok(auditPalettes([palette]).issues.some((issue) => issue.includes('accent on paper: 1.00 < 3')));
});
