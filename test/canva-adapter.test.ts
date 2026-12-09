import assert from 'node:assert/strict';
import test from 'node:test';
import type { Font, FontRef, searchFonts } from '@canva/asset';
import type { addPage, RichtextRange } from '@canva/design';
import type { DeckType, ImageAsset, PositionedImage, PositionedShape, PositionedText, Slide } from '../src/engine/types.ts';
import { buildCanvaPage, lookupCanvaFonts, planCanvaPage } from '../src/render-canva/index.ts';

const fontRef = 'fixture-reference' as FontRef;
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAIAAAB7QOjdAAAAD0lEQVR4nGNUNg/Mk38MAAWiAh2rkziBAAAAAElFTkSuQmCC';
const cropPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGOYGGYCAAKXARyl1dR5AAAAAElFTkSuQmCC';
const deckTitles = {
  short: 'Short film', feature: 'Feature', series: 'Series', 'limited-series': 'Limited series',
  documentary: 'Documentary', animation: 'Animation', lookbook: 'Lookbook', festival: 'Festival',
  'proof-of-concept': 'Proof of concept', 'one-sheet': 'One sheet',
} satisfies Record<DeckType, string>;

const text: PositionedText = {
  id: 'story', type: 'text', x: 99.25, y: 172.5, w: 741.75, h: 280,
  beat: 'story', role: 'body', text: 'Ran across the ice.\r\n\r\nCafé 雪 🚆', sourceIds: [],
  font: 'Work Sans', canvaFont: 'Work Sans', fontFile: '', fontWeight: 700,
  color: '#112233', background: '#ffffff', align: 'right', anchor: 'center',
  size: 36, lineHeight: 1.25, letterSpacing: -0.035, placeholder: false,
  teaching: { minWords: 1, maxWords: 10, placeholder: 'Tell the story.', example: 'She ran.', caveat: 'Use one beat.' },
};
const shape: PositionedShape = {
  id: 'rule', type: 'shape', shape: 'rect', x: 10.25, y: 1078, w: 241, h: 2, color: '#aabbcc', opacity: 1,
};
const picture: PositionedImage = {
  type: 'image', id: 'still', x: 830.25, y: 97, w: 530, h: 310,
  focal: [0.92, 0.02], fit: 'cover', artDirection: 'A train at dawn.',
};
const slide = (boxes: Slide['boxes'], id = 'fixture', title = 'An Opening'): Slide => ({
  id, title, width: 1920, height: 1080, background: '#edf0dd', boxes,
});

function recordRanges() {
  const calls: unknown[][] = [];
  const ranges: RichtextRange[] = [];
  const createRichtextRange = (): RichtextRange => {
    let content = '';
    const range: RichtextRange = {
      appendText(text) {
        const bounds = { index: content.length, length: text.length };
        content += text;
        calls.push(['append', text]);
        return { bounds };
      },
      formatParagraph(bounds, formatting) { calls.push(['paragraphs', bounds, formatting]); },
      readPlaintext() { return content; },
      formatText() { assert.fail('Unexpected inline formatting call.'); },
      replaceText() { assert.fail('Unexpected text replacement.'); },
      readTextRegions() { assert.fail('Unexpected read of text regions.'); },
    };
    ranges.push(range);
    return range;
  };
  return { calls, ranges, createRichtextRange };
}

for (const [type, title] of Object.entries(deckTitles)) {
  test(`${type} fixture produces an addPage payload in layer order`, () => {
    const recorder = recordRanges();
    const payload: NonNullable<Parameters<typeof addPage>[0]> = buildCanvaPage(
      slide([picture, shape, text], type, title),
      { fontRef: () => fontRef, createRichtextRange: recorder.createRichtextRange },
    );
    assert.equal(payload.title, title);
    assert.deepEqual(payload.dimensions, { width: 1920, height: 1080 });
    assert.deepEqual(payload.background, { color: '#edf0dd' });
    assert.deepEqual(payload.elements?.map(({ type }) => type), ['shape', 'shape', 'richtext']);
    const frame = payload.elements?.[0];
    assert.ok(frame?.type === 'shape');
    assert.equal(frame.paths[0].fill.dropTarget, true);
    const titleElement = payload.elements?.[2];
    assert.ok(titleElement?.type === 'richtext');
    assert.equal(titleElement.range, recorder.ranges[0]);
    assert.equal(titleElement.range.readPlaintext(), 'Ran across the ice.\n\nCafé 雪 🚆');
  });
}

