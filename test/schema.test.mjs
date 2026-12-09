import assert from 'node:assert/strict';
import test from 'node:test';
import { readJson, validateCollections, validateJson } from '../tools/schema.mjs';

test('the shipped library files and six schema examples validate', async () => {
  const results = await validateCollections();
  assert.ok(results.length >= 6);
  assert.deepEqual(results.filter(({ issues }) => issues.length), []);
});

test('layout slots with raw colors and missing teaching fail', async () => {
  const schema = await readJson('library/schema/layout.schema.json');
  const example = await readJson('library/examples/layout.json');
  const slot = example.layers.find((layer) => layer.type === 'text');
  slot.color = '#888888';
  delete slot.teaching;
  const issues = validateJson(schema, example);
  assert.equal(issues.some((issue) => issue.includes('missing teaching')), true);
  assert.equal(issues.some((issue) => issue.includes('.color must be one of')), true);
});
