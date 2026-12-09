import assert from 'node:assert/strict';
import test from 'node:test';
import { renderDeck } from '../src/render-html/index.ts';
import type { Slide } from '../src/engine/types.ts';

test('HTML retains safe, selectable copy at its original canvas size', () => {
  const slide: Slide = {
    id: 'markup-check', title: 'A < B', width: 1920, height: 1080, background: '#ffffff',
    boxes: [{
      type: 'text', id: 'body', beat: 'story', role: 'body', text: 'One < two & three.', sourceIds: ['source-1'],
      x: 80, y: 80, w: 1200, h: 400, font: 'Work Sans', canvaFont: 'Work Sans', fontWeight: 400,
      fontFile: 'fonts/work-sans/regular.woff2', size: 36, lineHeight: 1.34, letterSpacing: 0,
      align: 'left', anchor: 'top', color: '#000000', background: '#ffffff', placeholder: false,
      teaching: { minWords: 2, maxWords: 150, placeholder: 'Write the story.', example: 'Two friends.', caveat: 'Give the ending.' },
    }],
  };
  const output = renderDeck([slide], 'Cold Open <sample>');
  assert.match(output, /<title>Cold Open &lt;sample&gt;<\/title>/);
  assert.match(output, /One &lt; two &amp; three\./);
  assert.match(output, /aria-label="A &lt; B"/);
  assert.match(output, /@page\{size:1920px 1080px/);
});