test('keeps paragraph formatting and models anchor offsets with measured lines', () => {
  const fixture = slide([
    { ...text, lines: ['Ran across', 'the ice.', '', 'Café 雪 🚆'] },
    { ...text, anchor: 'bottom', h: 90, align: 'left' },
  ]);
  const options = { fontRef: () => fontRef };
  const plan = planCanvaPage(fixture, options);
  assert.deepEqual(JSON.parse(JSON.stringify(plan)), plan);
  assert.deepEqual(planCanvaPage(fixture, options), plan);
  const [center, bottom] = plan.elements;
  assert.ok(center.type === 'richtext' && bottom.type === 'richtext');
  assert.deepEqual({ left: center.left, top: center.top, width: center.width }, { left: 99.25, top: 222.5, width: 741.75 });
  assert.equal(bottom.top, 172.5);
  const expectedStyle = {
    fontRef, fontWeight: 'bold', fontSize: 36, color: '#112233', lineHeightEm: 1.25,
    letterSpacingEm: -0.035, textAlign: 'end',
  };
  assert.deepEqual(center.formatting, expectedStyle);
  assert.equal(bottom.formatting.textAlign, 'start');

  const recorder = recordRanges();
  buildCanvaPage(fixture, { ...options, createRichtextRange: recorder.createRichtextRange });
  const content = 'Ran across the ice.\n\nCafé 雪 🚆';
  assert.deepEqual(recorder.calls, [
    ['append', content], ['paragraphs', { index: 0, length: content.length }, expectedStyle],
    ['append', content], ['paragraphs', { index: 0, length: content.length }, { ...expectedStyle, textAlign: 'start' }],
  ]);
  assert.notEqual(recorder.ranges[0], recorder.ranges[1]);
});

test('pads thin shapes without moving their visible geometry at page edges', () => {
  const plan = planCanvaPage(slide([
    shape,
    { ...shape, id: 'vertical', shape: 'ellipse', x: 1918, y: 0.5, w: 2, h: 17.5 },
    { ...shape, id: 'pasteboard', x: -5, y: -3 },
  ]), { fontRef: () => fontRef });
  const [rule, oval, pasteboard] = plan.elements;
  assert.ok(rule.type === 'shape' && oval.type === 'shape' && pasteboard.type === 'shape');
  assert.deepEqual(rule, {
    type: 'shape', top: 1072, left: 10.25, width: 241, height: 8,
    viewBox: { top: 0, left: 0, width: 241, height: 8 },
    paths: [{ d: 'M 0 6 H 241 V 8 H 0 Z', fill: { color: '#aabbcc' } }],
  });
  assert.equal(oval.left, 1912);
  assert.equal(oval.width, 8);
  assert.equal(oval.paths[0].d, 'M 6 8.75 A 1 8.75 0 1 1 8 8.75 A 1 8.75 0 1 1 6 8.75 Z');
  assert.equal(pasteboard.top, -3);
  assert.equal(pasteboard.left, -5);
});

test('routes cover crops to a data URL provider and positions contain by its focal point', () => {
  const asset: ImageAsset = { src: png, width: 2, height: 1, alt: 'A train at dawn.' };
  const cover: PositionedImage = { ...picture, w: 200, h: 200, asset };
  const contain: PositionedImage = { ...cover, id: 'locate', fit: 'contain', focal: [0.2, 1] };
  const seen: unknown[] = [];
  const options = {
    fontRef: () => fontRef,
    imageDataUrl(asset: Readonly<ImageAsset>, source: { x: number; y: number; w: number; h: number }) {
      seen.push({ asset, source });
      return source.w < asset.width ? cropPng : png;
    },
  };
  const [crop, fitted] = planCanvaPage(slide([cover, contain]), options).elements;
  assert.deepEqual(seen, [
    { asset, source: { x: 1, y: 0, w: 1, h: 1 } },
    { asset, source: { x: 0, y: 0, w: 2, h: 1 } },
  ]);
  assert.deepEqual(crop, {
    type: 'image', left: 830.25, top: 97, width: 200, height: 200, dataUrl: cropPng,
    altText: { text: 'A train at dawn.', decorative: false },
  });
  assert.deepEqual(fitted, { ...crop, top: 197, height: 100, dataUrl: png });
  assert.deepEqual(planCanvaPage(slide([contain]), { fontRef: () => fontRef }).elements, [fitted]);
  assert.throws(() => planCanvaPage(slide([cover]), { fontRef: () => fontRef }), /focal crop/u);
});

