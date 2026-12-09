import { patternRules } from '../copyin/rules.ts';
import type { FontMetrics } from './text-metrics.ts';
import type { PositionedText } from './types.ts';

export type TextFitBox = Pick<PositionedText, 'w' | 'h' | 'size' | 'lineHeight' | 'letterSpacing'>;

export interface TextFitOptions {
  balance?: boolean | 'body';
}

export interface TextFitResult {
  source: string;
  lines: string[];
  lineWidths: number[];
  width: number;
  height: number;
  lineHeight: number;
  slack: number;
  slackLines: number;
  overflowX: number;
  overflowY: number;
  overflow: boolean;
  missingCodePoints: number[];
  fits: boolean;
}

type Wrap = 'space' | 'after' | 'hyphen';

interface Grapheme {
  start: number;
  glyphs: number[];
  advance: number;
  tab: boolean;
  wrap?: Wrap;
}

interface Measure {
  width: number;
  lastGlyph: number;
}

interface LineEnd {
  end: number;
  next: number;
  width: number;
  suffix?: string;
}

interface WrappedLine extends LineEnd {
  start: number;
}

interface Paragraph {
  text: string;
  graphemes: Grapheme[];
  lines: WrappedLine[];
}

type AppendGrapheme = (measure: Measure, grapheme: Grapheme) => Measure;

