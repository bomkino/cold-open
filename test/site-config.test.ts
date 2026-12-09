import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { siteLicense, siteName } from '../src/site/config.ts';

test('public metadata identifies Cold Open and keeps the placeholder noindex', async () => {
  const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.ok(html.includes(siteName));
  const license = await readFile(new URL('../LICENSE', import.meta.url), 'utf8');
  assert.ok(license.includes(siteLicense));
  assert.match(html, /<meta\s+name="robots"\s+content="noindex"/);
});