test('uses an inline alpha plate when the SDK shape payload has no opacity field', () => {
  const plan = planCanvaPage(slide([
    { ...shape, opacity: 0.4 }, { ...shape, opacity: 0 }, { ...text, text: '' },
  ]), { fontRef: () => fontRef });
  assert.equal(plan.elements.length, 1);
  const [plate] = plan.elements;
  assert.ok(plate.type === 'image' && plate.dataUrl);
  const decoded = atob(plate.dataUrl.slice(plate.dataUrl.indexOf(',') + 1));
  assert.match(decoded, /fill-opacity="0\.4"/u);
  assert.match(decoded, /<path d="M 0 6 H 241 V 8 H 0 Z" fill="#aabbcc"/u);
  assert.equal(plate.top, 1072);
  assert.equal(plate.height, 8);
});

test('rejects out-of-range geometry, malformed image data and missing references', () => {
  const options = { fontRef: () => fontRef };
  assert.throws(() => planCanvaPage({ ...slide([]), height: Infinity }, options), /page height/u);
  assert.throws(() => planCanvaPage({ ...slide([]), width: 8000, height: 8000 }, options), /page area/u);
  assert.throws(() => planCanvaPage(slide([], 'fixture', 'a'.repeat(256)), options), /title length/u);
  assert.throws(() => planCanvaPage(slide([{ ...shape, w: Number.NaN }]), options), /rule width/u);
  assert.throws(() => planCanvaPage(slide([{ ...shape, x: -32769 }]), options), /rule left/u);
  assert.throws(() => planCanvaPage(slide([{ ...text, letterSpacing: -0.25 }]), options), /letter spacing/u);
  assert.throws(() => planCanvaPage(slide([text]), { fontRef: () => undefined }), /Work Sans \(bold\)/u);
  const badImage: PositionedImage = {
    ...picture, fit: 'contain', asset: { src: 'data:image/png;base64,abc', alt: '', width: 2, height: 2 },
  };
  assert.throws(() => planCanvaPage(slide([badImage]), options), /base64 image data URL/u);
});

test('font lookup walks paginated SDK results and matches exact family and requested upright weight', async () => {
  const italic = 'fixture-italic' as FontRef;
  const partial = 'fixture-partial' as FontRef;
  const bold = 'fixture-bold' as FontRef;
  const regular = 'fixture-regular' as FontRef;
  const queries: string[] = [];
  const search: typeof searchFonts = async ({ query }) => {
    queries.push(query);
    const pages = async function* (): AsyncGenerator<Font[]> {
      if (query !== 'Work Sans') return;
      yield [
        { name: 'Work Sans Italic', ref: partial, weights: [{ weight: 'bold', styles: ['normal'] }] },
        { name: 'Work Sans', ref: italic, weights: [{ weight: 'bold', styles: ['italic'] }] },
      ];
      yield [{ name: 'WORK SANS', ref: bold, weights: [{ weight: 'bold', styles: ['normal'] }] }];
      yield [{ name: 'Work Sans', ref: regular, weights: [{ weight: 'normal', styles: ['normal', 'italic'] }] }];
      assert.fail('Font search continued after collecting both weights.');
    };
    return { pages: pages() };
  };
  const lookup = await lookupCanvaFonts([
    slide([text, { ...text, fontWeight: 400, canvaFont: ' work  sans  ' }]),
    slide([{ ...text, canvaFont: 'Missing Face' }]),
  ], search);
  assert.deepEqual(queries, ['Work Sans', 'Missing Face']);
  assert.equal(lookup('work sans', 'bold'), bold);
  assert.equal(lookup('WORK SANS', 'normal'), regular);
  assert.equal(lookup('Work Sans', 'heavy'), undefined);
  assert.equal(lookup('Missing Face', 'bold'), undefined);
});