const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });
const hardBreak = /\r\n|[\r\n\u2028\u2029]/u;
const ignorable = /\p{Default_Ignorable_Code_Point}/u;
const singleWord = /^[\p{P}\p{S}]*([\p{L}\p{N}\p{M}]+(?:['’\u2010-][\p{L}\p{N}\p{M}]+)*)[\p{P}\p{S}]*$/u;
const epsilon = 1e-7;

export function isLoneShortWord(line: string): boolean {
  const word = singleWord.exec(line.trim())?.[1];
  return word !== undefined && Array.from(segmenter.segment(word)).length <= 4;
}

function graphemeMetrics(
  segment: string,
  start: number,
  metrics: FontMetrics,
  missing: Set<number>,
): Grapheme {
  const read = (text: string) => Array.from(text)
    .filter((character) => !ignorable.test(character))
    .map((character) => {
      const point = character.codePointAt(0)!;
      return { point, glyph: metrics.glyphForCodePoint(point) };
    });
  const tab = segment === '\t';
  const composed = segment.normalize('NFC');
  let points = tab ? [] : read(composed);
  if (composed !== segment && points.some(({ glyph }) => !glyph)) points = read(segment);
  let advance = 0;
  let previous = 0;
  const glyphs = points.map(({ glyph, point }) => {
    if (!glyph) missing.add(point);
    advance += metrics.glyphAdvance(glyph) + metrics.kerning(previous, glyph);
    previous = glyph;
    return glyph;
  });
  let wrap: Wrap | undefined;
  if (segment === ' ' || tab) wrap = 'space';
  else if (segment === '\u00ad') wrap = 'hyphen';
  else if (/^[-\u200b\u2010\u2012-\u2014]$/u.test(segment)) wrap = 'after';
  return { start, glyphs, advance, tab, wrap };
}

function lineEnd(
  graphemes: Grapheme[],
  start: number,
  maxWidth: number,
  append: AppendGrapheme,
  hyphen: Grapheme,
): LineEnd {
  let measure: Measure = { width: 0, lastGlyph: 0 };
  let lastBreak: LineEnd | undefined;
  let hasText = false;
  for (let index = start; index < graphemes.length; index++) {
    const part = graphemes[index];
    const before = measure.width;
    if (part.wrap === 'space' && hasText && graphemes[index - 1]?.wrap !== 'space') {
      let next = index + 1;
      while (graphemes[next]?.wrap === 'space') next++;
      lastBreak = { end: index, next, width: before };
    }
    measure = append(measure, part);
    if (measure.width > maxWidth + epsilon) {
      if (lastBreak) return lastBreak;
      if (index > start) return { end: index, next: index, width: before };
      return { end: index + 1, next: index + 1, width: measure.width };
    }
    if (part.wrap === 'after') {
      lastBreak = { end: index + 1, next: index + 1, width: measure.width };
    }
    if (part.wrap === 'hyphen' && hasText && hyphen.glyphs[0]) {
      const width = append(measure, hyphen).width;
      if (width <= maxWidth + epsilon) lastBreak = { end: index, next: index + 1, width, suffix: '-' };
    }
    if (part.glyphs.length && part.wrap !== 'space') hasText = true;
  }
  return { end: graphemes.length, next: graphemes.length, width: measure.width };
}

function lineText(paragraph: Paragraph, line: WrappedLine): string {
  const offset = (index: number) => paragraph.graphemes[index]?.start ?? paragraph.text.length;
  return paragraph.text.slice(offset(line.start), offset(line.end)) + (line.suffix ?? '');
}

function balanceEnding(paragraph: Paragraph, maxWidth: number, append: AppendGrapheme): void {
  const { lines, graphemes } = paragraph;
  const penultimate = lines.at(-2);
  const last = lines.at(-1);
  if (!penultimate || !last || !isLoneShortWord(lineText(paragraph, last))) return;

  let best: [WrappedLine, WrappedLine] | undefined;
  let bestCost = Math.abs(penultimate.width - last.width) + maxWidth;
  let left: Measure = { width: 0, lastGlyph: 0 };
  for (let end = penultimate.start; end < penultimate.end; end++) {
    const part = graphemes[end];
    const breakable = part.wrap === 'space' && graphemes[end - 1]?.wrap !== 'space' && left.lastGlyph;
    if (breakable) {
      let next = end + 1;
      while (graphemes[next]?.wrap === 'space') next++;
      if (next < penultimate.end) {
        let right: Measure = { width: 0, lastGlyph: 0 };
        for (let i = next; i < last.end; i++) right = append(right, graphemes[i]);
        const cost = Math.abs(left.width - right.width);
        if (left.width <= maxWidth + epsilon && right.width <= maxWidth + epsilon && cost < bestCost - epsilon) {
          const first = { start: penultimate.start, end, next, width: left.width };
          const second = { ...last, start: next, width: right.width };
          if (!isLoneShortWord(lineText(paragraph, second))) {
            best = [first, second];
            bestCost = cost;
          }
        }
      }
    }
    left = append(left, part);
  }
  if (best) lines.splice(-2, 2, ...best);
}

function finishBodyEnding(paragraph: Paragraph, maxWidth: number, append: AppendGrapheme): void {
  const { lines, graphemes } = paragraph;
  const penultimate = lines.at(-2);
  const last = lines.at(-1);
  // A forced break within a word is not a place to move copy.
  if (!penultimate || !last || graphemes[penultimate.end]?.wrap !== 'space' ||
      !singleWord.test(lineText(paragraph, last).trim())) return;

  let end = penultimate.end - 1;
  while (end > penultimate.start && graphemes[end].wrap !== 'space') end--;
  const next = end + 1;
  while (end > penultimate.start && graphemes[end - 1].wrap === 'space') end--;
  const left = { ...penultimate, end, next };
  if (!/\S[ \t]+\S/u.test(lineText(paragraph, left))) return;
  const rightWidth = graphemes.slice(next, last.end).reduce(append, { width: 0, lastGlyph: 0 }).width;
  if (rightWidth > maxWidth + epsilon) return;
  left.width = graphemes.slice(left.start, left.end).reduce(append, { width: 0, lastGlyph: 0 }).width;
  if (left.width > maxWidth + epsilon) return;
  lines.splice(-2, 2, left, { ...last, start: next, width: rightWidth });
}

/** Measure and wrap source text at its assigned size, leading and tracking. */
export function fitText(source: string, box: TextFitBox, metrics: FontMetrics, options: TextFitOptions = {}): TextFitResult {
  const { w, h, size, letterSpacing } = box;
  const lineHeight = size * box.lineHeight;
  if (![w, h, size, lineHeight, letterSpacing].every(Number.isFinite) || w < 0 || h < 0 || size <= 0 || lineHeight <= 0) {
    throw new Error('Invalid text box dimensions or type settings.');
  }
  const scale = size / metrics.unitsPerEm;
  const tracking = letterSpacing * size;
  const space = metrics.glyphAdvance(metrics.glyphForCodePoint(32)) * scale;
  const tabSize = 8 * Math.max(0, space + tracking);
  const missing = new Set<number>();
  const hyphen = graphemeMetrics('-', 0, metrics, new Set());
  const append = (measure: Measure, grapheme: Grapheme): Measure => {
    if (grapheme.tab) {
      const width = tabSize ? (Math.floor(measure.width / tabSize) + 1) * tabSize : measure.width;
      return { width, lastGlyph: 0 };
    }
    if (!grapheme.glyphs.length) return measure;
    const kern = metrics.kerning(measure.lastGlyph, grapheme.glyphs[0]);
    return {
      width: measure.width + (grapheme.advance + kern) * scale + tracking,
      lastGlyph: grapheme.glyphs[grapheme.glyphs.length - 1],
    };
  };
  const paragraphs = source.split(hardBreak).map((text): Paragraph => {
    const graphemes = Array.from(segmenter.segment(text), ({ segment, index }) =>
      graphemeMetrics(segment, index, metrics, missing));
    const lines: WrappedLine[] = [];
    if (!graphemes.length) lines.push({ start: 0, end: 0, next: 0, width: 0 });
    let start = 0;
    while (start < graphemes.length) {
      const line = lineEnd(graphemes, start, w, append, hyphen);
      lines.push({ ...line, start });
      start = line.next;
    }
    return { text, graphemes, lines };
  });
  const lineCount = paragraphs.reduce((count, paragraph) => count + paragraph.lines.length, 0);
  const height = lineCount * lineHeight;
  if (options.balance && !missing.size && height <= h + epsilon &&
      paragraphs.every(({ lines }) => lines.every(({ width }) => width <= w + epsilon))) {
    const finish = options.balance === 'body' ? finishBodyEnding : balanceEnding;
    for (const paragraph of paragraphs) finish(paragraph, w, append);
  }
  const lines = paragraphs.flatMap((paragraph) => paragraph.lines.map((line) => lineText(paragraph, line)));
  const lineWidths = paragraphs.flatMap((paragraph) => paragraph.lines.map(({ width }) => Math.max(0, width)));
  const width = lineWidths.reduce((widest, line) => Math.max(widest, line), 0);
  const slack = h - height;
  const slackLines = Math.floor((h + epsilon) / lineHeight) - lines.length;
  const overflowX = width - w > epsilon ? width - w : 0;
  const overflowY = slack < -epsilon ? -slack : 0;
  const overflow = overflowX > 0 || overflowY > 0;
  return {
    source, lines, lineWidths, width, height, lineHeight, slack, slackLines,
    overflowX, overflowY, overflow, missingCodePoints: [...missing], fits: !overflow && !missing.size,
  };
}

export function fitPositionedText(
  box: TextFitBox & Pick<PositionedText, 'text' | 'role'> & Partial<Pick<PositionedText, 'beat'>>,
  metrics: FontMetrics,
  options: TextFitOptions = {},
): TextFitResult {
  const proseRole = box.role === 'body' || (box.role === 'subtitle' && box.beat !== 'page-heading');
  const prose = options.balance === undefined && proseRole && box.beat !== 'scene-excerpt' &&
    !box.text.split(hardBreak).some((line) => patternRules.scene.pattern.test(line.trimStart()));
  const balance = options.balance ?? (prose ? 'body' :
    box.role === 'display' || box.role === 'title' || box.role === 'quote');
  // Browser and office font engines can draw a slightly wider line than the
  // measured advances. Reserve a narrow edge before locking in line breaks.
  const reserve = Math.max(2, box.w * 0.0125);
  return fitText(box.text, { ...box, w: Math.max(1, box.w - reserve) }, metrics, { balance });
}
