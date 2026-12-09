import assert from 'node:assert/strict';
import test from 'node:test';
import { about, catalog, editor, home, learn, tool } from '../src/site/pages.mjs';

const fixture = { hero: { src: '/assets/stills/pool.jpg', alt: 'Empty pool', width: 1200, height: 675 }, sampleMarkup: '<figure>Example slide</figure>' };

test('all pages keep noindex and load only local runtime assets', () => {
  const pages = [home(fixture), editor(), ...['layouts', 'palettes', 'type'].map(catalog), ...['scrim', 'backgrounds'].map(tool), learn(), about([], '')];
  for (const html of pages) {
    assert.match(html, /<meta name="robots" content="noindex">/);
    assert.match(html, /<main id="main"/);
    for (const match of html.matchAll(/\b(?:src|href)="([^"]+)"/g)) assert.match(match[1], /^[/#]/);
  }
});

test('the paste handoff never serializes the pasted text into an HTTP request', () => {
  const html = home(fixture);
  assert.match(html, /<form id="start-form"[^>]+action="\/build\/"/);
  assert.match(html, /<label for="start-copy">Paste your writing<\/label>/);
  const input = html.match(/<textarea id="start-copy"[^>]+>/)?.[0];
  assert.ok(input);
  assert.doesNotMatch(input, /\bname\s*=/);
  assert.match(html, /Example slide/);
});
