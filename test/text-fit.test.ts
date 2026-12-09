import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fitPositionedText, fitText, isLoneShortWord } from '../src/engine/text-fit.ts';
import { readFontMetrics } from '../src/engine/text-metrics.ts';

const load = (name: string) => readFontMetrics(readFileSync(new URL(`../fonts/${name}/regular.ttf`, import.meta.url)));
const mono = load('ibm-plex-mono');
const box = { w: 85, h: 96, size: 20, lineHeight: 1.2, letterSpacing: 0 };

test('fits at the assigned size and wraps regular words before breaking long words', () => {
  const fit = fitText('one two three', box, mono);
  assert.deepEqual(fit.lines, ['one two', 'three']);
  assert.deepEqual(fit.lineWidths, [84, 60]);
  assert.equal(fit.lineHeight, 24);
  assert.equal(fit.width, 84);
  assert.equal(fit.height, 48);
  assert.equal(fit.slack, 48);
  assert.equal(fit.slackLines, 2);
  assert.equal(fit.fits, true);
  assert.deepEqual(fitText('one abcdefgh', box, mono).lines, ['one', 'abcdefg', 'h']);
});

test('keeps explicit breaks, blank lines and the pasted source', () => {
  const source = '  First\r\n\r\nNext\rLast\u2028';
  const fit = fitText(source, { ...box, w: 130, h: 96 }, mono);
  assert.equal(fit.source, source);
  assert.deepEqual(fit.lines, ['  First', '', 'Next', 'Last', '']);
  assert.deepEqual(fit.lineWidths, [84, 0, 48, 48, 0]);
  assert.equal(fit.slackLines, -1);
  assert.equal(fit.slack, -24);
  assert.equal(fit.overflowY, 24);
  assert.equal(fit.overflow, true);
  assert.equal(fit.fits, false);
});

test('keeps glued words and grapheme clusters intact at a wrap', () => {
  assert.deepEqual(fitText('AB\u00a0CD EF', { ...box, w: 72 }, mono).lines, ['AB\u00a0CD', 'EF']);
  assert.deepEqual(fitText('e\u0301e\u0301', { ...box, w: 13 }, mono).lines, ['e\u0301', 'e\u0301']);
  assert.deepEqual(fitText('co\u00adoperate', { ...box, w: 60 }, mono).lines, ['co-', 'opera', 'te']);
  assert.deepEqual(fitText('blue-green', { ...box, w: 60 }, mono).lines, ['blue-', 'green']);
});

test('applies kerning, pixel tracking and tab stops when measuring', () => {
  const dm = load('dm-sans');
  const large = { ...box, w: 125, h: 150, size: 100 };
  const pair = fitText('AV', large, dm);
  assert.deepEqual(pair.lines, ['AV']);
  assert.ok(Math.abs(pair.width - 123.8) < 1e-8);
  const tracked = fitText('AV', { ...large, w: 130, letterSpacing: 0.02 }, dm);
  assert.ok(Math.abs(tracked.width - 127.8) < 1e-8);
  assert.equal(fitText('A\tB', { ...box, w: 120 }, mono).width, 108);
});

test('reports missing glyphs and a cluster too wide for the box', () => {
  const wide = fitText('e\u0301', { ...box, w: 8 }, mono);
  assert.deepEqual(wide.lines, ['e\u0301']);
  assert.equal(wide.overflowX, 4);
  assert.equal(wide.overflow, true);
  const missing = fitText('🛰️🛰️', { ...box, w: 180 }, mono);
  assert.deepEqual(missing.missingCodePoints, [0x1f6f0]);
  assert.equal(missing.overflow, false);
  assert.equal(missing.fits, false);
  assert.throws(() => fitText('A', { ...box, size: 0 }, mono), /text box dimensions/);
});

test('balances title, display and quote lines without moving words across explicit breaks', () => {
  const source = 'One two it\n\nSee the sea.\n';
  const wide = { ...box, w: 98, h: 144, text: source };
  const natural = fitText(source, wide, mono);
  assert.deepEqual(natural.lines, ['One two', 'it', '', 'See the', 'sea.', '']);
  for (const role of ['title', 'display', 'quote'] as const) {
    const result = fitPositionedText({ ...wide, role }, mono);
    assert.deepEqual(result.lines, ['One', 'two it', '', 'See', 'the sea.', '']);
    assert.equal(result.lines.length, natural.lines.length);
    assert.equal(result.source, source);
    assert.equal(result.fits, true);
  }
  assert.deepEqual(fitPositionedText({ ...wide, role: 'body' }, mono).lines, natural.lines);
  assert.deepEqual(fitPositionedText({ ...wide, role: 'title' }, mono, { balance: false }).lines, natural.lines);
});

