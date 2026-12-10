import assert from 'node:assert/strict';
import test from 'node:test';
import { checkPdfSize, checkSlides, contrastFinding, flatTextBackground } from '../src/engine/slide-check.ts';
import type { PictureIdentity } from '../src/engine/slide-check.ts';
import type { FontMetrics } from '../src/engine/text-metrics.ts';
import type { PositionedBox, PositionedImage, PositionedText, Slide } from '../src/engine/types.ts';
import { checkSavedPdf } from '../src/site/slide-check.ts';

const metrics: FontMetrics = { unitsPerEm: 1000, ascender: 800, descender: -200, lineGap: 0, glyphCount: 128,
  glyphForCodePoint: (code) => code < 128 ? code : 0, glyphAdvance: () => 500, kerning: () => 0 };
const fonts = new Map([['type.woff2', metrics]]);

function text(id: string, copy: string, options: Partial<PositionedText> = {}): PositionedText {
  return { id, type: 'text', beat: 'story', role: 'body', text: copy, sourceIds: ['part'],
    x: 10, y: 20, w: 180, h: 90, font: 'Test Mono', canvaFont: 'Test Mono', fontWeight: 400,
    fontFile: 'type.woff2', size: 20, lineHeight: 1, letterSpacing: 0, align: 'left', anchor: 'top',
    color: '#000000', background: '#ffffff', placeholder: false,
    teaching: { minWords: 1, maxWords: 40, placeholder: 'Short copy', example: 'A line of copy.', caveat: 'Check the source.' },
    ...options };
}

function picture(id: string, src: string): PositionedImage {
  return { id, type: 'image', x: 0, y: 0, w: 300, h: 200, fit: 'cover', focal: [0.5, 0.5], artDirection: 'A study',
    asset: { src, width: 300, height: 200, alt: 'Test image' } };
}

const slide = (boxes: PositionedBox[], id = 'study'): Slide => ({ id, title: 'Study', width: 300, height: 200,
  background: '#ffffff', boxes });

test('checks supplied fitted lines, missing fonts and held writing while honoring hard breaks', () => {
  const report = checkSlides([
    { number: 1, slide: slide([
      text('too-wide', 'The last line is locked.', { lines: ['The last line is locked.'], w: 100 }),
      text('too-tall', 'First line\nSecond line', { lines: ['First line', 'Second line'], h: 30 }),
      text('wrap', 'Along the quay stands the porter.', { lines: ['Along the quay stands the', 'porter.'], w: 270 }),
      text('title-ending', 'The last room', { lines: ['The last', 'room'], role: 'title', w: 90 }),
      text('authored-break', 'Open the door.\nSilence.', { lines: ['Open the door.', 'Silence.'] }),
      text('script', 'INT. BOOTH - NIGHT\nShe counts to four.', { beat: 'scene-excerpt', w: 82, h: 160 }),
      text('font', 'Ordinary words.', { fontFile: 'offline.woff2' }),
      text('glyph', 'Café.'),
      text('prompt', 'Add the scene.', { placeholder: true }),
      text('heading', 'Story', { placeholder: true, beat: 'page-heading' }),
    ]) },
    { number: 2, held: 2 },
    { number: 3 },
  ], fonts);
  assert.equal(report.slides, 1);
  assert.equal(report.pages, 3);
  assert.deepEqual(report.findings.filter(({ code }) => code === 'overset').map(({ layer }) => layer), ['too-wide', 'too-tall']);
  assert.deepEqual(report.findings.filter(({ code }) => code === 'lone-word').map(({ layer }) => layer), ['wrap', 'title-ending']);
  assert.deepEqual(report.findings.filter(({ code }) => code === 'missing-font').map(({ level }) => level), ['unchecked']);
  assert.equal(report.findings.find(({ code }) => code === 'missing-glyphs')?.layer, 'glyph');
  assert.equal(report.findings.find(({ code }) => code === 'held-copy')?.page, 2);
  assert.equal(report.findings.find(({ code }) => code === 'missing-layout')?.page, 3);
  assert.deepEqual(report.findings.filter(({ code }) => code === 'writing-prompt').map(({ layer }) => layer), ['prompt']);
});