test('keeps the natural wrap if a balanced ending would overflow or the last word is long', () => {
  assert.equal(isLoneShortWord(' “Why?” '), true);
  assert.equal(isLoneShortWord('Here now.'), false);
  assert.equal(isLoneShortWord('Floating'), false);
  assert.deepEqual(fitText('One two it', { ...box, h: 24 }, mono, { balance: true }).lines, ['One two', 'it']);
  assert.deepEqual(fitText('a abcde it', box, mono, { balance: true }).lines, ['a abcde', 'it']);
  assert.deepEqual(fitText('One two later', box, mono, { balance: true }).lines, ['One two', 'later']);
});

test('moves one whole word beside a body widow without changing explicit line breaks', () => {
  const text = 'Taps ring on pavement.\r\n\r\nPause.\nEnd.';
  const body = { ...box, w: 148, h: 120, text, role: 'body' as const };
  const natural = fitPositionedText(body, mono, { balance: false });
  const fit = fitPositionedText(body, mono);
  assert.deepEqual(natural.lines, ['Taps ring on', 'pavement.', '', 'Pause.', 'End.']);
  assert.deepEqual(fit.lines, ['Taps ring', 'on pavement.', '', 'Pause.', 'End.']);
  assert.deepEqual(fitPositionedText({ ...body, role: 'subtitle', beat: 'story' }, mono).lines, fit.lines);
  assert.deepEqual(fitPositionedText({ ...body, role: 'subtitle', beat: 'page-heading' }, mono).lines, natural.lines);
  assert.deepEqual(fitPositionedText({ ...body, text: 'Taps ring on\npavement.' }, mono).lines,
    ['Taps ring on', 'pavement.']);
  assert.deepEqual(fit.lineWidths, [108, 144, 0, 72, 48]);
  assert.equal(fit.source, text);
  assert.equal(fit.height, natural.height);
  assert.equal(fit.fits, true);
});

test('keeps the natural body wrap when it cannot finish within the box', () => {
  const body = { ...box, w: 110, role: 'body' as const };
  const text = 'a b abcde stone.';
  const fit = fitPositionedText({ ...body, text }, mono);
  assert.deepEqual(fit.lines, ['a b abcde', 'stone.']);
  assert.equal(fit.fits, true);
  const overset = fitPositionedText({ ...body, w: 148, h: 24, text: 'Taps ring on pavement.' }, mono);
  assert.deepEqual(overset.lines, ['Taps ring on', 'pavement.']);
  assert.equal(overset.overflowY, 24);
  assert.deepEqual(fitPositionedText({ ...body, text: 'a b extraordinarily' }, mono).lines,
    ['a b', 'extraordi', 'narily']);
  assert.deepEqual(fitPositionedText({ ...body, text: 'One long room' }, mono).lines, ['One long', 'room']);
});

test('keeps screenplay wraps, dialogue indents and explicit lines intact', () => {
  const text = 'Taps ring on pavement.\n\n    LUDO\n  I can go.';
  const body = { ...box, w: 148, h: 144, text, role: 'body' as const };
  const script = fitPositionedText({ ...body, beat: 'scene-excerpt' }, mono);
  assert.deepEqual(script.lines, ['Taps ring on', 'pavement.', '', '    LUDO', '  I can go.']);
  const fountain = fitPositionedText({ ...body, text: 'INT. POOL\n' + text }, mono);
  assert.deepEqual(fountain.lines, ['INT. POOL', ...script.lines]);
});


test('a measured line close to the edge retains its words after the export reserve wraps it', () => {
  const source = 'the sea.';
  const tightBox = { ...box, w: 96, h: 60, text: source, role: 'body' as const };
  assert.deepEqual(fitText(source, tightBox, mono).lines, [source]);
  const placed = fitPositionedText(tightBox, mono);
  assert.deepEqual(placed.lines, ['the', 'sea.']);
  assert.equal(placed.fits, true);
  assert.equal(placed.source, source);
});