test('compares printed numeric folios to export order and recognizes the same real still across URLs', () => {
  const pictures = new Map<string, PictureIdentity>([
    ['blob:first', { key: 'same-bytes' }], ['blob:second', { key: 'same-bytes' }],
    ['/assets/plates/abstract.png', { key: 'plate', standIn: true }],
  ]);
  const folio = (id: string, copy: string) => text(id, copy, { role: 'folio' });
  const report = checkSlides([
    { number: 1, slide: slide([folio('opening', '01 / 03'), picture('wide', 'blob:first'), picture('plate-a', '/assets/plates/abstract.png')]) },
    { number: 2, held: 1 },
    { number: 3, intentionalPictureLayers: new Set(['detail']), slide: slide([
      folio('wrong-total', 'Page 2 of 4'), folio('timecode', '00:08:10'),
      picture('detail', 'blob:second'), picture('plate-b', '/assets/plates/abstract.png'),
    ]) },
    { number: 4, slide: slide([folio('section', '03 / STORY'), picture('again', 'blob:second')]) },
  ], fonts, pictures);
  assert.equal(report.numericFolios, 3);
  assert.deepEqual(report.findings.filter(({ code }) => code === 'folio').map(({ layer }) => layer), ['wrong-total']);
  assert.deepEqual(report.findings.filter(({ code }) => code === 'picture-repeat').map(({ page, level }) => [page, level]),
    [[3, 'info'], [4, 'review']]);
});

test('uses actual opaque surfaces and defers image, partial shape and later paint to sampling', () => {
  const copy = text('note', 'Hold the frame.', { x: 50, y: 5, w: 60, h: 30, color: '#ffffff', background: '#000000' });
  const image = picture('first', '/assets/stills/scene.jpg');
  const strip = { type: 'shape', id: 'strip', x: 0, y: 0, w: 175, h: 45, opacity: 1, color: '#444444', shape: 'rect' } as const;
  const contain = { ...image, fit: 'contain' as const, asset: { ...image.asset!, width: 300, height: 30 } };
  assert.equal(flatTextBackground(slide([contain, copy]), 1), '#ffffff');
  assert.equal(flatTextBackground(slide([image, copy]), 1), undefined);
  assert.equal(flatTextBackground(slide([image, strip, copy]), 2), '#444444');
  assert.equal(flatTextBackground(slide([image, { ...strip, w: 60 }, copy]), 2), undefined);
  assert.equal(flatTextBackground(slide([image, { ...strip, opacity: 0.8 }, copy]), 2), undefined);
  assert.equal(flatTextBackground(slide([strip, copy, image]), 1), undefined);
  assert.equal(contrastFinding(1, copy, 4.49)?.code, 'contrast');
  assert.equal(contrastFinding(1, copy, 4.5), undefined);
  assert.equal(contrastFinding(1, { ...copy, size: 32 }, 3, true), undefined);
});

test('checks exact saved PDF bytes at the small and email boundaries', async () => {
  assert.deepEqual(checkPdfSize(5_000_000), { bytes: 5_000_000, withinSmallTarget: true, withinEmailTarget: true });
  assert.equal(checkPdfSize(5_000_001).withinSmallTarget, false);
  assert.equal(checkPdfSize(19_999_999).withinEmailTarget, true);
  assert.equal(checkPdfSize(20_000_000).withinEmailTarget, false);
  assert.throws(() => checkPdfSize(-1), RangeError);
  const pdf = new Blob(['%PDF-1.7\n%%EOF'], { type: 'application/pdf' });
  assert.equal((await checkSavedPdf(pdf)).bytes, pdf.size);
  await assert.rejects(checkSavedPdf(new Blob(['a JPEG'], { type: 'application/pdf' })), /Choose a saved PDF/u);
});
